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
    type BmiCategory,
    type LoadBand,
    type TrainingZone,
} from "../utils/health";

interface HealthStatsProps {
    values: SportProfileValues;
    // Completed sessions: recorded heart rates, durations and runs feed the cardio stats
    activities: Activity[];
    // Reference time of the rolling windows, frozen when sessions load
    // (Date.now() is impure: it cannot be called during render); null until
    // the sessions are loaded
    now: number | null;
}

// Minimum distance to estimate VO2max from a run (below it, the pace does not
// reflect aerobic capacity)
const VO2MIN_RUN_MIN_KM = 3;

interface ProfileStats {
    age: number | null;
    maxHeartRate: number | null;
    bmi: number | null;
    bmiInfo: BmiCategory | null;
    zones: TrainingZone[] | null;
}

// Stats derived from the profile fields (age, BMI, theoretical max HR, zones)
function profileStats(values: SportProfileValues): ProfileStats {
    const age = calcAge(values.birth_date);
    const maxHeartRate = age !== null ? calcMaxHeartRate(age) : null;
    const bmi =
        values.height_cm !== "" && values.weight_kg !== ""
            ? calcBmi(Number(values.weight_kg), Number(values.height_cm))
            : null;
    const bmiInfo = bmi !== null ? bmiCategory(bmi) : null;
    const zones = maxHeartRate !== null ? trainingZones(maxHeartRate) : null;
    return { age, maxHeartRate, bmi, bmiInfo, zones };
}

interface CardioStats {
    bestMaxHr: number | null;
    cardioAgeValue: number | null;
    referenceMaxHr: number | null;
    charge: number | null;
    band: LoadBand | null;
}

// Cardio stats from sessions: best observed max HR (cardio age) and cardiac
// load (avg HR of the last 30 days — else the whole history — as % of the
// reference max HR: the theoretical one to stay consistent with the zones,
// falling back to the best observed).
function cardioStats(activities: Activity[], now: number | null, maxHeartRate: number | null): CardioStats {
    const observedMaxHrs = activities
        .map((a) => a.max_heart_rate)
        .filter((hr): hr is number => hr !== null);
    const bestMaxHr = observedMaxHrs.length > 0 ? Math.max(...observedMaxHrs) : null;
    const cardioAgeValue = bestMaxHr !== null ? cardioAge(bestMaxHr) : null;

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

    return { bestMaxHr, cardioAgeValue, referenceMaxHr, charge, band };
}

// VO2max: best VDOT estimate among the recorded runs long enough
function bestRunVo2max(activities: Activity[]): number | null {
    const runVo2maxes = activities
        .filter(
            (a) =>
                a.sport_type === "running" &&
                a.distance_km !== null &&
                a.distance_km >= VO2MIN_RUN_MIN_KM
        )
        .map((a) => estimateVo2maxFromRun(a.distance_km as number, a.duration_minutes))
        .filter((v): v is number => v !== null);
    return runVo2maxes.length > 0 ? Math.max(...runVo2maxes) : null;
}

// Reference max HR used for the load: theoretical or best observed
function hrSourceKind(maxHeartRate: number | null): string {
    return maxHeartRate !== null ? "theoretical" : "recorded";
}

// "Health stats" card of the profile page. Profile (BMI, age, zones) recomputed
// live on every keystroke; cardio stats (cardio age, VDOT VO2max, cardiac load)
// derived from recorded sessions. No backend computation. Each tile carries a
// CSS tooltip (.tip): how the value is computed when it exists, how to unlock
// it otherwise — the notes do not clutter the card.
export default function HealthStats({ values, activities, now }: Readonly<HealthStatsProps>) {
    const { age, maxHeartRate, bmi, bmiInfo, zones } = profileStats(values);
    const { bestMaxHr, cardioAgeValue, referenceMaxHr, charge, band } = cardioStats(activities, now, maxHeartRate);
    const vo2max = bestRunVo2max(activities);

    const hasProfileData = age !== null || bmi !== null;
    const hasHrData = charge !== null || cardioAgeValue !== null;

    //===Tooltips (hover): how the stat is computed, or how to unlock it===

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
            ? `Avg HR of your last 30 days of sessions, in % of max HR (${hrSourceKind(maxHeartRate)}: ${referenceMaxHr} bpm).`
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
                        {/* Row 1: age, BMI, cardio age */}
                        <div className="row g-3 text-center">
                            <div className="col-4">
                                <div className="border rounded p-3 h-100 tip" data-tip={ageTip}>
                                    <div className="small text-muted">Age</div>
                                    <div className="fs-4 fw-bold">{age ?? "—"}</div>
                                </div>
                            </div>

                            {/* BMI + WHO category */}
                            <div className="col-4">
                                <div className="border rounded p-3 h-100 tip" data-tip={bmiTip}>
                                    <div className="small text-muted">BMI</div>
                                    <div className="fs-4 fw-bold">{bmi ?? "—"}</div>
                                    {bmiInfo && (
                                        <span className={`badge ${bmiInfo.badgeClass}`}>
                                            {bmiInfo.label}
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Cardio age (inverted Tanaka on the best observed max HR) */}
                            <div className="col-4">
                                <div className="border rounded p-3 h-100 tip" data-tip={cardioAgeTip}>
                                    <div className="small text-muted">Cardio age</div>
                                    <div className="fs-4 fw-bold">{cardioAgeValue ?? "—"}</div>
                                </div>
                            </div>
                        </div>

                        {zones && (
                            <>
                                <h6 className="mt-4 mb-2 tip d-inline-block" data-tip={zonesTip}>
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

                        {/* Row 2: VO2max + cardiac load (wide) */}
                        <div className="row g-3 mt-3">
                            {/* Estimated VO2max (VDOT, best recorded run) */}
                            <div className="col-4">
                                <div className="border rounded p-3 h-100 text-center tip" data-tip={vo2maxTip}>
                                    <div className="small text-muted">VO2max</div>
                                    <div className="fs-4 fw-bold">{vo2max ?? "—"}</div>
                                    <div className="small text-muted">mL/kg/min</div>
                                </div>
                            </div>

                            <div className="col-8">
                                <div className="border rounded p-3 h-100 tip" data-tip={chargeTip}>
                                    <div className="small text-muted">Cardiac load</div>
                                    {charge !== null && band ? (
                                        <>
                                            <div className="d-flex align-items-center gap-2 mt-1">
                                                <progress
                                                    className={`health-progress flex-grow-1 ${band.barClass}`}
                                                    aria-label="Cardiac load"
                                                    value={Math.min(charge, 100)}
                                                    max={100}
                                                />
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
