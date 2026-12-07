import { useEffect, useState } from "react";
import Card from "./Card.tsx";
import { getActivities, getNotes, getPlannedActivities } from "../services/Api";
import type { Activity, Note } from "../services/Api";
import { dateKey, eventStyle, groupEventsByDay, groupNotesByDay, noteColors } from "../utils/activity";
import { mondayOf } from "../utils/nutrition";
import { UI_LOCALE } from "../utils/time";

interface WeekPreviewProps {
  onNavigate: (page: string) => void;
  onOpenReview: (id: number) => void;
  onSessionExpired: () => void;
}

const MAX_ITEMS = 3;


export default function WeekPreview({ onNavigate, onOpenReview, onSessionExpired }: WeekPreviewProps) {
  const [planned, setPlanned] = useState<Activity[]>([]);
  const [done, setDone] = useState<Activity[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const monday = mondayOf(new Date());
  const days = Array.from({ length: 7 }, (_, i) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i));
  const startKey = dateKey(days[0]);
  const endKey = dateKey(days[6]);
  const todayKey = dateKey(new Date());

  useEffect(() => {
    Promise.all([getPlannedActivities(), getActivities(), getNotes(startKey, endKey)])
      .then(([plannedList, doneList, noteList]) => {
        setPlanned(plannedList);
        setDone(doneList);
        setNotes(noteList);
      })
      .catch((err: Error) => {
        if (err.message === "Session expired") onSessionExpired();
        else setError(err.message);
      })
      .finally(() => setIsLoading(false));
  }, [startKey, endKey, onSessionExpired]);

  const eventsByDay = groupEventsByDay(planned, done);
  const notesByDay = groupNotesByDay(notes);

  const range = `${days[0].toLocaleDateString(UI_LOCALE, { day: "numeric", month: "short" })} - ${days[6].toLocaleDateString(UI_LOCALE, { day: "numeric", month: "short" })}`;

  return (
    <Card title={`This week · ${range}`} icon="bi-calendar-week" onClick={() => onNavigate("Calendar")} isLoading={isLoading} error={error} size="wide">

      <div style={{ overflowX: "auto" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(110px, 1fr))", gap: 8 }}>
          {days.map((day) => {
            const key = dateKey(day);
            const isToday = key === todayKey;
            const events = eventsByDay[key] ?? [];
            const dayNotes = notesByDay[key] ?? [];
            const shownEvents = events.slice(0, MAX_ITEMS);
            const shownNotes = dayNotes.slice(0, Math.max(0, MAX_ITEMS - shownEvents.length));
            const hidden = events.length + dayNotes.length - shownEvents.length - shownNotes.length;

            return (
              <div key={key} className={`border rounded p-2 ${isToday ? "border-primary border-2" : ""}`} style={{ minWidth: 0, minHeight: 110 }}>
                <div className={`small mb-2 text-capitalize ${isToday ? "text-primary fw-bold" : "text-muted"}`}>
                  {day.toLocaleDateString(UI_LOCALE, { weekday: "short" })} {day.getDate()}
                </div>

                {shownEvents.map(({ activity, kind }) => (
                  // Clickable inside a clickable Card: keyboard support + stopPropagation
                  // so it does not trigger the Card's own navigation
                  <div
                    key={activity.id}
                    role="button"
                    tabIndex={0}
                    className={`badge ${eventStyle[kind].bg} d-block text-start text-truncate mb-1`}
                    title={activity.title || activity.sport_label}
                    onClick={(e) => { e.stopPropagation(); onOpenReview(activity.id); }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        e.stopPropagation();
                        onOpenReview(activity.id);
                      }
                    }}
                  >
                    {activity.title || activity.sport_label}
                  </div>
                ))}

                {shownNotes.map((n) => (
                  <div
                    key={n.id}
                    className="small text-truncate rounded px-1 mb-1"
                    style={{ backgroundColor: noteColors[n.color], color: "#333" }}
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
      </div>
    </Card>
  );
}
