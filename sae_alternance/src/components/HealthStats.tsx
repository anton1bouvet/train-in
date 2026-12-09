import type { Activity } from "../services/Api";
import type { SportProfileValues } from "../utils/profile";
import {
    bmiCategory,
    calcAge,
    calcBmi,
    calcMaxHeartRate,
    cardiacLoad,
    cardioAge,
    estimateVo2maxFromRun,
    loadBand,
    trainingZones,
} from "../utils/health";

interface HealthStatsProps {
    values: SportProfileValues;
    // Séances terminées : FC, durées et courses enregistrées alimentent les stats cardio
    activities: Activity[];
    // Heure de référence des fenêtres glissantes, figée au chargement des séances
    // (Date.now() est impur : il ne peut pas être appelé pendant le render) ; null
    // tant que les séances ne sont pas chargées
    now: number | null;
}

// Distance minimale pour estimer un VO2max sur une course (en-dessous, la vitesse
// ne reflète pas la capacité aérobie)
const VO2MIN_RUN_MIN_KM = 3;

// Carte "Health stats" de la page profil. Profil (IMC, âge, zones) recalculé en
// direct à chaque frappe dans le formulaire ; stats cardio (âge cardio, VO2max
// VDOT, charge cardiaque) issues des séances enregistrées. Aucun calcul backend.
// Chaque tuile porte une infobulle CSS (.tip) : mode de calcul quand la valeur
// existe, comment la débloquer sinon — les notes ne polluent pas la carte.
export default function HealthStats({ values, activities, now }: HealthStatsProps) {
    const age = calcAge(values.birth_date);
    const maxHeartRate = age !== null ? calcMaxHeartRate(age) : null;
    const bmi =
        values.height_cm !== "" && values.weight_kg !== ""
            ? calcBmi(Number(values.weight_kg), Number(values.height_cm))
            : null;
    const bmiInfo = bmi !== null ? bmiCategory(bmi) : null;
    const zones = maxHeartRate !== null ? trainingZones(maxHeartRate) : null;

    // FC observées sur les séances passées
    const observedMaxHrs = activities
        .map((a) => a.max_heart_rate)
        .filter((hr): hr is number => hr !== null);
    const bestMaxHr = observedMaxHrs.length > 0 ? Math.max(...observedMaxHrs) : null;
    const cardioAgeValue = bestMaxHr !== null ? cardioAge(bestMaxHr) : null;

    // Charge cardiaque : FC moy. des 30 derniers jours (sinon tout l'historique),
    // en % de la FC max de référence — la théorique pour rester cohérent avec les
    // zones, à défaut la meilleure observée.
    const monthAgo = now !== null ? now - 30 * 24 * 3600 * 1000 : null;
    const recent =
        monthAgo !== null
            ? activities.filter((a) => new Date(a.started_at).getTime() >= monthAgo)
            : [];
    const hrSource = recent.length > 0 ? recent : activities;
    const avgHrs = hrSource
        .map((a) => a.avg_heart_rate)
        .filter((hr): hr is number => hr !== null);
    const referenceMaxHr = maxHeartRate ?? bestMaxHr;
    const charge =
        now !== null && referenceMaxHr !== null ? cardiacLoad(avgHrs, referenceMaxHr) : null;
    const band = charge !== null ? loadBand(charge) : null;

    // VO2max : meilleure estimation VDOT parmi les courses assez longues enregistrées
    const runVo2maxes = activities
        .filter(
            (a) =>
                a.sport_type === "running" &&
                a.distance_km !== null &&
                a.distance_km >= VO2MIN_RUN_MIN_KM
        )
        .map((a) => estimateVo2maxFromRun(a.distance_km as number, a.duration_minutes))
        .filter((v): v is number => v !== null);
    const vo2max = runVo2maxes.length > 0 ? Math.max(...runVo2maxes) : null;

    const hasProfileData = age !== null || bmi !== null;
    const hasHrData = charge !== null || cardioAgeValue !== null;

    //===Infobulles (survol) : mode de calcul, ou comment débloquer la stat===

    const ageTip = age !== null ? "From your birth date." : "Fill in your birth date above.";
    const bmiTip =
        bmi !== null
            ? "Weight ÷ height²"
            : "Fill in your height and weight above.";
    const cardioAgeTip =
        cardioAgeValue !== null
            ? `Best recorded max HR (${bestMaxHr} bpm) through inverted Tanaka: (208 − HRmax) ÷ 0.7. Needs a near-max effort.`
            : "Record a near-max effort with heart rate data.";
    const vo2maxTip =
        vo2max !== null
            ? "VDOT (Daniels) from your best run of 3 km or more. Needs a max effort."
            : "Record a 3 km+ run at full effort.";
    const zonesTip = "Bands in % of max HR (208 − 0.7 × age).";
    const chargeTip =
        charge !== null
            ? `Avg HR of your last 30 days of sessions, in % of max HR (${
                  maxHeartRate !== null ? "theoretical" : "recorded"
              }: ${referenceMaxHr} bpm).`
            : "Record sessions with heart rate data.";

    return (
        <div className="card shadow-sm h-100">
            <div className="card-body p-4">
                <h5 className="fw-bold mb-3">
                    <i className="bi bi-heart-pulse me-2"></i>Health stats
                </h5>

                {!hasProfileData && !hasHrData && vo2max === null ? (
                    <p className="text-muted mb-0">
                        Fill in your birth date, height and weight above, or record activities
                        with heart rate data, to see your health stats.
                    </p>
                ) : (
                    <>
                        {/* Rangée 1 : âge, IMC, âge cardio */}
                        <div className="row g-3 text-center">
                            <div className="col-4">
                                <div
                                    className="border rounded p-3 h-100 tip"
                                    data-tip={ageTip}
                                    tabIndex={0}
                                >
                                    <div className="small text-muted">Age</div>
                                    <div className="fs-4 fw-bold">{age !== null ? age : "—"}</div>
                                </div>
                            </div>

                            {/* IMC + catégorie OMS */}
                            <div className="col-4">
                                <div
                                    className="border rounded p-3 h-100 tip"
                                    data-tip={bmiTip}
                                    tabIndex={0}
                                >
                                    <div className="small text-muted">BMI</div>
                                    <div className="fs-4 fw-bold">{bmi !== null ? bmi : "—"}</div>
                                    {bmiInfo && (
                                        <span className={`badge ${bmiInfo.badgeClass}`}>
                                            {bmiInfo.label}
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Âge cardio (Tanaka inversé sur la meilleure FC max observée) */}
                            <div className="col-4">
                                <div
                                    className="border rounded p-3 h-100 tip"
                                    data-tip={cardioAgeTip}
                                    tabIndex={0}
                                >
                                    <div className="small text-muted">Cardio age</div>
                                    <div className="fs-4 fw-bold">
                                        {cardioAgeValue !== null ? cardioAgeValue : "—"}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {zones && (
                            <>
                                <h6
                                    className="mt-4 mb-2 tip d-inline-block"
                                    data-tip={zonesTip}
                                    tabIndex={0}
                                >
                                    Training zones
                                </h6>
                                <div className="table-responsive">
                                    <table className="table table-sm align-middle mb-0">
                                        <tbody>
                                            {zones.map((z) => (
                                                <tr key={z.zone}>
                                                    <td className="fw-bold">Z{z.zone}</td>
                                                    <td>{z.label}</td>
                                                    <td className="text-end text-muted">
                                                        {z.minBpm}–{z.maxBpm} bpm
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </>
                        )}

                        {/* Rangée 2 : VO2max + charge cardiaque (large) */}
                        <div className="row g-3 mt-3">
                            {/* VO2max estimé (VDOT, meilleure course enregistrée) */}
                            <div className="col-4">
                                <div
                                    className="border rounded p-3 h-100 text-center tip"
                                    data-tip={vo2maxTip}
                                    tabIndex={0}
                                >
                                    <div className="small text-muted">VO2max</div>
                                    <div className="fs-4 fw-bold">{vo2max !== null ? vo2max : "—"}</div>
                                    <div className="small text-muted">mL/kg/min</div>
                                </div>
                            </div>

                            <div className="col-8">
                                <div
                                    className="border rounded p-3 h-100 tip"
                                    data-tip={chargeTip}
                                    tabIndex={0}
                                >
                                    <div className="small text-muted">Cardiac load</div>
                                    {charge !== null && band ? (
                                        <>
                                            <div className="d-flex align-items-center gap-2 mt-1">
                                                <div
                                                    className="progress flex-grow-1"
                                                    role="progressbar"
                                                    aria-label="Cardiac load"
                                                    aria-valuenow={charge}
                                                    aria-valuemin={0}
                                                    aria-valuemax={100}
                                                >
                                                    <div
                                                        className={`progress-bar ${band.barClass}`}
                                                        style={{ width: `${Math.min(charge, 100)}%` }}
                                                    ></div>
                                                </div>
                                                <div className="fs-5 fw-bold">{charge} %</div>
                                            </div>
                                            <div className="small mt-2">
                                                <span className="fw-bold">{band.label}</span> — {band.hint}
                                            </div>
                                        </>
                                    ) : (
                                        <div className="fs-4 fw-bold">—</div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
