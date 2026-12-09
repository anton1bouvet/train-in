import type { SportProfileValues } from "../utils/profile";
import { sportOptions } from "../utils/activity";

interface SportProfileFieldsProps {
    values: SportProfileValues;
    errors: Record<string, string>;
    onChange: (field: keyof SportProfileValues, value: string | number) => void;
    // Prefix of the id/htmlFor: lets the component be used twice on one page (register + profile)
    idPrefix?: string;
    // Subset of fields to display (default: all 4). The 2-step registration
    // shows the birth date at step 1 and the rest at step 2.
    fields?: (keyof SportProfileValues)[];
    // Optional fields: adds "(optional)" to their label (registration step 2)
    optionalFields?: (keyof SportProfileValues)[];
}

export default function SportProfileFields({ values, errors, onChange, idPrefix = "profile", fields, optionalFields = [] }: Readonly<SportProfileFieldsProps>) {
    const id = (name: string) => `${idPrefix}_${name}`;
    const show = (name: keyof SportProfileValues) => !fields || fields.includes(name);
    const label = (name: keyof SportProfileValues, text: string) =>
        optionalFields.includes(name) ? `${text} (optional)` : text;

    return (
        <>
            {show("height_cm") && (
                <div className="mb-3">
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
                    <label htmlFor={id("main_sport")} className="form-label">
                        {label("main_sport", "Main sport")}
                    </label>
                    <select
                        id={id("main_sport")}
                        className={`form-select ${errors.main_sport ? "is-invalid" : ""}`}
                        value={values.main_sport}
                        onChange={(e) => onChange("main_sport", e.target.value)}
                    >
                        {/* Same source as ActivityForm and EventForm */}
                        {sportOptions.map((s) => (
                            <option key={s.value} value={s.value}>
                                {s.label}
                            </option>
                        ))}
                    </select>
                    {errors.main_sport && (
                        <div className="invalid-feedback">{errors.main_sport}</div>
                    )}
                </div>
            )}

            {show("birth_date") && (
                <div className="mb-3">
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
