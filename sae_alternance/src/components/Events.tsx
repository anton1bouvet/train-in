import { useEffect, useState } from "react";
import EventDetail from "./EventDetail.tsx";
import EventForm from "./EventForm.tsx";
import { getEvents, respondToEvent } from "../services/Api";
import type { EventData } from "../services/Api";
import { formatDateTime } from "../utils/activity";
import { participantStyle } from "../utils/events";

interface EventsProps {
  onSessionExpired: () => void;
  onOpenReview: (activityId: number) => void;
  initialEventId?: number | null;
}

export default function Events({ onSessionExpired, onOpenReview, initialEventId = null }: Readonly<EventsProps>) {
  const [events, setEvents] = useState<EventData[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(initialEventId);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [version, setVersion] = useState(0);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    getEvents()
      .then((list) => {
        setEvents(list);
        setError(null);
      })
      .catch((err: Error) => {
        if (err.message === "Session expired") onSessionExpired();
        else setError(err.message);
      })
      .finally(() => setIsLoading(false));
  }, [version, onSessionExpired]);

  const answer = async (event: EventData, status: "accepted" | "declined") => {
    try {
      await respondToEvent(event.id, status);
      setVersion((v) => v + 1);
    } catch (err) {
      const message = (err as Error).message;
      if (message === "Session expired") onSessionExpired();
      else setError(message);
    }
  };

  if (selectedId !== null) {
    return (
      <EventDetail
        id={selectedId}
        onBack={() => { setSelectedId(null); setVersion((v) => v + 1); }}
        onSessionExpired={onSessionExpired}
        onOpenReview={onOpenReview}
      />
    );
  }

  const invitations = events.filter((e) => e.my_status === "invited" && !e.started);
  const upcoming = events.filter((e) => !e.started && (e.is_organizer || e.my_status === "accepted"));
  const past = events.filter((e) => e.started && (e.is_organizer || e.my_status === "accepted")).reverse();
  const declined = events.filter((e) => e.my_status === "declined" && !e.started);

  const renderRow = (e: EventData, actions = false) => {
    const going = e.participants.filter((p) => p.status === "accepted").length;
    return (
      <div key={e.id} className="list-group-item list-group-item-action d-flex justify-content-between align-items-start">
        {/* Vrai bouton (accessibilité) ; les actions Accept/Decline restent des
            boutons frères pour ne pas imbriquer des <button> */}
        <button
          type="button"
          className="btn p-0 border-0 text-start flex-grow-1"
          onClick={() => setSelectedId(e.id)}
        >
          <h6 className="mb-1">
            {e.title}
            <span className={`badge ms-2 ${e.is_organizer ? "bg-primary" : participantStyle[e.my_status ?? "invited"].badge}`}>
              {e.is_organizer ? "Organizer" : participantStyle[e.my_status ?? "invited"].label}
            </span>
          </h6>
          <p className="text-muted small mb-0">
            {formatDateTime(e.started_at)}
            {e.location && ` · ${e.location}`}
          </p>
          <p className="small mb-0">
            {e.is_organizer ? "You organize" : `By ${e.organizer.username}`} · {going} of {e.participants.length} invited going
          </p>
        </button>
        {actions && (
          <span className="text-nowrap ms-2">
            <button type="button" className="btn btn-sm btn-success me-1" onClick={(ev) => { ev.stopPropagation(); void answer(e, "accepted"); }}>
              Accept
            </button>
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={(ev) => { ev.stopPropagation(); void answer(e, "declined"); }}>
              Decline
            </button>
          </span>
        )}
      </div>
    );
  };

  const renderSection = (title: string, list: EventData[], actions = false, accent = "") =>
    list.length > 0 && (
      <section className="mb-4">
        <h6 className={`text-uppercase small ${accent || "text-muted"}`}>{title} ({list.length})</h6>
        <div className="list-group">{list.map((e) => renderRow(e, actions))}</div>
      </section>
    );

  return (
    <div style={{ maxWidth: 820 }}>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <p className="text-muted mb-0">Sessions organized with your friends, with a shared discussion and review.</p>
        <button type="button" className="btn btn-primary text-nowrap ms-3" onClick={() => setShowForm(true)}>
          <i className="bi bi-plus-lg me-1"></i>New event
        </button>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {isLoading && <p>Loading...</p>}
      {!isLoading && events.length === 0 && <p className="text-muted">No event yet. Organize one and invite your friends or a team.</p>}

      {renderSection("Invitations", invitations, true, "text-primary")}
      {renderSection("Upcoming", upcoming)}
      {renderSection("Past", past)}
      {renderSection("Declined", declined)}

      {showForm && (
        <EventForm
          onSaved={(created) => { setShowForm(false); setSelectedId(created.id); }}
          onCancel={() => setShowForm(false)}
          onSessionExpired={onSessionExpired}
        />
      )}
    </div>
  );
}
