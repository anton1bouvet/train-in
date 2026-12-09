import { useEffect, useState } from "react";
import Card from "./Card.tsx";
import Stars from "./Stars.tsx";
import { getCoachFeedback, getMyCoach, removeMyCoach, setMyCoach } from "../services/Api";
import type { Coach, CoachFeedback } from "../services/Api";

interface CoachCardProps {
  onOpenReview: (id: number) => void;
  onSessionExpired: () => void;
}


export default function CoachCard({ onOpenReview, onSessionExpired }: Readonly<CoachCardProps>) {
  const [coach, setCoach] = useState<Coach | null>(null);
  const [feedback, setFeedback] = useState<CoachFeedback[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0); // +1 = recharger les données
  const [isEditing, setIsEditing] = useState(false);
  const [username, setUsername] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([getMyCoach(), getCoachFeedback()])
      .then(([myCoach, list]) => {
        if (cancelled) return;
        setCoach(myCoach);
        setFeedback(list);
      })
      .catch((err: Error) => {
        if (cancelled) return;
        if (err.message === "Session expired") onSessionExpired();
        else setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => { cancelled = true; };
  }, [version, onSessionExpired]);


  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
      setIsEditing(false);
      setUsername("");
      setVersion((v) => v + 1);
    } catch (err) {
      const message = (err as Error).message;
      if (message === "Session expired") onSessionExpired();
      else setError(message);
    }
  };

  const showForm = isEditing || coach === null;

  return (
    <Card title="Coach feedback" icon="bi-chat-left-text" isLoading={isLoading}>
      {error && <div className="alert alert-danger py-1 small">{error}</div>}

      {coach && !isEditing && (
        <div className="d-flex justify-content-between align-items-center mb-3">
          <span>
            Your coach: <strong>{coach.username}</strong>
          </span>
          <span>
            <button type="button" className="btn btn-sm btn-link p-0 me-2" onClick={() => setIsEditing(true)}>Change</button>
            <button type="button" className="btn btn-sm btn-link text-danger p-0" onClick={() => { void run(removeMyCoach); }}>Remove</button>
          </span>
        </div>
      )}

      {showForm && (
        <div className="mb-3">
          {coach === null && <p className="text-muted small mb-2">You have no coach yet. Enter your coach's username:</p>}
          <div className="input-group input-group-sm">
            <input
              className="form-control"
              placeholder="Coach's username"
              aria-label="Coach's username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-primary"
              disabled={username.trim() === ""}
              onClick={() => { void run(() => setMyCoach(username.trim())); }}
            >
              Set coach
            </button>
            {isEditing && (
              <button type="button" className="btn btn-outline-secondary" onClick={() => { setIsEditing(false); setUsername(""); }}>
                Cancel
              </button>
            )}
          </div>
        </div>
      )}

      {coach && !isEditing && (
        feedback.length === 0 ? (
          <p className="text-muted mb-0">No feedback yet.</p>
        ) : (
          feedback.slice(0, 3).map((f) => (
            <button
              key={f.id}
              type="button"
              className="d-block w-100 text-start border border-primary rounded p-2 mb-2 bg-transparent"
              onClick={() => onOpenReview(f.activity)}
            >
              <div className="d-flex justify-content-between align-items-center gap-2">
                <small className="text-primary fw-semibold">From {f.author}</small>
                {f.rating !== null && <Stars value={f.rating} />}
              </div>
              <div className="text-truncate">{f.activity_title}</div>
              <div className="small text-muted text-truncate">{f.text}</div>
            </button>
          ))
        )
      )}
    </Card>
  );
}
