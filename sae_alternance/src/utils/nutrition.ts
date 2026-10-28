import type { Meal, MealType } from "../services/Api";


export const mealTypes: { value: MealType; label: string; icon: string }[] = [
  { value: "breakfast", label: "Breakfast", icon: "bi-cup-hot" },
  { value: "lunch", label: "Lunch", icon: "bi-egg-fried" },
  { value: "dinner", label: "Dinner", icon: "bi-moon-stars" },
  { value: "snack", label: "Snack", icon: "bi-cake2" },
];

const order = (type: MealType) => mealTypes.findIndex((t) => t.value === type);


export function sortMeals(meals: Meal[]): Meal[] {
  return [...meals].sort((a, b) => order(a.meal_type) - order(b.meal_type) || a.id - b.id);
}

export function mealIcon(type: MealType): string {
  return mealTypes.find((t) => t.value === type)?.icon ?? "bi-cup-hot";
}


export function sumMeals(meals: Meal[], onlyEaten = false) {
  const list = onlyEaten ? meals.filter((m) => m.eaten) : meals;
  return {
    calories: list.reduce((s, m) => s + (m.calories ?? 0), 0),
    protein_g: list.reduce((s, m) => s + (m.protein_g ?? 0), 0),
    carbs_g: list.reduce((s, m) => s + (m.carbs_g ?? 0), 0),
    fat_g: list.reduce((s, m) => s + (m.fat_g ?? 0), 0),
  };
}


export function mondayOf(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - ((date.getDay() + 6) % 7));
}


export function macrosText(m: Pick<Meal, "protein_g" | "carbs_g" | "fat_g">): string {
  return [
    m.protein_g !== null && `P ${m.protein_g}`,
    m.carbs_g !== null && `C ${m.carbs_g}`,
    m.fat_g !== null && `F ${m.fat_g}`,
  ].filter(Boolean).join(" · ");
}
