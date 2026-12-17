export type MealCategory = "breakfast" | "lunch" | "dinner" | "snacks";

export type Meal = {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  category: MealCategory;
  createdAt: string;
  updatedAt: string;
  mealDate: string;
  notes?: string;
  isFavorite?: boolean;
};

export type CreateMealInput = {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  category: MealCategory;
  createdAt?: string;
  notes?: string;
  isFavorite?: boolean;
};

export type UpdateMealInput = {
  name?: string;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  category?: MealCategory;
  createdAt?: string;
  notes?: string;
  isFavorite?: boolean;
};

export type NutritionTotals = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

export type NutritionGoals = NutritionTotals;

export type DailyNutritionSummary = {
  dateKey: string;
  totals: NutritionTotals;
  mealCount: number;
  meals: Meal[];
};

export type WaterEntry = {
  id: string;
  amountMl: number;
  createdAt: string;
  dateKey: string;
};

export type MealTemplate = {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  category: MealCategory;
  notes?: string;
  createdAt: string;
};

export type AppearanceMode = "system" | "light" | "dark";
export type UnitSystem = "metric" | "imperial";
export type WaterReminderMode = "off" | "daily" | "hourly" | "half-hourly";

export type UserPreferences = {
  userName: string;
  appearance: AppearanceMode;
  unitSystem: UnitSystem;
  waterGoalMl: number;
};

export type StreakStats = {
  currentStreak: number;
  longestStreak: number;
  loggedDaysLast7: number;
  totalLoggedDays: number;
};

export type DailyTrendPoint = {
  dateKey: string;
  label: string;
  totals: NutritionTotals;
  mealCount: number;
  goalMet: boolean;
};

export type FrequentMealStat = {
  name: string;
  count: number;
  avgCalories: number;
  category: MealCategory;
};
