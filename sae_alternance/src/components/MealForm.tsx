import { useState } from "react";
import type { SyntheticEvent } from "react";
import { createMeal, updateMeal } from "../services/Api";
import type { Meal, MealInput, MealType } from "../services/Api";
import { mealTypes } from "../utils/nutrition";

interface MealFormProps {
  meal?: Meal;
  defaultDate: string;
  onSaved: () => void;
  onCancel: () => void;
  onSessionExpired: () => void;
}


const numberOrNull = (value: string): number | null => (value.trim() === "" ? null : Number(value));
const asText = (value: number | null | undefined): string => (value === null || value === undefined ? "" : String(value));

export default function MealForm({ meal, defaultDate, onSaved, onCancel, onSessionExpired }: Readonly<MealFormProps>) {
  const [date, setDate] = useState(meal?.date ?? defaultDate);
  const [type, setType] = useState<MealType>(meal?.meal_type ?? "lunch");
  const [name, setName] = useState(meal?.name ?? "");
  const [calories, setCalories] = useState(asText(meal?.calories));
  const [protein, setProtein] = useState(asText(meal?.protein_g));
  const [carbs, setCarbs] = useState(asText(meal?.carbs_g));
  const [fat, setFat] = useState(asText(meal?.fat_g));
  const [notes, setNotes] = useState(meal?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setIsSaving(true);

    const input: MealInput = {
      date,
      meal_type: type,
      name: name.trim(),
      notes,
      calories: numberOrNull(calories),
      protein_g: numberOrNull(protein),
      carbs_g: numberOrNull(carbs),
      fat_g: numberOrNull(fat),
    };

    try {
      if (meal) await updateMeal(meal.id, input);
      else await createMeal(input);
      onSaved();
    } catch (err) {
      const message = (err as Error).message;
      if (message === "Session expired") onSessionExpired();
      else setError(message);
      setIsSaving(false);
    }
  };

  return (
    <div className="modal d-block" tabIndex={-1} style={{ backgroundColor: "rgba(0, 0, 0, 0.5)" }}>
      <div className="modal-dialog modal-dialog-scrollable">
        <form className="modal-content" onSubmit={handleSubmit}>
          <div className="modal-header">
            <h5 className="modal-title">{meal ? "Edit meal" : "Add a meal"}</h5>
            <button type="button" className="btn-close" aria-label="Close" onClick={onCancel}></button>
          </div>

          <div className="modal-body">
            {error && <div className="alert alert-danger">{error}</div>}

            <div className="row g-3 mb-3">
              <div className="col-6">
                <label htmlFor="meal-date" className="form-label">Date</label>
                <input id="meal-date" type="date" required className="form-control" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div className="col-6">
                <label htmlFor="meal-type" className="form-label">Meal</label>
                <select id="meal-type" className="form-select" value={type} onChange={(e) => setType(e.target.value as MealType)}>
                  {mealTypes.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mb-3">
              <label htmlFor="meal-name" className="form-label">Name</label>
              <input id="meal-name" className="form-control" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
            </div>

            <div className="row g-3 mb-3">
              <div className="col-6 col-md-3">
                <label htmlFor="meal-calories" className="form-label">Calories</label>
                <input id="meal-calories" type="number" min={0} className="form-control" value={calories} onChange={(e) => setCalories(e.target.value)} />
              </div>
              <div className="col-6 col-md-3">
                <label htmlFor="meal-protein" className="form-label">Protein (g)</label>
                <input id="meal-protein" type="number" min={0} className="form-control" value={protein} onChange={(e) => setProtein(e.target.value)} />
              </div>
              <div className="col-6 col-md-3">
                <label htmlFor="meal-carbs" className="form-label">Carbs (g)</label>
                <input id="meal-carbs" type="number" min={0} className="form-control" value={carbs} onChange={(e) => setCarbs(e.target.value)} />
              </div>
              <div className="col-6 col-md-3">
                <label htmlFor="meal-fat" className="form-label">Fat (g)</label>
                <input id="meal-fat" type="number" min={0} className="form-control" value={fat} onChange={(e) => setFat(e.target.value)} />
              </div>
            </div>

            <div className="mb-0">
              <label htmlFor="meal-notes" className="form-label">Notes</label>
              <textarea id="meal-notes" className="form-control" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-outline-secondary" onClick={onCancel} disabled={isSaving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={isSaving}>
              {isSaving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
