import type { MealCategory, NutritionGoals } from "@/types/meal";

export const MEAL_CATEGORIES: readonly MealCategory[] = [
  "breakfast",
  "lunch",
  "dinner",
  "snacks",
];

export const MEAL_CATEGORY_LABELS: Record<MealCategory, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snacks: "Snacks",
};

export const DEFAULT_NUTRITION_GOALS: NutritionGoals = {
  calories: 2000,
  protein: 150,
  carbs: 250,
  fat: 65,
};

export const NUTRITION_LIMITS = {
  maxNameLength: 100,
  maxNotesLength: 300,
  maxCalories: 20000,
  maxMacroGrams: 5000,
  minGoalCalories: 1,
  maxGoalCalories: 20000,
  minGoalMacro: 0,
  maxGoalMacro: 5000,
  defaultWaterGoalMl: 2500,
  minWaterGoalMl: 250,
  maxWaterGoalMl: 10000,
  maxWaterEntryMl: 5000,
} as const;

export const MACRO_COLORS = {
  calories: "#ff6b6b",
  protein: "#4ecdc4",
  carbs: "#ffd93d",
  fat: "#6bcb77",
} as const;
