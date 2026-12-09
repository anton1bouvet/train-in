import { useEffect, useState } from "react";
import EventChannel from "./EventChannel.tsx";
import EventForm from "./EventForm.tsx";
import InvitePicker from "./InvitePicker.tsx";
import type { InviteSelection } from "./InvitePicker.tsx";
import { cancelEvent, getEvent, inviteToEvent, respondToEvent, saveEventReview } from "../services/Api";
import type { EventData } from "../services/Api";
import { formatDateTime } from "../utils/activity";
import { participantStyle } from "../utils/events";

interface EventDetailProps {
  id: number;
  onBack: () => void;
  onSessionExpired: () => void;
  onOpenReview: (activityId: number) => void;
}

interface SharedReviewCardProps {
  event: EventData;
  reviewDraft: string | null;
  onDraftChange: (value: string) => void;
  onSave: () => void;
}

// Bloc « avis partagé » : l'organisateur le rédige, les participants le lisent
function SharedReviewCard({ event, reviewDraft, onDraftChange, onSave }: Readonly<SharedReviewCardProps>) {
  const reviewValue = reviewDraft ?? event.review;

  let body;
  if (event.is_organizer) {
    body = (
      <>
        <textarea
          className="form-control mb-2"
          rows={4}
          maxLength={5000}
          placeholder={event.started ? "Write a summary of the session for everyone..." : "Available once the event has started."}
          disabled={!event.started}
          value={reviewValue}
          onChange={(e) => onDraftChange(e.target.value)}
        />
        <button type="button" className="btn btn-primary btn-sm" disabled={reviewDraft === null || !event.started} onClick={onSave}>
          Share the review
        </button>
      </>
    );
  } else if (event.review) {
    body = <p className="mb-0" style={{ whiteSpace: "pre-wrap" }}>{event.review}</p>;
  } else {
    body = <p className="text-muted mb-0">The organizer has not shared a review yet.</p>;
  }

  return (
    <div className="card shadow-sm mb-4">
      <div className="card-body">
        <h6 className="text-muted text-uppercase small mb-3">
          <i className="bi bi-journal-text me-2"></i>Shared review
        </h6>
        {body}
      </div>
    </div>
  );
}

interface AnswerCardProps {
  event: EventData;
  onRespond: (status: "accepted" | "declined") => void;
  onOpenReview: (activityId: number) => void;
}

// Carte « votre réponse » du participant (accepter / refuser l'invitation)
function AnswerCard({ event, onRespond, onOpenReview }: Readonly<AnswerCardProps>) {
  return (
    <div className="card shadow-sm mb-4 border-primary">
      <div className="card-body">
        <h6 className="text-muted text-uppercase small mb-3">Your answer</h6>
        <div className="d-flex gap-2 mb-2">
          <button
            type="button"
            className={`btn flex-fill ${event.my_status === "accepted" ? "btn-success" : "btn-outline-success"}`}
            onClick={() => onRespond("accepted")}
          >
            <i className="bi bi-check-lg me-1"></i>
            {event.my_status === "accepted" ? "Going" : "Accept"}
          </button>
          <button
            type="button"
            className={`btn flex-fill ${event.my_status === "declined" ? "btn-danger" : "btn-outline-danger"}`}
            onClick={() => onRespond("declined")}
          >
            <i className="bi bi-x-lg me-1"></i>
            {event.my_status === "declined" ? "Declined" : "Decline"}
          </button>
        </div>
        {event.my_status === "accepted" && <p className="small text-muted mb-2">The session was added to your planning.</p>}
        {event.activity !== null && (
          <button type="button" className="btn btn-link btn-sm px-0" onClick={() => onOpenReview(event.activity!)}>
            Open my session
          </button>
        )}
      </div>
    </div>
  );
}

