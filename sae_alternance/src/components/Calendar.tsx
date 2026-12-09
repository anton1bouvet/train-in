import { useEffect, useState } from "react";
import DayPanel from "./DayPanel.tsx";
import { getActivities, getNotes, getPlannedActivities } from "../services/Api";
import type { Activity, Note } from "../services/Api";
import { dateKey, eventStyle, groupEventsByDay, groupNotesByDay } from "../utils/activity";
import { UI_LOCALE } from "../utils/time";

interface CalendarProps {
  onSessionExpired: () => void;
  onOpenReview: (id: number) => void;
}

const MAX_ITEMS = 3;

export default function Calendar({ onSessionExpired, onOpenReview }: Readonly<CalendarProps>) {
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [planned, setPlanned] = useState<Activity[]>([]);
  const [done, setDone] = useState<Activity[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0); // +1 = recharger les données
  const [selected, setSelected] = useState<string | null>(null);


  const offset = (month.getDay() + 6) % 7;
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const weeks = Math.ceil((offset + daysInMonth) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => new Date(month.getFullYear(), month.getMonth(), 1 - offset + i));
  const startKey = dateKey(days[0]);
  const endKey = dateKey(days.at(-1)!);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getPlannedActivities(), getActivities(), getNotes(startKey, endKey)])
      .then(([plannedList, doneList, noteList]) => {
        if (cancelled) return;
        setPlanned(plannedList);
        setDone(doneList);
        setNotes(noteList);
        setError(null);
      })
      .catch((err: Error) => {
        if (cancelled) return;
        if (err.message === "Session expired") onSessionExpired();
        else setError(err.message);
      });
    return () => { cancelled = true; };
  }, [startKey, endKey, version, onSessionExpired]);


  const eventsByDay = groupEventsByDay(planned, done);
  const notesByDay = groupNotesByDay(notes);

  const todayKey = dateKey(new Date());
  const changeMonth = (delta: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1));
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Date(2024, 0, 1 + i).toLocaleDateString(UI_LOCALE, { weekday: "short" })
  );

  return (
    <div>
      <div className="d-flex align-items-center justify-content-between mb-3">
        <div className="btn-group">
          <button type="button" className="btn btn-outline-secondary" aria-label="Previous month" onClick={() => changeMonth(-1)}>
            <i className="bi bi-chevron-left"></i>
          </button>
          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={() => { const n = new Date(); setMonth(new Date(n.getFullYear(), n.getMonth(), 1)); }}
          >
            Today
          </button>
          <button type="button" className="btn btn-outline-secondary" aria-label="Next month" onClick={() => changeMonth(1)}>
            <i className="bi bi-chevron-right"></i>
          </button>
        </div>
        <h5 className="mb-0 text-capitalize">
          {month.toLocaleDateString(UI_LOCALE, { month: "long", year: "numeric" })}
        </h5>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="d-flex flex-wrap gap-3 small mb-2">
        {(Object.keys(eventStyle) as (keyof typeof eventStyle)[]).map((k) => (
          <span key={k}><span className={`badge ${eventStyle[k].bg} me-1`}>&nbsp;</span>{eventStyle[k].label}</span>
        ))}
        <span><span className="badge postit me-1">&nbsp;</span>Post-it</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))" }}>
        {weekdays.map((w) => (
          <div key={w} className="text-center text-muted small text-uppercase py-1">{w}</div>
        ))}

        {days.map((day) => {
          const key = dateKey(day);
          const inMonth = day.getMonth() === month.getMonth();
          const events = eventsByDay[key] ?? [];
          const dayNotes = notesByDay[key] ?? [];
          const total = events.length + dayNotes.length;
          const shownEvents = events.slice(0, MAX_ITEMS);
          const shownNotes = dayNotes.slice(0, Math.max(0, MAX_ITEMS - shownEvents.length));
          const hidden = total - shownEvents.length - shownNotes.length;

          return (
            <div
              key={key}
              className={`border p-1 ${inMonth ? "" : "bg-body-tertiary text-muted"} ${key === todayKey ? "border-primary border-2" : ""}`}
              style={{ minHeight: 110, minWidth: 0 }}
            >
              <button
                type="button"
                className={`btn btn-sm p-0 border-0 small fw-semibold mb-1 ${inMonth ? "" : "text-muted"} ${key === todayKey ? "text-primary" : ""}`}
                aria-label={`Open ${key}`}
                onClick={() => setSelected(key)}
              >
                {day.getDate()}
              </button>

              {shownEvents.map(({ activity, kind }) => (
                <button
                  type="button"
                  key={activity.id}
                  className={`badge border-0 ${eventStyle[kind].bg} d-block text-start text-truncate mb-1`}
                  title={activity.title || activity.sport_label}
                  onClick={() => onOpenReview(activity.id)}
                >
                  {activity.title || activity.sport_label}
                </button>
              ))}

              {shownNotes.map((n) => (
                <div
                  key={n.id}
                  className="postit small text-truncate px-1 mb-1"
                  title={n.text}
                >
                  {n.text}
                </div>
              ))}

              {hidden > 0 && <div className="small text-muted">+ {hidden} more</div>}
            </div>
          );
        })}
      </div>

      {selected !== null && (
        <DayPanel
          dateKey={selected}
          events={eventsByDay[selected] ?? []}
          notes={notesByDay[selected] ?? []}
          onOpenReview={onOpenReview}
          onChanged={() => setVersion((v) => v + 1)}
          onClose={() => setSelected(null)}
          onSessionExpired={onSessionExpired}
        />
      )}
    </div>
  );
}
