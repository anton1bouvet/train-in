import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { login } from "../services/Api";
import PasswordInput from "./PasswordInput";


interface LoginProps {
  onSuccess: () => void;
  onSwitchToRegister: () => void;
}

export default function Login({ onSuccess, onSwitchToRegister }: Readonly<LoginProps>) {

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");


  const [error, setError] = useState<string | null>(null);


  const [isLoading, setIsLoading] = useState(false);

  const formRef = useRef<HTMLFormElement | null>(null);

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
  }, []);


  const handleSubmit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      await login(username, password);
      onSuccess();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not log in.");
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
          Plan your training, log every session, and follow your progress week
          after week.
        </p>
      </aside>
      <main className="d-flex align-items-center justify-content-center flex-grow-1 p-3">
        <div className="card shadow-sm w-100" style={{ maxWidth: 400 }}>
          <div className="card-body p-4">
            <h4 className="brand d-lg-none text-center mb-4">
              TRAIN<span className="brand-dash">-</span>IN
            </h4>

          <form ref={formRef} onSubmit={handleSubmit}>
            <div className="mb-3">
              <label htmlFor="username" className="form-label">
                Username
              </label>
              <input
                id="username"
                type="text"
                className="form-control"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                required
              />
            </div>

            <div className="mb-3">
              <label htmlFor="password" className="form-label">
                Password
              </label>
              <PasswordInput
                id="password"
                value={password}
                onChange={setPassword}
                autoComplete="current-password"
                required
              />
            </div>

            {}
            {error && <div className="alert alert-danger py-2">{error}</div>}

            <button
              type="submit"
              className="btn btn-primary w-100"
              disabled={isLoading}
            >
              {isLoading ? "Logging in..." : "Log in"}
            </button>
            <button
                type="button"
                className="btn btn-outline-secondary w-100 mt-2"
                onClick={onSwitchToRegister}
            >
              Create an account
            </button>
          </form>
          </div>
        </div>
      </main>
    </div>
  );
}
