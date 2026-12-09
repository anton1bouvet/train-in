import { useEffect, useState } from "react";
import MealForm from "./MealForm.tsx";
import { deleteMeal, getMeals, updateMeal } from "../services/Api";
import type { Meal } from "../services/Api";
import { dateKey } from "../utils/activity";
import { macrosText, mealIcon, mondayOf, sortMeals, sumMeals } from "../utils/nutrition";
import { UI_LOCALE } from "../utils/time";

interface NutritionProps {
  onSessionExpired: () => void;
}

// From to create or edit a meal
type FormTarget = { meal?: Meal; date: string };

export default function Nutrition({ onSessionExpired }: Readonly<NutritionProps>) {
  const [weekStart, setWeekStart] = useState(() => mondayOf(new Date()));
  const [meals, setMeals] = useState<Meal[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0); // +1 = recharger les données
  const [formTarget, setFormTarget] = useState<FormTarget | null>(null);

  const days = Array.from({ length: 7 }, (_, i) => new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + i));
  const startKey = dateKey(days[0]);
  const endKey = dateKey(days[6]);
  const todayKey = dateKey(new Date());

  useEffect(() => {
    let cancelled = false;
    getMeals(startKey, endKey)
      .then((list) => {
        if (cancelled) return;
        setMeals(list);
        setError(null);
      })
      .catch((err: Error) => {
        if (cancelled) return;
        if (err.message === "Session expired") onSessionExpired();
        else setError(err.message);
      });
    return () => { cancelled = true; };
  }, [startKey, endKey, version, onSessionExpired]);

  const reload = () => setVersion((v) => v + 1);


  const run = async (action: () => Promise<unknown>) => {
    try {
      await action();
      reload();
    } catch (err) {
      const message = (err as Error).message;
      if (message === "Session expired") onSessionExpired();
      else setError(message);
    }
  };

  const handleDelete = (meal: Meal) => {
    if (window.confirm(`Delete "${meal.name}"?`)) void run(() => deleteMeal(meal.id));
  };

  const changeWeek = (delta: number) =>
    setWeekStart(new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + delta * 7));

  const planned = sumMeals(meals);
  const eaten = sumMeals(meals, true);
  const tiles = [
    { label: "Planned", value: `${planned.calories} kcal` },
    { label: "Eaten", value: `${eaten.calories} kcal` },
    { label: "Protein", value: `${planned.protein_g} g` },
    { label: "Carbs", value: `${planned.carbs_g} g` },
    { label: "Fat", value: `${planned.fat_g} g` },
  ];

  const range = `${days[0].toLocaleDateString(UI_LOCALE, { day: "numeric", month: "short" })} - ${days[6].toLocaleDateString(UI_LOCALE, { day: "numeric", month: "short", year: "numeric" })}`;

  return (
    <div style={{ maxWidth: 820 }}>
      <div className="d-flex align-items-center justify-content-between mb-3">
        <div className="btn-group">
          <button type="button" className="btn btn-outline-secondary" aria-label="Previous week" onClick={() => changeWeek(-1)}>
            <i className="bi bi-chevron-left"></i>
          </button>
          <button type="button" className="btn btn-outline-secondary" onClick={() => setWeekStart(mondayOf(new Date()))}>
            This week
          </button>
          <button type="button" className="btn btn-outline-secondary" aria-label="Next week" onClick={() => changeWeek(1)}>
            <i className="bi bi-chevron-right"></i>
          </button>
        </div>
        <h6 className="mb-0">{range}</h6>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row g-2 mb-4">
        {tiles.map((t) => (
          <div key={t.label} className="col">
            <div className="card shadow-sm h-100">
              <div className="card-body py-2 px-3">
                <div className="text-muted text-uppercase" style={{ fontSize: 11 }}>{t.label}</div>
                <div className="fw-semibold text-nowrap">{t.value}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {days.map((day) => {
        const key = dateKey(day);
        const dayMeals = sortMeals(meals.filter((m) => m.date === key));
        const total = sumMeals(dayMeals);
        const isToday = key === todayKey;

        return (
          <div key={key} className={`card shadow-sm mb-3 ${isToday ? "border-primary" : ""}`}>
            <div className="card-header d-flex justify-content-between align-items-center">
              <span className={`fw-semibold text-capitalize ${isToday ? "text-primary" : ""}`}>
                {day.toLocaleDateString(UI_LOCALE, { weekday: "long", day: "numeric", month: "long" })}
              </span>
              <span className="d-flex align-items-center gap-3">
                {dayMeals.length > 0 && <small className="text-muted">{total.calories} kcal</small>}
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary"
                  aria-label={`Add meal on ${key}`}
                  onClick={() => setFormTarget({ date: key })}
                >
                  <i className="bi bi-plus-lg"></i>
                </button>
              </span>
            </div>

            {dayMeals.length === 0 ? (
              <div className="card-body py-2 text-muted small">No meal planned.</div>
            ) : (
              <ul className="list-group list-group-flush">
                {dayMeals.map((m) => (
                  <li key={m.id} className={`list-group-item d-flex align-items-center ${m.eaten ? "bg-success-subtle" : ""}`}>
                    <input
                      type="checkbox"
                      className="form-check-input me-3 mt-0"
                      aria-label={`Eaten: ${m.name}`}
                      checked={m.eaten}
                      onChange={(e) => { void run(() => updateMeal(m.id, { eaten: e.target.checked })); }}
                    />
                    <div className="flex-grow-1">
                      <div className={m.eaten ? "text-decoration-line-through text-muted" : ""}>
                        <i className={`bi ${mealIcon(m.meal_type)} me-2 text-muted`}></i>
                        {m.name}
                      </div>
                      <small className="text-muted">
                        {m.meal_label}
                        {macrosText(m) && ` · ${macrosText(m)}`}
                        {m.notes && ` · ${m.notes}`}
                      </small>
                    </div>
                    <div className="text-end text-nowrap ms-2">
                      {m.calories !== null && <span className="me-3">{m.calories} kcal</span>}
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary me-1"
                        aria-label="Edit"
                        onClick={() => setFormTarget({ meal: m, date: m.date })}
                      >
                        <i className="bi bi-pencil"></i>
                      </button>
                      <button type="button" className="btn btn-sm btn-outline-danger" aria-label="Delete" onClick={() => handleDelete(m)}>
                        <i className="bi bi-trash"></i>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}

      {formTarget !== null && (
        <MealForm
          meal={formTarget.meal}
          defaultDate={formTarget.date}
          onSaved={() => { setFormTarget(null); reload(); }}
          onCancel={() => setFormTarget(null)}
          onSessionExpired={onSessionExpired}
        />
      )}
    </div>
  );
}
