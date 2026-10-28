import { useEffect, useState } from "react";
import { getFriends, getShares, shareActivity } from "../services/Api";
import type { Activity, FriendUser } from "../services/Api";

interface ShareModalProps {
  activity: Activity;
  onClose: () => void;
  onSessionExpired: () => void;
}


export default function ShareModal({ activity, onClose, onSessionExpired }: ShareModalProps) {
  const [friends, setFriends] = useState<FriendUser[]>([]);
  const [alreadyShared, setAlreadyShared] = useState<number[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string[] | null>(null);

  useEffect(() => {
    Promise.all([getFriends(), getShares(activity.id)])
      .then(([data, shares]) => {
        setFriends(data.friends.map((f) => f.user));
        setAlreadyShared(shares.map((s) => s.id));
      })
      .catch((err: Error) => {
        if (err.message === "Session expired") onSessionExpired();
        else setError(err.message);
      })
      .finally(() => setIsLoading(false));
  }, [activity.id, onSessionExpired]);

  const toggle = (id: number) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const handleShare = async () => {
    setError(null);
    setIsSending(true);
    try {
      const result = await shareActivity(activity.id, selected);
      setSentTo(result.shared);
    } catch (err) {
      const message = (err as Error).message;
      if (message === "Session expired") onSessionExpired();
      else setError(message.replace(/^friend_ids: /, ""));
      setIsSending(false);
    }
  };

  return (
    <div className="modal d-block" tabIndex={-1} style={{ backgroundColor: "rgba(0, 0, 0, 0.5)" }}>
      <div className="modal-dialog modal-dialog-scrollable">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title">Share "{activity.title || activity.sport_label}"</h5>
            <button type="button" className="btn-close" aria-label="Close" onClick={onClose}></button>
          </div>

          <div className="modal-body">
            {error && <div className="alert alert-danger">{error}</div>}

            {sentTo !== null ? (
              <div className="alert alert-success mb-0">
                Shared with <strong>{sentTo.join(", ")}</strong>. The activity now appears in their activities.
              </div>
            ) : isLoading ? (
              <p>Loading...</p>
            ) : friends.length === 0 ? (
              <p className="text-muted mb-0">You have no friends yet. Add some in the Friends page first.</p>
            ) : (
              <>
                <p className="text-muted small">
                  Each friend gets their own copy of this activity (you can both edit your copy independently).
                </p>
                <ul className="list-group">
                  {friends.map((f) => {
                    const done = alreadyShared.includes(f.id);
                    return (
                      <li key={f.id} className="list-group-item">
                        <label className="d-flex align-items-center mb-0" style={{ cursor: done ? "default" : "pointer" }}>
                          <input
                            type="checkbox"
                            className="form-check-input me-3 mt-0"
                            aria-label={`Share with ${f.username}`}
                            disabled={done}
                            checked={done || selected.includes(f.id)}
                            onChange={() => toggle(f.id)}
                          />
                          <i className="bi bi-person-circle me-2"></i>
                          {f.username}
                          {done && <span className="badge bg-success ms-auto">Already shared</span>}
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>

          <div className="modal-footer">
            {sentTo !== null ? (
              <button type="button" className="btn btn-primary" onClick={onClose}>Close</button>
            ) : (
              <>
                <button type="button" className="btn btn-outline-secondary" onClick={onClose} disabled={isSending}>
                  Cancel
                </button>
                <button type="button" className="btn btn-primary" onClick={handleShare} disabled={selected.length === 0 || isSending}>
                  <i className="bi bi-share me-1"></i>
                  {isSending ? "Sharing..." : `Share${selected.length > 0 ? ` (${selected.length})` : ""}`}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
