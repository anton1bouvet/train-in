import type { Activity, Note, NoteColor } from "../services/Api";


export const sportOptions = [
  { value: "running", label: "Running" },
  { value: "cycling", label: "Cycling" },
  { value: "swimming", label: "Swimming" },
  { value: "walking", label: "Walking" },
  { value: "strength", label: "Strength training" },
  { value: "other", label: "Other" },
];


export type PlannedState = "completed" | "upcoming" | "missed";

export function getPlannedState(planned: Activity): PlannedState {
  if (planned.completed_by !== null) return "completed";
  return new Date(planned.started_at) >= new Date() ? "upcoming" : "missed";
}


export const plannedStateStyle: Record<PlannedState, { label: string; icon: string; border: string; badge: string; bg: string }> = {
  completed: { label: "Completed", icon: "bi-check-circle-fill", border: "border-success", badge: "bg-success", bg: "bg-success-subtle" },
  upcoming: { label: "Upcoming", icon: "bi-clock", border: "border-primary", badge: "bg-primary", bg: "" },
  missed: { label: "Missed", icon: "bi-x-circle", border: "border-danger", badge: "bg-danger", bg: "" },
};

export function formatDateTime(iso: string, short = false): string {
  return new Date(iso).toLocaleString(
    undefined,
    short
      ? { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }
      : { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }
  );
}


export function toDateTimeLocal(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}


export function getVerdict(ratio: number): { label: string; badge: string; bar: string } {
  if (ratio < 0.9) return { label: "Below target", badge: "bg-warning text-dark", bar: "bg-warning" };
  if (ratio > 1.1) return { label: "Above target", badge: "bg-info text-dark", bar: "bg-info" };
  return { label: "On target", badge: "bg-success", bar: "bg-success" };
}


export function dateKey(d: Date): string {
  return toDateTimeLocal(d.toISOString()).slice(0, 10);
}


export const noteColors: Record<NoteColor, string> = {
  yellow: "#fff59d",
  pink: "#f8bbd0",
  blue: "#b3e5fc",
  green: "#c8e6c9",
};


export type EventKind = PlannedState | "done";

export interface CalendarEvent {
  activity: Activity;
  kind: EventKind;
}

export const eventStyle: Record<EventKind, { label: string; bg: string }> = {
  completed: { label: "Completed", bg: "bg-success" },
  upcoming: { label: "Upcoming", bg: "bg-primary" },
  missed: { label: "Missed", bg: "bg-danger" },
  done: { label: "Done (unplanned)", bg: "bg-secondary" },
};


export function groupEventsByDay(planned: Activity[], done: Activity[]): Record<string, CalendarEvent[]> {
  const byDay: Record<string, CalendarEvent[]> = {};
  const add = (activity: Activity, kind: EventKind) => {
    const key = toDateTimeLocal(activity.started_at).slice(0, 10);
    (byDay[key] ??= []).push({ activity, kind });
  };
  planned.forEach((p) => add(p, getPlannedState(p)));
  done.filter((d) => d.planned_activity === null).forEach((d) => add(d, "done"));
  Object.values(byDay).forEach((list) => list.sort((a, b) => a.activity.started_at.localeCompare(b.activity.started_at)));
  return byDay;
}

export function groupNotesByDay(notes: Note[]): Record<string, Note[]> {
  const byDay: Record<string, Note[]> = {};
  notes.forEach((n) => (byDay[n.date] ??= []).push(n));
  return byDay;
}
