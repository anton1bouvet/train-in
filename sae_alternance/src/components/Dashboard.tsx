import { useEffect, useState } from "react";
import Card from "./Card.tsx";
import CoachCard from "./CoachCard.tsx";
import EventsCard from "./EventsCard.tsx";
import PeriodSelector from "./PeriodSelector.tsx";
import WeekPreview from "./WeekPreview.tsx";
import { getLatestActivity, getMeals, getPerformance, getPlannedActivities } from "../services/Api";
import type { Activity, Meal, PerformanceData, Period } from "../services/Api";
import { formatDelta, formatDuration, previousLabels } from "../utils/stats";
import { dateKey } from "../utils/activity";
import { mealIcon, sortMeals, sumMeals } from "../utils/nutrition";
import { UI_LOCALE } from "../utils/time";

interface DashboardProps {
  onNavigate: (page: string) => void;
  onOpenReview: (id: number) => void;
  onOpenEvent: (id: number) => void;
  onSessionExpired: () => void;
}

export default function Dashboard({ onNavigate, onOpenReview, onOpenEvent, onSessionExpired }: Readonly<DashboardProps>) {
  const [activity, setActivity] = useState<Activity | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [planned, setPlanned] = useState<Activity[]>([]);
  const [plannedError, setPlannedError] = useState<string | null>(null);
  const [plannedLoading, setPlannedLoading] = useState(true);

  const [period, setPeriod] = useState<Period>("week");
  const [perf, setPerf] = useState<PerformanceData | null>(null);
  const [perfError, setPerfError] = useState<string | null>(null);
  const [perfLoading, setPerfLoading] = useState(true);

  useEffect(() => {
    getLatestActivity()
      .then(setActivity)
      .catch((err: Error) => {

        if (err.message === "Session expired") onSessionExpired();
        else setError(err.message);
      })
      .finally(() => setIsLoading(false));

    getPlannedActivities()
      .then(setPlanned)
      .catch((err: Error) => {
        if (err.message === "Session expired") onSessionExpired();
        else setPlannedError(err.message);
      })
      .finally(() => setPlannedLoading(false));
  }, [onSessionExpired]);


  const [meals, setMeals] = useState<Meal[]>([]);
  const [mealsError, setMealsError] = useState<string | null>(null);
  const [mealsLoading, setMealsLoading] = useState(true);

  useEffect(() => {
    const today = dateKey(new Date());
    getMeals(today, today)
      .then(setMeals)
      .catch((err: Error) => {
        if (err.message === "Session expired") onSessionExpired();
        else setMealsError(err.message);
      })
      .finally(() => setMealsLoading(false));
  }, [onSessionExpired]);


  useEffect(() => {
    let cancelled = false;
    getPerformance(period)
      .then((result) => {
        if (cancelled) return;
        setPerf(result);
        setPerfError(null);
      })
      .catch((err: Error) => {
        if (cancelled) return;
        if (err.message === "Session expired") onSessionExpired();
        else setPerfError(err.message);
      })
      .finally(() => {
        if (!cancelled) setPerfLoading(false);
      });
    return () => { cancelled = true; };
  }, [period, onSessionExpired]);

  const changePeriod = (p: Period) => {
    setPeriod(p);
    setPerfLoading(true);
  };


  const upcoming = planned.filter((p) => p.completed_by === null && new Date(p.started_at) >= new Date());
  const nextPlanned = upcoming[0];

  const renderPerf = (d: PerformanceData) => {
    const rows = [
      { label: "Sessions", value: String(d.totals.sessions), delta: formatDelta(d.totals.sessions, d.previous.sessions) },
      { label: "Time", value: formatDuration(d.totals.duration_minutes), delta: formatDelta(d.totals.duration_minutes, d.previous.duration_minutes) },
      { label: "Distance", value: `${d.totals.distance_km} km`, delta: formatDelta(d.totals.distance_km, d.previous.distance_km) },
    ];
    return (
      <ul className="list-unstyled mb-0">
        {rows.map((r) => (
          <li key={r.label} className="d-flex justify-content-between">
            <span>{r.label}</span>
            <span>
              <strong>{r.value}</strong>
              {r.delta && <small className={`ms-2 ${r.delta.className}`}>{r.delta.text}</small>}
            </span>
          </li>
        ))}
        <li className="text-muted small mt-2">Change vs {previousLabels[period]}</li>
      </ul>
    );
  };

  return (
    <div className="row g-3">
      <WeekPreview onNavigate={onNavigate} onOpenReview={onOpenReview} onSessionExpired={onSessionExpired} />

      <Card
        title="Latest activity"
        icon="bi-lightning-charge"
        onClick={() => onNavigate("Activities")}
        isLoading={isLoading}
        error={error}
      >
        {activity ? (
          <>
            <h5>{activity.title || activity.sport_label}</h5>
            <p className="text-muted small">
              {activity.sport_label} · {new Date(activity.started_at).toLocaleDateString(UI_LOCALE)}
            </p>
            <ul className="list-unstyled mb-0">
              <li>Duration: {activity.duration_minutes} min</li>
              {activity.distance_km !== null && <li>Distance: {activity.distance_km} km</li>}
              {activity.avg_heart_rate !== null && <li>Avg heart rate: {activity.avg_heart_rate} bpm</li>}
            </ul>
          </>
        ) : (
          <p className="text-muted mb-0">No activity yet.</p>
        )}
      </Card>

      <Card
        title="Planned activity"
        icon="bi-clipboard-check"
        onClick={() => onNavigate("Training and planning")}
        isLoading={plannedLoading}
        error={plannedError}
      >
        {nextPlanned ? (
          <>
            <h5>{nextPlanned.title || nextPlanned.sport_label}</h5>
            <p className="text-muted small">
              {nextPlanned.sport_label} ·{" "}
              {new Date(nextPlanned.started_at).toLocaleString(UI_LOCALE, {
                weekday: "short",
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
            <ul className="list-unstyled mb-0">
              <li>Duration: {nextPlanned.duration_minutes} min</li>
              {nextPlanned.distance_km !== null && <li>Distance: {nextPlanned.distance_km} km</li>}
              {upcoming.length > 1 && <li className="text-muted mt-2">+ {upcoming.length - 1} more planned</li>}
            </ul>
          </>
        ) : (
          <p className="text-muted mb-0">Nothing planned.</p>
        )}
      </Card>

      <Card
        title="Performance"
        icon="bi-bar-chart-line"
        onClick={() => onNavigate("Performance Stats")}
        isLoading={perfLoading && !perf}
        error={perfError}
      >
        <div className="mb-3">
          <PeriodSelector value={period} onChange={changePeriod} />
        </div>
        {perf && (perf.totals.sessions > 0 ? renderPerf(perf) : <p className="text-muted mb-0">No activity in this period.</p>)}
      </Card>

      <Card
        title="Today's meals"
        icon="bi-cup-hot"
        onClick={() => onNavigate("Nutrition")}
        isLoading={mealsLoading}
        error={mealsError}
      >
        {meals.length > 0 ? (
          <>
            <ul className="list-unstyled mb-2">
              {sortMeals(meals).map((m) => (
                <li key={m.id} className="d-flex justify-content-between">
                  <span className={m.eaten ? "text-decoration-line-through text-muted" : ""}>
                    <i className={`bi ${mealIcon(m.meal_type)} me-2 text-muted`}></i>
                    {m.name}
                  </span>
                  {m.calories !== null && <small className="text-muted text-nowrap ms-2">{m.calories} kcal</small>}
                </li>
              ))}
            </ul>
            <div className="text-muted small">
              {meals.filter((m) => m.eaten).length} / {meals.length} eaten · {sumMeals(meals).calories} kcal planned
            </div>
          </>
        ) : (
          <p className="text-muted mb-0">No meal planned today.</p>
        )}
      </Card>

      <CoachCard onOpenReview={onOpenReview} onSessionExpired={onSessionExpired} />

      <EventsCard onNavigate={onNavigate} onOpenEvent={onOpenEvent} onSessionExpired={onSessionExpired} />
    </div>
  );
}
