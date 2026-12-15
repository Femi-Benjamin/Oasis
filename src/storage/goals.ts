import {
  DEFAULT_NUTRITION_GOALS,
  NUTRITION_LIMITS,
} from "@/constants/nutrition";
import type { NutritionGoals } from "@/types/meal";
import { roundNutritionValue } from "@/utils/validation";
import AsyncStorage from "@react-native-async-storage/async-storage";

export const GOALS_STORAGE_KEY = "macrozone_nutrition_goals";

function isValidGoalNumber(value: unknown, min: number, max: number): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= min &&
    value <= max
  );
}

export async function getNutritionGoals(): Promise<NutritionGoals> {
  try {
    const raw = await AsyncStorage.getItem(GOALS_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_NUTRITION_GOALS };
    }

    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) {
      return { ...DEFAULT_NUTRITION_GOALS };
    }

    const record = parsed as Record<string, unknown>;
    if (
      !isValidGoalNumber(
        record.calories,
        NUTRITION_LIMITS.minGoalCalories,
        NUTRITION_LIMITS.maxGoalCalories,
      ) ||
      !isValidGoalNumber(
        record.protein,
        NUTRITION_LIMITS.minGoalMacro,
        NUTRITION_LIMITS.maxGoalMacro,
      ) ||
      !isValidGoalNumber(
        record.carbs,
        NUTRITION_LIMITS.minGoalMacro,
        NUTRITION_LIMITS.maxGoalMacro,
      ) ||
      !isValidGoalNumber(
        record.fat,
        NUTRITION_LIMITS.minGoalMacro,
        NUTRITION_LIMITS.maxGoalMacro,
      )
    ) {
      return { ...DEFAULT_NUTRITION_GOALS };
    }

    return {
      calories: roundNutritionValue(record.calories),
      protein: roundNutritionValue(record.protein),
      carbs: roundNutritionValue(record.carbs),
      fat: roundNutritionValue(record.fat),
    };
  } catch {
    return { ...DEFAULT_NUTRITION_GOALS };
  }
}

export async function saveNutritionGoals(
  goals: NutritionGoals,
): Promise<NutritionGoals> {
  if (
    !isValidGoalNumber(
      goals.calories,
      NUTRITION_LIMITS.minGoalCalories,
      NUTRITION_LIMITS.maxGoalCalories,
    ) ||
    !isValidGoalNumber(
      goals.protein,
      NUTRITION_LIMITS.minGoalMacro,
      NUTRITION_LIMITS.maxGoalMacro,
    ) ||
    !isValidGoalNumber(
      goals.carbs,
      NUTRITION_LIMITS.minGoalMacro,
      NUTRITION_LIMITS.maxGoalMacro,
    ) ||
    !isValidGoalNumber(
      goals.fat,
      NUTRITION_LIMITS.minGoalMacro,
      NUTRITION_LIMITS.maxGoalMacro,
    )
  ) {
    throw new Error("Invalid nutrition goals.");
  }

  const normalized: NutritionGoals = {
    calories: roundNutritionValue(goals.calories),
    protein: roundNutritionValue(goals.protein),
    carbs: roundNutritionValue(goals.carbs),
    fat: roundNutritionValue(goals.fat),
  };

  await AsyncStorage.setItem(GOALS_STORAGE_KEY, JSON.stringify(normalized));
  return normalized;
}

export async function resetNutritionGoals(): Promise<NutritionGoals> {
  await AsyncStorage.removeItem(GOALS_STORAGE_KEY);
  return { ...DEFAULT_NUTRITION_GOALS };
}
