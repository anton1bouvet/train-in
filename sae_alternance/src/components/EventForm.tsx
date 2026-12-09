import { useState } from "react";
import type { SyntheticEvent } from "react";
import InvitePicker from "./InvitePicker.tsx";
import type { InviteSelection } from "./InvitePicker.tsx";
import { createEvent, updateEvent } from "../services/Api";
import type { EventData, EventInput } from "../services/Api";
import { sportOptions, toDateTimeLocal } from "../utils/activity";

interface EventFormProps {
  event?: EventData;
  onSaved: (event: EventData) => void;
  onCancel: () => void;
  onSessionExpired: () => void;
}

const asText = (value: number | null | undefined): string => (value === null || value === undefined ? "" : String(value));

export default function EventForm({ event, onSaved, onCancel, onSessionExpired }: Readonly<EventFormProps>) {
  const [title, setTitle] = useState(event?.title ?? "");
  const [sport, setSport] = useState(event?.sport_type ?? "running");

  const [startedAt, setStartedAt] = useState(() =>
    toDateTimeLocal(event?.started_at ?? new Date(Date.now() + 86400000).toISOString())
  );
  const [duration, setDuration] = useState(asText(event?.duration_minutes ?? 60));
  const [distance, setDistance] = useState(asText(event?.distance_km));
  const [location, setLocation] = useState(event?.location ?? "");
  const [notes, setNotes] = useState(event?.notes ?? "");
  const [invites, setInvites] = useState<InviteSelection>({ teamIds: [], friendIds: [] });
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setIsSaving(true);

    const input: EventInput = {
      title: title.trim(),
      sport_type: sport,
      started_at: new Date(startedAt).toISOString(),
      duration_minutes: Number(duration),
      distance_km: distance.trim() === "" ? null : Number(distance),
      location: location.trim(),
      notes,
    };

    try {
      const saved = event
        ? await updateEvent(event.id, input)
        : await createEvent({ ...input, team_ids: invites.teamIds, friend_ids: invites.friendIds });
      onSaved(saved);
    } catch (err) {
      const message = (err as Error).message;
      if (message === "Session expired") onSessionExpired();
      else setError(message);
      setIsSaving(false);
    }
  };

  let submitLabel = "Create event";
  if (event !== undefined) submitLabel = "Save";

  return (
    <div className="modal d-block" tabIndex={-1} style={{ backgroundColor: "rgba(0, 0, 0, 0.5)" }}>
      <div className="modal-dialog modal-dialog-scrollable">
        <form className="modal-content" onSubmit={handleSubmit}>
          <div className="modal-header">
            <h5 className="modal-title">{event ? "Edit event" : "Organize an event"}</h5>
            <button type="button" className="btn-close" aria-label="Close" onClick={onCancel}></button>
          </div>

          <div className="modal-body">
            {error && <div className="alert alert-danger">{error}</div>}

            <div className="mb-3">
              <label htmlFor="event-title" className="form-label">Title</label>
              <input id="event-title" className="form-control" required maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>

            <div className="row g-3 mb-3">
              <div className="col-6">
                <label htmlFor="event-sport" className="form-label">Sport</label>
                <select id="event-sport" className="form-select" value={sport} onChange={(e) => setSport(e.target.value)}>
                  {sportOptions.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </div>
              <div className="col-6">
                <label htmlFor="event-started-at" className="form-label">Date and time</label>
                <input id="event-started-at" type="datetime-local" required className="form-control" value={startedAt} onChange={(e) => setStartedAt(e.target.value)} />
              </div>
              <div className="col-6">
                <label htmlFor="event-duration" className="form-label">Duration (min)</label>
                <input id="event-duration" type="number" min={1} required className="form-control" value={duration} onChange={(e) => setDuration(e.target.value)} />
              </div>
              <div className="col-6">
                <label htmlFor="event-distance" className="form-label">Distance (km)</label>
                <input id="event-distance" type="number" min={0} step="0.1" className="form-control" value={distance} onChange={(e) => setDistance(e.target.value)} />
              </div>
            </div>

            <div className="mb-3">
              <label htmlFor="event-location" className="form-label">Location</label>
              <input id="event-location" className="form-control" maxLength={120} value={location} onChange={(e) => setLocation(e.target.value)} />
            </div>

            <div className="mb-3">
              <label htmlFor="event-notes" className="form-label">Notes</label>
              <textarea id="event-notes" className="form-control" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>

            {!event && (
              <div className="mb-0">
                <div className="form-label">Invite</div>
                <InvitePicker value={invites} onChange={setInvites} />
              </div>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-outline-secondary" onClick={onCancel} disabled={isSaving}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={isSaving}>
              {isSaving ? "Saving..." : submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
