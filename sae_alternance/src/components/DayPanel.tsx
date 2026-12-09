import { useState } from "react";
import { createNote, deleteNote, updateNote } from "../services/Api";
import type { Note } from "../services/Api";
import { eventStyle, formatDateTime } from "../utils/activity";
import type { CalendarEvent } from "../utils/activity";
import { UI_LOCALE } from "../utils/time";

interface DayPanelProps {
  dateKey: string;
  events: CalendarEvent[];
  notes: Note[];
  onOpenReview: (id: number) => void;
  onChanged: () => void;
  onClose: () => void;
  onSessionExpired: () => void;
}

export default function DayPanel({ dateKey, events, notes, onOpenReview, onChanged, onClose, onSessionExpired }: Readonly<DayPanelProps>) {
  const [newText, setNewText] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editText, setEditText] = useState("");
  const [error, setError] = useState<string | null>(null);


  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
      onChanged();
    } catch (err) {
      const message = (err as Error).message;
      if (message === "Session expired") onSessionExpired();
      else setError(message);
    }
  };

  const handleAdd = async () => {
    if (newText.trim() === "") return;
    // Color is fixed by the design: the API field stays for compatibility.
    await run(() => createNote({ date: dateKey, text: newText.trim(), color: "yellow" }));
    setNewText("");
  };

  const handleSaveEdit = async (id: number) => {
    await run(() => updateNote(id, { text: editText.trim() }));
    setEditingId(null);
  };

  const title = new Date(`${dateKey}T00:00:00`).toLocaleDateString(UI_LOCALE, {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });

  return (
    <div className="modal d-block" tabIndex={-1} style={{ backgroundColor: "rgba(0, 0, 0, 0.5)" }}>
      <div className="modal-dialog modal-dialog-scrollable">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title text-capitalize">{title}</h5>
            <button type="button" className="btn-close" aria-label="Close" onClick={onClose}></button>
          </div>

          <div className="modal-body">
            {error && <div className="alert alert-danger">{error}</div>}

            <h6 className="text-muted text-uppercase small">Activities</h6>
            {events.length === 0 ? (
              <p className="text-muted">Nothing on this day.</p>
            ) : (
              <div className="list-group mb-4">
                {events.map(({ activity, kind }) => (
                  <button
                    key={activity.id}
                    type="button"
                    className="list-group-item list-group-item-action d-flex justify-content-between align-items-center"
                    onClick={() => onOpenReview(activity.id)}
                  >
                    <span>
                      {activity.title || activity.sport_label}
                      <small className="text-muted d-block">
                        {formatDateTime(activity.started_at, true)} · {activity.duration_minutes} min
                      </small>
                    </span>
                    <span className={`badge ${eventStyle[kind].bg}`}>{eventStyle[kind].label}</span>
                  </button>
                ))}
              </div>
            )}

            <h6 className="text-muted text-uppercase small">Post-it</h6>
            {notes.map((n) => (
              <div key={n.id} className="postit p-2 mb-2 shadow-sm">
                {editingId === n.id ? (
                  <>
                    <textarea
                      className="form-control mb-2"
                      rows={2}
                      maxLength={500}
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                    />
                    <div className="d-flex justify-content-end align-items-center">
                      <button type="button" className="btn btn-sm btn-light me-1" onClick={() => setEditingId(null)}>Cancel</button>
                      <button type="button" className="btn btn-sm btn-dark" onClick={() => { void handleSaveEdit(n.id); }}>Save</button>
                    </div>
                  </>
                ) : (
                  <div className="d-flex justify-content-between align-items-start">
                    <span style={{ whiteSpace: "pre-wrap" }}>{n.text}</span>
                    <span className="text-nowrap ms-2">
                      <button
                        type="button"
                        className="btn btn-sm btn-link text-dark p-0 me-2"
                        aria-label="Edit note"
                        onClick={() => { setEditingId(n.id); setEditText(n.text); }}
                      >
                        <i className="bi bi-pencil"></i>
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-link text-dark p-0"
                        aria-label="Delete note"
                        onClick={() => { void run(() => deleteNote(n.id)); }}
                      >
                        <i className="bi bi-trash"></i>
                      </button>
                    </span>
                  </div>
                )}
              </div>
            ))}

            <div className="postit p-2 mt-3">
              <textarea
                className="form-control mb-2"
                rows={2}
                maxLength={500}
                placeholder="New post-it..."
                value={newText}
                onChange={(e) => setNewText(e.target.value)}
              />
              <div className="d-flex justify-content-end align-items-center">
                <button type="button" className="btn btn-sm btn-dark" onClick={() => { void handleAdd(); }} disabled={newText.trim() === ""}>
                  <i className="bi bi-plus-lg me-1"></i>Add
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
