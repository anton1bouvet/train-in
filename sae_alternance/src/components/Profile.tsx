import { useEffect, useState, type SyntheticEvent } from "react";
import { getActivities, getMe, getProfile, updateProfile } from "../services/Api";
import type { Activity, Profile } from "../services/Api";
import SportProfileFields from "./SportProfileFields.tsx";
import HealthStats from "./HealthStats.tsx";
import {
    emptySportProfile,
    toProfileInput,
    validateSportProfile,
    type SportProfileValues,
} from "../utils/profile";

interface ProfileProps {
    onSessionExpired: () => void;
}

export default function Profile({ onSessionExpired }: Readonly<ProfileProps>) {
    // Infos en lecture seule (username via /me/), le reste est éditable
    const [username, setUsername] = useState("");
    const [sportProfile, setSportProfile] = useState<SportProfileValues>(emptySportProfile);
    // Snapshot of the values as last loaded/saved: Save stays disabled until the
    // user actually changes something, and re-disables after a successful save.
    const [savedProfile, setSavedProfile] = useState<SportProfileValues>(emptySportProfile);

    const [errors, setErrors] = useState<Record<string, string>>({});
    const [serverError, setServerError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    // Séances terminées : leurs FC enregistrées alimentent les stats cardio de la carte.
    // statsNow fige l'heure de référence des fenêtres 7/30 jours au chargement.
    const [activities, setActivities] = useState<Activity[]>([]);
    const [statsNow, setStatsNow] = useState<number | null>(null);

    const isDirty = JSON.stringify(sportProfile) !== JSON.stringify(savedProfile);

    // Chargement du profil (et du pseudo) à l'affichage de la page
    useEffect(() => {
        getMe()
            .then((me) => setUsername(me.username))
            .catch(() => setUsername(""));

        getProfile()
            .then((profile: Profile) => {
                const loaded: SportProfileValues = {
                    birth_date: profile.birth_date ?? "",
                    height_cm: profile.height_cm ?? "",
                    weight_kg: profile.weight_kg === null ? "" : Number(profile.weight_kg),
                    main_sport: profile.main_sport,
                };
                setSportProfile(loaded);
                setSavedProfile(loaded);
            })
            .catch((err: Error) => {
                if (err.message === "Session expired") onSessionExpired();
                else setServerError("Could not load your profile.");
            });

        // Les séances ne bloquent pas l'affichage du profil : en cas d'échec,
        // les stats cardio restent simplement en "—"
        const referenceNow = Date.now();
        getActivities()
            .then((list) => {
                setActivities(list);
                setStatsNow(referenceNow);
            })
            .catch((err: Error) => {
                if (err.message === "Session expired") onSessionExpired();
            });
    }, [onSessionExpired]);

    const handleChange = (field: keyof SportProfileValues, value: string | number) => {
        setSportProfile((prev) => ({ ...prev, [field]: value }));
    };

    // Mêmes règles que le backend, pour éviter d'envoyer des données déjà invalides
    const validate = (): boolean => {
        const newErrors = validateSportProfile(sportProfile);
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = async (event: SyntheticEvent<HTMLFormElement>) => {
        event.preventDefault();
        setServerError(null);
        setSuccess(null);

        if (!validate()) return;

        setIsLoading(true);

        try {
            await updateProfile(toProfileInput(sportProfile));
            setSavedProfile(sportProfile);
            setSuccess("Profile saved.");
        } catch (error) {
            setServerError(error instanceof Error ? error.message : "Something went wrong.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="row justify-content-center g-3">
            {/* Desktop (lg+) : les deux cartes côte à côte pour tenir sans scroll ;
                mobile : col-12, elles s'empilent verticalement. */}
            <div className="col-12 col-lg-6">
                <div className="card shadow-sm h-100">
                    <div className="card-body p-4">
                        <h5 className="fw-bold mb-3">
                            <i className="bi bi-person me-2"></i>My profile
                        </h5>

                        {serverError && (
                            <div className="alert alert-danger py-2">{serverError}</div>
                        )}
                        {success && (
                            <div className="alert alert-success py-2">{success}</div>
                        )}

                        {/* Lecture seule : identifiant du compte */}
                        <div className="mb-3">
                            <label htmlFor="profile_username" className="form-label">
                                Username
                            </label>
                            <input
                                id="profile_username"
                                type="text"
                                className="form-control"
                                value={username}
                                disabled
                            />
                        </div>

                        <form onSubmit={handleSubmit}>
                            <SportProfileFields values={sportProfile} errors={errors} onChange={handleChange} />

                            <div className="d-grid">
                                <button
                                    type="submit"
                                    className="btn btn-primary"
                                    disabled={!isDirty || isLoading}
                                >
                                    {isLoading ? "Saving..." : "Save"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>

            {/* Statistiques santé : champs du formulaire (IMC, âge, FC max) +
                FC des séances enregistrées (âge cardio, FC repos, VO2max) */}
            <div className="col-12 col-lg-6">
                <HealthStats values={sportProfile} activities={activities} now={statsNow} />
            </div>
        </div>
    );
}
