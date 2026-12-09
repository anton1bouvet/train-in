import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { register, validateAccount, ApiValidationError } from "../services/Api";
import PasswordInput from "./PasswordInput";
import SportProfileFields from "./SportProfileFields.tsx";
import {
    emptySportProfile,
    toProfileInput,
    validateSportProfile,
    type SportProfileValues,
} from "../utils/profile";

interface RegisterProps {
    onSuccess: () => void;
    onSwitchToLogin: () => void;
}

const STEP1_FIELDS: ReadonlySet<string> = new Set(["username", "email", "password", "birth_date"]);

export default function Register({ onSuccess, onSwitchToLogin }: Readonly<RegisterProps>) {
    const [step, setStep] = useState<1 | 2>(1);

    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [email, setEmail] = useState("");
    const [sportProfile, setSportProfile] = useState<SportProfileValues>(emptySportProfile);

    const [errors, setErrors] = useState<Record<string, string>>({});
    const [serverError, setServerError] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [isValidating, setIsValidating] = useState(false);

    const formRef = useRef<HTMLFormElement | null>(null);

    const updateProfile = (field: keyof SportProfileValues, value: string | number) =>
        setSportProfile((prev) => ({ ...prev, [field]: value }));

    // Enter submits from any field, bypassing whatever blocks the browser's
    // implicit submission (autofilled fields, date pickers, focus quirks).
    // Attached imperatively (not as a JSX prop) so the listener does not sit
    // on a non-interactive element.
    useEffect(() => {
        const form = formRef.current;
        if (form === null) return;

        const onKeyDown = (event: KeyboardEvent) => {
            const target = event.target as HTMLElement;
            if (
                event.key === "Enter" &&
                !event.shiftKey &&
                target.tagName !== "BUTTON" &&
                target.tagName !== "TEXTAREA"
            ) {
                event.preventDefault();
                form.requestSubmit();
            }
        };

        form.addEventListener("keydown", onKeyDown);
        return () => form.removeEventListener("keydown", onKeyDown);
    }, [step]);

    const applyApiError = (error: unknown, backToStep1 = false) => {
        if (error instanceof ApiValidationError && Object.keys(error.fields).length > 0) {
            setErrors(error.fields);
            if (backToStep1 && Object.keys(error.fields).some((field) => STEP1_FIELDS.has(field))) {
                setStep(1);
            }
        } else {
            setServerError(error instanceof Error ? error.message : "Something went wrong.");
        }
    };

    const validateStep1 = (): boolean => {
        const newErrors: Record<string, string> = {};

        if (!username) newErrors.username = "Username is required.";
        else if (username.length < 3) newErrors.username = "Username must be at least 3 characters.";
        else if (username.length > 30) newErrors.username = "Username cannot exceed 30 characters.";
        else if (!/^[a-zA-Z0-9]+$/.test(username)) newErrors.username = "Only letters and numbers are allowed.";

        if (!email) newErrors.email = "Email is required.";
        // Disjoint character classes (no ".") keep the matching linear.
        else if (!/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) newErrors.email = "Enter a valid email address.";

        if (!password) newErrors.password = "Password is required.";
        else if (password.length < 8) newErrors.password = "Password must be at least 8 characters.";

        if (!sportProfile.birth_date) newErrors.birth_date = "Birth date is required.";

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleNext = async () => {
        if (!validateStep1()) return;

        setIsValidating(true);
        try {
            await validateAccount({
                username,
                password,
                email,
                birth_date: sportProfile.birth_date || null,
            });
            setErrors({});
            setServerError(null);
            setStep(2);
        } catch (error) {
            applyApiError(error);
        } finally {
            setIsValidating(false);
        }
    };

    const handleBack = () => {
        setErrors({});
        setServerError(null);
        setStep(1);
    };

    const handleSubmit = async (event: SyntheticEvent<HTMLFormElement>) => {
        event.preventDefault();
        setServerError(null);
        setErrors({});
        setIsLoading(true);

        const profileErrors = validateSportProfile(sportProfile);
        if (Object.keys(profileErrors).length > 0) {
            setErrors(profileErrors);
            setIsLoading(false);
            return;
        }

        try {
            await register({
                username,
                password,
                email,
                ...toProfileInput(sportProfile),
            });
            onSuccess();
        } catch (error) {
            applyApiError(error, true);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="d-flex vh-100">
            <aside className="auth-pane d-none d-lg-flex flex-column justify-content-end p-5">
                <h1 className="brand display-4 m-0">
                    TRAIN<span className="brand-dash">-</span>IN
                </h1>
                <p className="auth-tagline mt-3 mb-0">
                    Plan your training, log every session, and follow your
                    progress week after week.
                </p>
            </aside>
            <main className="d-flex align-items-center justify-content-center flex-grow-1 p-3">
                <div className="card shadow-sm w-100" style={{ maxWidth: 400 }}>
                    <div className="card-body p-4">
                        <h4 className="brand d-lg-none text-center mb-1">
                            TRAIN<span className="brand-dash">-</span>IN
                        </h4>
                        <h5 className="text-center mb-1">
                            {step === 1 ? "Create an account" : "Sport profile"}
                        </h5>
                        <p className="text-center text-muted small mb-4">
                            Step {step} of 2
                        </p>

                    {serverError && (
                        <div className="alert alert-danger py-2">{serverError}</div>
                    )}

                    {step === 1 ? (
                        <form ref={formRef} onSubmit={(e) => { e.preventDefault(); void handleNext(); }}>
                            {/* Nom d'utilisateur */}
                            <div className="mb-3">
                                <label htmlFor="username" className="form-label">
                                    Username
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

                            {/* Mot de passe (avec œil afficher/masquer) */}
                            <div className="mb-3">
                                <label htmlFor="password" className="form-label">
                                    Password
                                </label>
                                <PasswordInput
                                    id="password"
                                    value={password}
                                    onChange={setPassword}
                                    autoComplete="new-password"
                                    required
                                    error={errors.password}
                                />
                            </div>

                            {/* Date de naissance : règle métier (16 ans min), donc à l'étape compte */}
                            <SportProfileFields
                                idPrefix="register"
                                fields={["birth_date"]}
                                values={sportProfile}
                                errors={errors}
                                onChange={updateProfile}
                            />

                            {/* Boutons */}
                            <div className="d-grid gap-2">
                                <button type="submit" className="btn btn-primary" disabled={isValidating}>
                                    {isValidating ? "Checking..." : "Continue"}
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-outline-secondary"
                                    onClick={onSwitchToLogin}
                                >
                                    Already have an account? Log in
                                </button>
                            </div>
                        </form>
                    ) : (
                        <form ref={formRef} onSubmit={handleSubmit}>
                            {/* Taille, poids, sport : tous facultatifs, gardés si renseignés */}
                            <SportProfileFields
                                idPrefix="register"
                                fields={["height_cm", "weight_kg", "main_sport"]}
                                optionalFields={["height_cm", "weight_kg"]}
                                values={sportProfile}
                                errors={errors}
                                onChange={updateProfile}
                            />

                            {/* Boutons */}
                            <div className="d-grid gap-2">
                                <button
                                    type="submit"
                                    className="btn btn-primary"
                                    disabled={isLoading}
                                >
                                    {isLoading ? "Creating account..." : "Create my account"}
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-link btn-sm"
                                    onClick={handleBack}
                                    disabled={isLoading}
                                >
                                    Back
                                </button>
                            </div>
                        </form>
                    )}
                    </div>
                </div>
            </main>
        </div>
    );
}
