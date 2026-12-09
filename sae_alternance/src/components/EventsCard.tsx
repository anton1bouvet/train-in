import { useEffect, useState } from "react";
import Card from "./Card.tsx";
import { getEvents, respondToEvent } from "../services/Api";
import type { EventData } from "../services/Api";
import { formatDateTime } from "../utils/activity";

interface EventsCardProps {
  onNavigate: (page: string) => void;
  onOpenEvent: (id: number) => void;
  onSessionExpired: () => void;
}


export default function EventsCard({ onNavigate, onOpenEvent, onSessionExpired }: Readonly<EventsCardProps>) {
  const [events, setEvents] = useState<EventData[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [version, setVersion] = useState(0); // +1 = recharger les données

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

  const invitations = events.filter((e) => e.my_status === "invited" && !e.started);
  const upcoming = events.filter((e) => !e.started && (e.is_organizer || e.my_status === "accepted")).slice(0, 3);

  return (
    <Card title="Social events" icon="bi-calendar-event" onClick={() => onNavigate("Events")} isLoading={isLoading} error={error}>
      {invitations.length === 0 && upcoming.length === 0 && (
        <p className="text-muted mb-0">No event planned. Organize a session with your friends!</p>
      )}

      {invitations.map((e) => (
        <div key={e.id} className="border border-primary rounded p-2 mb-2">
          {/* Vrai bouton (accessibilité) ; Accept/Decline restent des boutons frères */}
          <button
            type="button"
            className="btn p-0 border-0 text-start w-100 d-block"
            onClick={(ev) => { ev.stopPropagation(); onOpenEvent(e.id); }}
          >
            <span className="small text-primary fw-semibold d-block">Invitation from {e.organizer.username}</span>
            <span className="d-block text-truncate">{e.title}</span>
            <span className="small text-muted d-block mb-1">{formatDateTime(e.started_at, true)}</span>
          </button>
          <button type="button" className="btn btn-sm btn-success me-1" onClick={(ev) => { ev.stopPropagation(); void answer(e, "accepted"); }}>
            Accept
          </button>
          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={(ev) => { ev.stopPropagation(); void answer(e, "declined"); }}>
            Decline
          </button>
        </div>
      ))}

      {upcoming.length > 0 && (
        <ul className="list-unstyled mb-0">
          {upcoming.map((e) => (
            <li key={e.id} className="mb-2">
              <button
                type="button"
                className="btn p-0 border-0 text-start w-100"
                onClick={(ev) => { ev.stopPropagation(); onOpenEvent(e.id); }}
              >
                <span className="d-flex justify-content-between">
                  <span className="text-truncate">{e.title}</span>
                  <span className={`badge ms-2 ${e.is_organizer ? "bg-primary" : "bg-success"}`}>{e.is_organizer ? "Organizer" : "Going"}</span>
                </span>
                <small className="text-muted">
                  {formatDateTime(e.started_at, true)} · {e.participants.filter((p) => p.status === "accepted").length} going
                </small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
