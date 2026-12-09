import { useEffect, useState } from "react";
import Stars from "./Stars.tsx";
import { createComment, deleteComment, getComments } from "../services/Api";
import type { ActivityComment } from "../services/Api";
import { UI_LOCALE } from "../utils/time";

interface CommentsSectionProps {
  activityIds: number[];
  targetId: number;
  isOwner: boolean;
  onSessionExpired: () => void;
}

export default function CommentsSection({ activityIds, targetId, isOwner, onSessionExpired }: Readonly<CommentsSectionProps>) {
  const [comments, setComments] = useState<ActivityComment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [text, setText] = useState("");
  const [kind, setKind] = useState<"comment" | "review">("comment");
  const [rating, setRating] = useState("4");

  const idsKey = activityIds.join(",");

  useEffect(() => {
    let cancelled = false;
    Promise.all(idsKey.split(",").map((id) => getComments(Number(id))))
      .then((lists) => {
        if (cancelled) return;
        setComments(lists.flat().sort((a, b) => a.created_at.localeCompare(b.created_at)));
        setError(null);
      })
      .catch((err: Error) => {
        if (cancelled) return;
        if (err.message === "Session expired") onSessionExpired();
        else setError(err.message);
      });
    return () => { cancelled = true; };
  }, [idsKey, version, onSessionExpired]);


  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
      setVersion((v) => v + 1);
    } catch (err) {
      const message = (err as Error).message;
      if (message === "Session expired") onSessionExpired();
      else setError(message);
    }
  };

  const handleSend = async () => {
    if (text.trim() === "") return;
    const isReview = !isOwner && kind === "review";
    await run(() =>
      createComment(targetId, { kind: isReview ? "review" : "comment", rating: isReview ? Number(rating) : null, text: text.trim() })
    );
    setText("");
  };

  return (
    <div className="card shadow-sm mt-4">
      <div className="card-body">
        <h6 className="text-muted text-uppercase small mb-3">
          <i className="bi bi-chat-left-text me-2"></i>Coach feedback
        </h6>

        {error && <div className="alert alert-danger">{error}</div>}
        {comments.length === 0 && <p className="text-muted">No comment yet.</p>}

        {comments.map((c) => {
          const mine = c.author_is_coach !== isOwner;
          return (
            <div
              key={c.id}
              className={`border-start border-4 ps-3 py-1 mb-3 ${c.author_is_coach ? "border-primary" : "border-secondary"}`}
            >
              <div className="d-flex justify-content-between align-items-center">
                <small>
                  <strong>{c.author}</strong>
                  {c.author_is_coach && <span className="badge bg-primary ms-2">Coach</span>}
                  {c.kind === "review" && <span className="badge badge-sand ms-2">Session review</span>}
                  <span className="text-muted ms-2">{new Date(c.created_at).toLocaleString(UI_LOCALE)}</span>
                </small>
                {mine && (
                  <button
                    type="button"
                    className="btn btn-sm btn-link text-danger p-0"
                    aria-label="Delete comment"
                    onClick={() => { void run(() => deleteComment(c.id)); }}
                  >
                    <i className="bi bi-trash"></i>
                  </button>
                )}
              </div>
              {c.rating !== null && <Stars value={c.rating} />}
              <div style={{ whiteSpace: "pre-wrap" }}>{c.text}</div>
            </div>
          );
        })}

        <div className="mt-3">
          <textarea
            className="form-control mb-2"
            rows={2}
            placeholder={isOwner ? "Reply or add a note..." : "Write a comment for your student..."}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="d-flex justify-content-between align-items-center gap-2">
            {!isOwner ? (
              <div className="d-flex gap-2">
                <select className="form-select form-select-sm" aria-label="Type" value={kind} onChange={(e) => setKind(e.target.value as "comment" | "review")}>
                  <option value="comment">Comment</option>
                  <option value="review">Session review</option>
                </select>
                {kind === "review" && (
                  <select className="form-select form-select-sm" aria-label="Rating" value={rating} onChange={(e) => setRating(e.target.value)}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>{n} / 5</option>
                    ))}
                  </select>
                )}
              </div>
            ) : (
              <span></span>
            )}
            <button type="button" className="btn btn-primary btn-sm" onClick={() => { void handleSend(); }} disabled={text.trim() === ""}>
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
