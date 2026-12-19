import { MEAL_CATEGORIES, NUTRITION_LIMITS } from "@/constants/nutrition";
import type {
  CreateMealInput,
  MealCategory,
  NutritionGoals,
} from "@/types/meal";

export type MealValidationErrors = {
  name?: string;
  calories?: string;
  protein?: string;
  carbs?: string;
  fat?: string;
  category?: string;
};

export type MealValidationResult =
  | { valid: true; data: CreateMealInput }
  | { valid: false; errors: MealValidationErrors };

export type GoalsValidationErrors = {
  calories?: string;
  protein?: string;
  carbs?: string;
  fat?: string;
};

export type GoalsValidationResult =
  | { valid: true; data: NutritionGoals }
  | { valid: false; errors: GoalsValidationErrors };

export function isValidMealCategory(value: unknown): value is MealCategory {
  return (
    typeof value === "string" &&
    (MEAL_CATEGORIES as readonly string[]).includes(value)
  );
}

/**
 * Normalizes common locale decimal separators for live numeric input.
 * Commas are accepted as decimal marks and never stripped into whole numbers.
 */
export function sanitizeNumericInput(raw: string, locale?: string): string {
  const localSeparator = new Intl.NumberFormat(locale).formatToParts(1.1).find((part) => part.type === "decimal")?.value ?? ".";
  let cleaned = "";
  for (const character of raw) {
    if ((character >= "0" && character <= "9") || character === "." || character === "," || character === localSeparator) cleaned += character;
  }
  if (localSeparator !== "." && localSeparator !== ",") cleaned = cleaned.replace(localSeparator, ".");
  // When both marks appear ("1.234,5" or "1,234.5") the last one is the decimal
  // mark and the other is a thousands separator, which is dropped.
  const lastDot = cleaned.lastIndexOf(".");
  const lastComma = cleaned.lastIndexOf(",");
  if (lastDot !== -1 && lastComma !== -1) {
    const decimalAt = Math.max(lastDot, lastComma);
    cleaned = cleaned.slice(0, decimalAt).replace(/[.,]/g, "") + "." + cleaned.slice(decimalAt + 1);
  }
  cleaned = cleaned.replace(",", ".").replace(/,/g, "");
  const parts = cleaned.split(".");
  if (parts.length <= 2) return cleaned;
  return parts[0] + "." + parts.slice(1).join("");
}

export function roundNutritionValue(value: number): number {
  return Math.round(value * 10) / 10;
}

export function parseNutritionNumber(raw: string, locale?: string): number | null {
  const value = raw.trim();
  if (!value) return null;
  const localSeparator = new Intl.NumberFormat(locale).formatToParts(1.1).find((part) => part.type === "decimal")?.value ?? ".";
  const separators = [".", ",", ...(localSeparator !== "." && localSeparator !== "," ? [localSeparator] : [])];
  const found = separators.filter((separator) => value.includes(separator));
  const bothMarks = value.includes(".") && value.includes(",");
  if (!bothMarks && (found.length > 1 || (found[0] && value.indexOf(found[0]) !== value.lastIndexOf(found[0])))) return null;
  const trimmed = bothMarks ? sanitizeNumericInput(value, locale) : found[0] ? value.replace(found[0], ".") : value;
  // Reject partial or malformed formats like ".", "-5", "1e5", "12a".
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }

  return roundNutritionValue(parsed);
}

export function validateMealFormInput(input: {
  name: string;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  category: MealCategory;
  notes?: string;
  isFavorite?: boolean;
  createdAt?: string;
}): MealValidationResult {
  const errors: MealValidationErrors = {};

  const trimmedName = input.name.trim();
  if (!trimmedName) {
    errors.name = "Please enter a meal name.";
  } else if (trimmedName.length > NUTRITION_LIMITS.maxNameLength) {
    errors.name = `Meal name must be ${NUTRITION_LIMITS.maxNameLength} characters or fewer.`;
  }

  const calories = parseNutritionNumber(input.calories);
  if (calories === null) {
    errors.calories = "Enter a valid non-negative number for calories.";
  } else if (calories > NUTRITION_LIMITS.maxCalories) {
    errors.calories = `Calories cannot exceed ${NUTRITION_LIMITS.maxCalories.toLocaleString()}.`;
  }

  const parseOptionalMacro = (
    raw: string,
    field: "protein" | "carbs" | "fat",
    label: string,
  ): number => {
    const trimmed = raw.trim();
    if (!trimmed) {
      return 0;
    }
    const value = parseNutritionNumber(trimmed);
    if (value === null) {
      errors[field] = `Enter a valid non-negative number for ${label}.`;
      return 0;
    }
    if (value > NUTRITION_LIMITS.maxMacroGrams) {
      errors[field] = `${label} cannot exceed ${NUTRITION_LIMITS.maxMacroGrams}g.`;
      return 0;
    }
    return value;
  };

  const protein = parseOptionalMacro(input.protein, "protein", "Protein");
  const carbs = parseOptionalMacro(input.carbs, "carbs", "Carbs");
  const fat = parseOptionalMacro(input.fat, "fat", "Fat");

  if (!isValidMealCategory(input.category)) {
    errors.category = "Please select a valid meal category.";
  }

  if (Object.keys(errors).length > 0 || calories === null) {
    return { valid: false, errors };
  }

  const trimmedNotes = input.notes?.trim();

  return {
    valid: true,
    data: {
      name: trimmedName,
      calories,
      protein,
      carbs,
      fat,
      category: input.category,
      createdAt: input.createdAt,
      notes: input.notes === undefined
        ? undefined
        : trimmedNotes
          ? trimmedNotes.slice(0, NUTRITION_LIMITS.maxNotesLength)
          : "",
      isFavorite: Boolean(input.isFavorite),
    },
  };
}

export function validateGoalsFormInput(input: {
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
}): GoalsValidationResult {
  const errors: GoalsValidationErrors = {};

  const calories = parseNutritionNumber(input.calories);
  if (calories === null || calories < NUTRITION_LIMITS.minGoalCalories) {
    errors.calories = "Calories goal must be at least 1.";
  } else if (calories > NUTRITION_LIMITS.maxGoalCalories) {
    errors.calories = `Calories goal cannot exceed ${NUTRITION_LIMITS.maxGoalCalories.toLocaleString()}.`;
  }

  const validateMacroGoal = (
    raw: string,
    field: "protein" | "carbs" | "fat",
    label: string,
  ): number => {
    const value = parseNutritionNumber(raw);
    if (value === null) {
      errors[field] = `Enter a valid number for ${label} goal.`;
      return 0;
    }
    if (value > NUTRITION_LIMITS.maxGoalMacro) {
      errors[field] = `${label} goal cannot exceed ${NUTRITION_LIMITS.maxGoalMacro}g.`;
      return 0;
    }
    return value;
  };

  const protein = validateMacroGoal(input.protein, "protein", "Protein");
  const carbs = validateMacroGoal(input.carbs, "carbs", "Carbs");
  const fat = validateMacroGoal(input.fat, "fat", "Fat");

  if (Object.keys(errors).length > 0 || calories === null) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      calories,
      protein,
      carbs,
      fat,
    },
  };
}
