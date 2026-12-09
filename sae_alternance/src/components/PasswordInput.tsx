import { useState } from "react";

interface PasswordInputProps {
    id: string;
    value: string;
    onChange: (value: string) => void;
    autoComplete: string;
    required?: boolean;
    // Error message shown under the field. It must be rendered INSIDE the input-group:
    // Bootstrap only displays .invalid-feedback when it is a sibling of the .is-invalid
    // input, which is nested inside the group.
    error?: string;
}

// Password field with an eye button to show/hide the input
export default function PasswordInput({
    id,
    value,
    onChange,
    autoComplete,
    required = false,
    error,
}: Readonly<PasswordInputProps>) {
    const [visible, setVisible] = useState(false);

    return (
        <div className={error ? "input-group has-validation" : "input-group"}>
            <input
                id={id}
                type={visible ? "text" : "password"}
                className={`form-control ${error ? "is-invalid" : ""}`}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                autoComplete={autoComplete}
                required={required}
            />
            <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={() => setVisible((v) => !v)}
                aria-label={visible ? "Hide password" : "Show password"}
                tabIndex={-1}  // keep it out of the form tab order
            >
                <i className={`bi ${visible ? "bi-eye-slash" : "bi-eye"}`} />
            </button>
            {error && <div className="invalid-feedback">{error}</div>}
        </div>
    );
}
