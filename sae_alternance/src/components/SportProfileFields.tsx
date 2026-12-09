import type { SportProfileValues } from "../utils/profile";

interface SportProfileFieldsProps {
    values: SportProfileValues;
    errors: Record<string, string>;
    onChange: (field: keyof SportProfileValues, value: string | number) => void;
    // Préfixe des id/htmlFor : permet d'utiliser le composant deux fois sur une même page (register + profil)
    idPrefix?: string;
    // Sous-ensemble de champs à afficher (défaut : les 4). L'inscription en 2 étapes
    // affiche la date de naissance à l'étape 1 et le reste à l'étape 2.
    fields?: (keyof SportProfileValues)[];
    // Champs facultatifs : ajoute « (optional) » à leur libellé (inscription étape 2)
    optionalFields?: (keyof SportProfileValues)[];
}

// Bloc de champs profil partagé entre Register et Profile (taille, poids, sport, date de naissance)
export default function SportProfileFields({ values, errors, onChange, idPrefix = "profile", fields, optionalFields = [] }: Readonly<SportProfileFieldsProps>) {
    const id = (name: string) => `${idPrefix}_${name}`;
    const show = (name: keyof SportProfileValues) => !fields || fields.includes(name);
    const label = (name: keyof SportProfileValues, text: string) =>
        optionalFields.includes(name) ? `${text} (optional)` : text;

    return (
        <>
            {show("height_cm") && (
                <div className="mb-3">
                    {/* Taille (cm) */}
                    <label htmlFor={id("height_cm")} className="form-label">
                        {label("height_cm", "Height (cm)")}
                    </label>
                    <input
                        id={id("height_cm")}
                        type="number"
                        className={`form-control ${errors.height_cm ? "is-invalid" : ""}`}
                        value={values.height_cm}
                        onChange={(e) => onChange("height_cm", e.target.value === "" ? "" : Number(e.target.value))}
                    />
                    {errors.height_cm && (
                        <div className="invalid-feedback">{errors.height_cm}</div>
                    )}
                </div>
            )}

            {show("weight_kg") && (
                <div className="mb-3">
                    {/* Poids (kg) */}
                    <label htmlFor={id("weight_kg")} className="form-label">
                        {label("weight_kg", "Weight (kg)")}
                    </label>
                    <input
                        id={id("weight_kg")}
                        type="number"
                        step="0.1"
                        className={`form-control ${errors.weight_kg ? "is-invalid" : ""}`}
                        value={values.weight_kg}
                        onChange={(e) => onChange("weight_kg", e.target.value === "" ? "" : Number(e.target.value))}
                    />
                    {errors.weight_kg && (
                        <div className="invalid-feedback">{errors.weight_kg}</div>
                    )}
                </div>
            )}

            {show("main_sport") && (
                <div className="mb-3">
                    {/* Sport principal */}
                    <label htmlFor={id("main_sport")} className="form-label">
                        {label("main_sport", "Main sport")}
                    </label>
                    <select
                        id={id("main_sport")}
                        className={`form-select ${errors.main_sport ? "is-invalid" : ""}`}
                        value={values.main_sport}
                        onChange={(e) => onChange("main_sport", e.target.value)}
                    >
                        <option value="running">Running</option>
                        <option value="cycling">Cycling</option>
                        <option value="swimming">Swimming</option>
                        <option value="walking">Walking</option>
                        <option value="strength">Strength training</option>
                        <option value="other">Other</option>
                    </select>
                    {errors.main_sport && (
                        <div className="invalid-feedback">{errors.main_sport}</div>
                    )}
                </div>
            )}

            {show("birth_date") && (
                <div className="mb-3">
                    {/* Date de naissance */}
                    <label htmlFor={id("birth_date")} className="form-label">
                        {label("birth_date", "Birth date")}
                    </label>
                    <input
                        id={id("birth_date")}
                        type="date"
                        className={`form-control ${errors.birth_date ? "is-invalid" : ""}`}
                        value={values.birth_date}
                        onChange={(e) => onChange("birth_date", e.target.value)}
                    />
                    {errors.birth_date && (
                        <div className="invalid-feedback">{errors.birth_date}</div>
                    )}
                </div>
            )}
        </>
    );
}
