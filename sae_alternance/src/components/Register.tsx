import { useState, type FormEvent } from "react";
import { register } from "../services/Api";

interface RegisterProps {
    onSuccess: () => void;
    onSwitchToLogin: () => void;
}

export default function Register({ onSuccess, onSwitchToLogin }: RegisterProps) {
    // États pour les champs du formulaire
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [email, setEmail] = useState("");
    // const [gender, setGender] = useState<"M" | "F" | "O">("M");
    const [height_cm, setHeightCm] = useState<number | "" >("");
    const [weight_kg, setWeightKg] = useState<number | "" >("");
    const [main_sport, setMainSport] = useState("running");
    const [birth_date, setBirthDate] = useState("");

    // États pour les erreurs et le chargement
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [serverError, setServerError] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    // Validation côté client
    const validate = (): boolean => {
        const newErrors: Record<string, string> = {};

        if (!username) newErrors.username = "Le nom d'utilisateur est obligatoire.";
        else if (username.length < 3) newErrors.username = "Le nom d'utilisateur doit contenir au moins 3 caractères.";
        else if (username.length > 30) newErrors.username = "Le nom d'utilisateur ne peut pas dépasser 30 caractères.";
        else if (!/^[a-zA-Z0-9]+$/.test(username)) newErrors.username = "Seuls les lettres et chiffres sont autorisés.";

        if (!email) newErrors.email = "L'email est obligatoire.";
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) newErrors.email = "Saisissez une adresse email valide.";

        if (!password) newErrors.password = "Le mot de passe est obligatoire.";
        else if (password.length < 8) newErrors.password = "Le mot de passe doit contenir au moins 8 caractères.";

        if (height_cm !== "" && (height_cm < 50 || height_cm > 250)) {
            newErrors.height_cm = "La taille doit être entre 50 et 250 cm.";
        }

        if (weight_kg !== "" && (weight_kg < 2 || weight_kg > 300)) {
            newErrors.weight_kg = "Le poids doit être entre 2 et 300 kg.";
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    // Soumission du formulaire
    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setServerError(null);

        if (!validate()) return;

        setIsLoading(true);

        try {
            await register({
                username,
                password,
                email,
                // gender,
                height_cm: height_cm === "" ? null : Number(height_cm),
                weight_kg: weight_kg === "" ? null : Number(weight_kg),
                main_sport,
                birth_date: birth_date || undefined,
            });
            onSuccess();  // Appelle la fonction de succès (redirection dans App.tsx)
        } catch (error) {
            setServerError(error instanceof Error ? error.message : "Une erreur est survenue.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="d-flex align-items-center justify-content-center vh-100 bg-light">
            <div className="card shadow-sm" style={{ width: 360 }}>
                <div className="card-body p-4">
                    <h4 className="fw-bold text-center mb-4">TRAIN-IN</h4>
                    <h5 className="text-center mb-3">Créer un compte</h5>

                    {serverError && (
                        <div className="alert alert-danger py-2">{serverError}</div>
                    )}

                    <form onSubmit={handleSubmit}>
                        {/* Nom d'utilisateur */}
                        <div className="mb-3">
                            <label htmlFor="username" className="form-label">
                                Nom d'utilisateur
                            </label>
                            <input
                                id="username"
                                type="text"
                                className={`form-control ${errors.username ? "is-invalid" : ""}`}
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                autoComplete="username"
                                required
                            />
                            {errors.username && (
                                <div className="invalid-feedback">{errors.username}</div>
                            )}
                        </div>

                        {/* Email */}
                        <div className="mb-3">
                            <label htmlFor="email" className="form-label">
                                Email
                            </label>
                            <input
                                id="email"
                                type="email"
                                className={`form-control ${errors.email ? "is-invalid" : ""}`}
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                autoComplete="email"
                                required
                            />
                            {errors.email && (
                                <div className="invalid-feedback">{errors.email}</div>
                            )}
                        </div>

                        {/* Mot de passe */}
                        <div className="mb-3">
                            <label htmlFor="password" className="form-label">
                                Mot de passe
                            </label>
                            <input
                                id="password"
                                type="password"
                                className={`form-control ${errors.password ? "is-invalid" : ""}`}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                autoComplete="new-password"
                                required
                            />
                            {errors.password && (
                                <div className="invalid-feedback">{errors.password}</div>
                            )}
                        </div>

                        {/*/!* Genre *!/*/}
                        {/*<div className="mb-3">*/}
                        {/*    <label htmlFor="gender" className="form-label">Genre</label>*/}
                        {/*    <select*/}
                        {/*        id="gender"*/}
                        {/*        className="form-select"*/}
                        {/*        value={gender}*/}
                        {/*        onChange={(e) => setGender(e.target.value as "M" | "F" | "O")}*/}
                        {/*    >*/}
                        {/*        <option value="M">Homme</option>*/}
                        {/*        <option value="F">Femme</option>*/}
                        {/*        <option value="O">Autre</option>*/}
                        {/*    </select>*/}
                        {/*</div>*/}

                        {/* Taille (cm) */}
                        <div className="mb-3">
                            <label htmlFor="height_cm" className="form-label">
                                Taille (cm)
                            </label>
                            <input
                                id="height_cm"
                                type="number"
                                className={`form-control ${errors.height_cm ? "is-invalid" : ""}`}
                                value={height_cm}
                                onChange={(e) => setHeightCm(e.target.value === "" ? "" : Number(e.target.value))}
                            />
                            {errors.height_cm && (
                                <div className="invalid-feedback">{errors.height_cm}</div>
                            )}
                        </div>

                        {/* Poids (kg) */}
                        <div className="mb-3">
                            <label htmlFor="weight_kg" className="form-label">
                                Poids (kg)
                            </label>
                            <input
                                id="weight_kg"
                                type="number"
                                step="0.1"
                                className={`form-control ${errors.weight_kg ? "is-invalid" : ""}`}
                                value={weight_kg}
                                onChange={(e) => setWeightKg(e.target.value === "" ? "" : Number(e.target.value))}
                            />
                            {errors.weight_kg && (
                                <div className="invalid-feedback">{errors.weight_kg}</div>
                            )}
                        </div>

                        {/* Sport principal */}
                        <div className="mb-3">
                            <label htmlFor="main_sport" className="form-label">
                                Sport principal
                            </label>
                            <select
                                id="main_sport"
                                className="form-select"
                                value={main_sport}
                                onChange={(e) => setMainSport(e.target.value)}
                            >
                                <option value="running">Course à pied</option>
                                <option value="cycling">Cyclisme</option>
                                <option value="swimming">Natation</option>
                                <option value="walking">Marche</option>
                                <option value="strength">Musculation</option>
                                <option value="other">Autre</option>
                            </select>
                        </div>

                        {/* Date de naissance */}
                        <div className="mb-3">
                            <label htmlFor="birth_date" className="form-label">
                                Date de naissance
                            </label>
                            <input
                                id="birth_date"
                                type="date"
                                className="form-control"
                                value={birth_date}
                                onChange={(e) => setBirthDate(e.target.value)}
                            />
                        </div>

                        {/* Boutons */}
                        <div className="d-grid gap-2">
                            <button
                                type="submit"
                                className="btn btn-primary"
                                disabled={isLoading}
                            >
                                {isLoading ? "Création en cours..." : "S'inscrire"}
                            </button>
                            <button
                                type="button"
                                className="btn btn-outline-secondary"
                                onClick={onSwitchToLogin}
                            >
                                Déjà un compte ? Se connecter
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
}