import type { Period } from "../services/Api";
import { UI_LOCALE } from "./time";

export const periodLabels: Record<Period, string> = { week: "Week", month: "Month", year: "Year" };
export const previousLabels: Record<Period, string> = { week: "last week", month: "last month", year: "last year" };


export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${String(m).padStart(2, "0")}`;
}


export function formatDelta(current: number, previous: number): { text: string; className: string } | null {
  if (previous === 0) return null;
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) return { text: "=", className: "text-muted" };
  return { text: `${pct > 0 ? "+" : ""}${pct}%`, className: pct > 0 ? "text-success" : "text-secondary" };
}


export function chartLabel(period: Period, key: string): string {
  const [year, month, day] = key.split("-").map(Number);
  if (period === "year") return new Date(year, month - 1, 1).toLocaleDateString(UI_LOCALE, { month: "short" });
  if (period === "month") return String(day);
  return new Date(year, month - 1, day).toLocaleDateString(UI_LOCALE, { weekday: "short" });
}