export default function EventDetail({ id, onBack, onSessionExpired, onOpenReview }: Readonly<EventDetailProps>) {
  const [event, setEvent] = useState<EventData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [version, setVersion] = useState(0); // +1 = recharger les données
  const [editing, setEditing] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [invites, setInvites] = useState<InviteSelection>({ teamIds: [], friendIds: [] });
  const [reviewDraft, setReviewDraft] = useState<string | null>(null);

  useEffect(() => {
    getEvent(id)
      .then((data) => {
        setEvent(data);
        setError(null);
      })
      .catch((err: Error) => {
        if (err.message === "Session expired") onSessionExpired();
        else setError(err.message);
      });
  }, [id, version, onSessionExpired]);


  const run = async (action: () => Promise<EventData>, success?: string) => {
    setError(null);
    setNotice(null);
    try {
      setEvent(await action());
      if (success) setNotice(success);
      return true;
    } catch (err) {
      const message = (err as Error).message;
      if (message === "Session expired") onSessionExpired();
      else setError(message.replace(/^(text|status|friend_ids|team_ids): /, ""));
      return false;
    }
  };

  const handleCancel = async () => {
    if (!event || !window.confirm(`Cancel "${event.title}"? Everyone invited will be notified.`)) return;
    try {
      await cancelEvent(event.id);
      onBack();
    } catch (err) {
      const message = (err as Error).message;
      if (message === "Session expired") onSessionExpired();
      else setError(message);
    }
  };

  const handleSaveReview = async () => {
    if (!event || reviewDraft === null) return;
    if (await run(() => saveEventReview(event.id, reviewDraft), "Review shared with the participants.")) setReviewDraft(null);
  };

  const handleInvite = async () => {
    if (!event) return;
    const ok = await run(() => inviteToEvent(event.id, { team_ids: invites.teamIds, friend_ids: invites.friendIds }), "Invitations sent.");
    if (ok) {
      setInviting(false);
      setInvites({ teamIds: [], friendIds: [] });
    }
  };

  const handleRespond = (status: "accepted" | "declined") => {
    if (!event) return;
    void run(() => respondToEvent(event.id, status));
  };

  if (!event) {
    return (
      <div style={{ maxWidth: 960 }}>
        <button type="button" className="btn btn-link px-0 mb-2" onClick={onBack}>
          <i className="bi bi-arrow-left me-1"></i>Back
        </button>
        {error ? <div className="alert alert-danger">{error}</div> : <p>Loading...</p>}
      </div>
    );
  }

  const counts = {
    going: event.participants.filter((p) => p.status === "accepted").length,
    total: event.participants.length,
  };

  return (
    <div style={{ maxWidth: 960 }}>
      <button type="button" className="btn btn-link px-0 mb-2" onClick={onBack}>
        <i className="bi bi-arrow-left me-1"></i>All events
      </button>

      <div className="d-flex flex-wrap justify-content-between align-items-start mb-3 gap-2">
        <div>
          <h4 className="mb-1">
            {event.title}
            <span className={`badge ms-2 ${event.is_organizer ? "bg-primary" : participantStyle[event.my_status ?? "invited"].badge}`}>
              {event.is_organizer ? "Organizer" : participantStyle[event.my_status ?? "invited"].label}
            </span>
            {event.started && <span className="badge bg-dark ms-2">Past</span>}
          </h4>
          <div className="text-muted">
            Organized by <strong>{event.organizer.username}</strong> · {counts.going} of {counts.total} invited going
          </div>
        </div>
        {event.is_organizer && (
          <div className="text-nowrap">
            <button type="button" className="btn btn-outline-secondary btn-sm me-2" onClick={() => setEditing(true)}>
              <i className="bi bi-pencil me-1"></i>Edit
            </button>
            <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => { void handleCancel(); }}>
              <i className="bi bi-x-circle me-1"></i>Cancel event
            </button>
          </div>
        )}
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="row g-3">
        <div className="col-12 col-lg-7">
          <div className="card shadow-sm mb-4">
            <div className="card-body">
              <h6 className="text-muted text-uppercase small mb-3">Details</h6>
              <p className="mb-1"><i className="bi bi-calendar-event me-2"></i>{formatDateTime(event.started_at)}</p>
              <p className="mb-1"><i className="bi bi-activity me-2"></i>{event.sport_label} · {event.duration_minutes} min{event.distance_km !== null && ` · ${event.distance_km} km`}</p>
              {event.location && <p className="mb-1"><i className="bi bi-geo-alt me-2"></i>{event.location}</p>}
              {event.notes && <p className="mt-3 mb-0" style={{ whiteSpace: "pre-wrap" }}>{event.notes}</p>}
            </div>
          </div>

          {event.can_chat ? (
            <>
              <SharedReviewCard
                event={event}
                reviewDraft={reviewDraft}
                onDraftChange={setReviewDraft}
                onSave={handleSaveReview}
              />
              <EventChannel eventId={event.id} onSessionExpired={onSessionExpired} />
            </>
          ) : (
            <div className="alert alert-secondary">
              Accept the invitation to join the discussion and see the shared review.
            </div>
          )}
        </div>

        <div className="col-12 col-lg-5">
          {!event.is_organizer && (
            <AnswerCard event={event} onRespond={handleRespond} onOpenReview={onOpenReview} />
          )}

          {event.is_organizer && event.activity !== null && (
            <div className="mb-4">
              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => onOpenReview(event.activity!)}>
                <i className="bi bi-clipboard-check me-1"></i>Open my session
              </button>
            </div>
          )}

          <div className="card shadow-sm mb-4">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h6 className="text-muted text-uppercase small mb-0">Participants ({event.participants.length})</h6>
                {event.is_organizer && (
                  <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setInviting((v) => !v)}>
                    <i className="bi bi-person-plus me-1"></i>Invite more
                  </button>
                )}
              </div>

              {inviting && (
                <div className="mb-3">
                  <InvitePicker
                    value={invites}
                    onChange={setInvites}
                    lockedFriendIds={event.participants.map((p) => p.user.id)}
                  />
                  <button
                    type="button"
                    className="btn btn-primary btn-sm mt-2"
                    disabled={invites.teamIds.length === 0 && invites.friendIds.length === 0}
                    onClick={() => { void handleInvite(); }}
                  >
                    Send invitations
                  </button>
                </div>
              )}

              <ul className="list-group list-group-flush">
                <li className="list-group-item d-flex justify-content-between px-0">
                  <span><i className="bi bi-person-circle me-2"></i>{event.organizer.username}</span>
                  <span className="badge bg-primary">Organizer</span>
                </li>
                {event.participants.map((p) => (
                  <li key={p.user.id} className="list-group-item d-flex justify-content-between px-0">
                    <span><i className="bi bi-person-circle me-2"></i>{p.user.username}</span>
                    <span className={`badge ${participantStyle[p.status].badge}`}>{participantStyle[p.status].label}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>

      {editing && (
        <EventForm
          event={event}
          onSaved={(saved) => { setEditing(false); setEvent(saved); setVersion((v) => v + 1); }}
          onCancel={() => setEditing(false)}
          onSessionExpired={onSessionExpired}
        />
      )}
    </div>
  );
}
