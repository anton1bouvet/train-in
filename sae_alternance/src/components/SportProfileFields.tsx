import type { SportProfileValues } from "../utils/profile";

interface SportProfileFieldsProps {
    values: SportProfileValues;
    errors: Record<string, string>;
    onChange: (field: keyof SportProfileValues, value: string | number | "") => void;
    // Préfixe des id/htmlFor : permet d'utiliser le composant deux fois sur une même page (register + profil)
    idPrefix?: string;
}

// Bloc de champs profil partagé entre Register et Profile (taille, poids, sport, date de naissance)
export default function SportProfileFields({ values, errors, onChange, idPrefix = "profile" }: SportProfileFieldsProps) {
    const id = (name: string) => `${idPrefix}_${name}`;

    return (
        <>
            {/* Taille (cm) */}
            <div className="mb-3">
                <label htmlFor={id("height_cm")} className="form-label">
                    Taille (cm)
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

            {/* Poids (kg) */}
            <div className="mb-3">
                <label htmlFor={id("weight_kg")} className="form-label">
                    Poids (kg)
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

            {/* Sport principal */}
            <div className="mb-3">
                <label htmlFor={id("main_sport")} className="form-label">
                    Sport principal
                </label>
                <select
                    id={id("main_sport")}
                    className="form-select"
                    value={values.main_sport}
                    onChange={(e) => onChange("main_sport", e.target.value)}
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
                <label htmlFor={id("birth_date")} className="form-label">
                    Date de naissance
                </label>
                <input
                    id={id("birth_date")}
                    type="date"
                    className="form-control"
                    value={values.birth_date}
                    onChange={(e) => onChange("birth_date", e.target.value)}
                />
            </div>
        </>
    );
}
