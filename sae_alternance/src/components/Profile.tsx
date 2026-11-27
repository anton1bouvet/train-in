import { useEffect, useState, type FormEvent } from "react";
import { getMe, getProfile, updateProfile } from "../services/Api";
import type { Profile } from "../services/Api";
import SportProfileFields from "./SportProfileFields.tsx";
import {
    emptySportProfile,
    toProfileInput,
    validateSportProfile,
    type SportProfileValues,
} from "../utils/profile";

interface ProfileProps {
    onSessionExpired: () => void;
}

export default function Profile({ onSessionExpired }: ProfileProps) {
    // Infos en lecture seule (username via /me/), le reste est éditable
    const [username, setUsername] = useState("");
    const [sportProfile, setSportProfile] = useState<SportProfileValues>(emptySportProfile);

    const [errors, setErrors] = useState<Record<string, string>>({});
    const [serverError, setServerError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    // Chargement du profil (et du pseudo) à l'affichage de la page
    useEffect(() => {
        getMe()
            .then((me) => setUsername(me.username))
            .catch(() => setUsername(""));

        getProfile()
            .then((profile: Profile) => {
                setSportProfile({
                    birth_date: profile.birth_date ?? "",
                    height_cm: profile.height_cm ?? "",
                    weight_kg: profile.weight_kg === null ? "" : Number(profile.weight_kg),
                    main_sport: profile.main_sport,
                });
            })
            .catch((err: Error) => {
                if (err.message === "Session expired") onSessionExpired();
                else setServerError("Impossible de charger votre profil.");
            });
    }, [onSessionExpired]);

    const handleChange = (field: keyof SportProfileValues, value: string | number | "") => {
        setSportProfile((prev) => ({ ...prev, [field]: value }));
    };

    // Mêmes règles que le backend, pour éviter d'envoyer des données déjà invalides
    const validate = (): boolean => {
        const newErrors = validateSportProfile(sportProfile);
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setServerError(null);
        setSuccess(null);

        if (!validate()) return;

        setIsLoading(true);

        try {
            await updateProfile(toProfileInput(sportProfile));
            setSuccess("Profil enregistré avec succès !");
        } catch (error) {
            setServerError(error instanceof Error ? error.message : "Une erreur est survenue.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="row justify-content-center">
            <div className="col-12 col-md-8 col-lg-6">
                <div className="card shadow-sm">
                    <div className="card-body p-4">
                        <h5 className="fw-bold mb-3">
                            <i className="bi bi-person me-2"></i>Mon profil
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
                                Nom d'utilisateur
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
                                    disabled={isLoading}
                                >
                                    {isLoading ? "Enregistrement..." : "Enregistrer"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
}
