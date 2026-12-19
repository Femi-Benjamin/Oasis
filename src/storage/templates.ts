import { NUTRITION_LIMITS } from "@/constants/nutrition";
import type { MealCategory, MealTemplate } from "@/types/meal";
import { isValidMealCategory, roundNutritionValue } from "@/utils/validation";
import AsyncStorage from "@react-native-async-storage/async-storage";

export const TEMPLATES_STORAGE_KEY = "macrozone_meal_templates";

let templateQueue: Promise<void> = Promise.resolve();

function runTemplateSerialized<T>(operation: () => Promise<T>): Promise<T> {
  const next = templateQueue.then(operation, operation);
  templateQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

function isValidTemplate(value: unknown): value is MealTemplate {
  if (typeof value !== "object" || value === null) return false;
  const r = value as Record<string, unknown>;
  return (
    typeof r.id === "string" &&
    r.id.length > 0 &&
    typeof r.name === "string" &&
    r.name.trim().length > 0 &&
    typeof r.calories === "number" &&
    Number.isFinite(r.calories) &&
    r.calories >= 0 &&
    typeof r.protein === "number" &&
    Number.isFinite(r.protein) &&
    r.protein >= 0 &&
    typeof r.carbs === "number" &&
    Number.isFinite(r.carbs) &&
    r.carbs >= 0 &&
    typeof r.fat === "number" &&
    Number.isFinite(r.fat) &&
    r.fat >= 0 &&
    isValidMealCategory(r.category) &&
    typeof r.createdAt === "string"
  );
}

async function readTemplatesUnsafe(): Promise<MealTemplate[]> {
  try {
    const raw = await AsyncStorage.getItem(TEMPLATES_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidTemplate);
  } catch {
    return [];
  }
}

export async function getMealTemplates(): Promise<MealTemplate[]> {
  return runTemplateSerialized(() => readTemplatesUnsafe());
}

export async function saveMealTemplate(input: {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  category: MealCategory;
  notes?: string;
}): Promise<MealTemplate> {
  const trimmedName = input.name.trim();
  if (!trimmedName) {
    throw new Error("Template name cannot be empty.");
  }

  if (!isValidMealCategory(input.category)) {
    throw new Error("Template category is invalid.");
  }
  for (const [label, value, max] of [
    ["calories", input.calories, NUTRITION_LIMITS.maxCalories],
    ["protein", input.protein, NUTRITION_LIMITS.maxMacroGrams],
    ["carbs", input.carbs, NUTRITION_LIMITS.maxMacroGrams],
    ["fat", input.fat, NUTRITION_LIMITS.maxMacroGrams],
  ] as const) {
    if (
      typeof value !== "number" ||
      !Number.isFinite(value) ||
      value < 0 ||
      value > max
    ) {
      throw new Error(`Template ${label} must be a non-negative number.`);
    }
  }

  return runTemplateSerialized(async () => {
    const existing = await readTemplatesUnsafe();
    const template: MealTemplate = {
      id: `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: trimmedName.slice(0, NUTRITION_LIMITS.maxNameLength),
      calories: roundNutritionValue(input.calories),
      protein: roundNutritionValue(input.protein),
      carbs: roundNutritionValue(input.carbs),
      fat: roundNutritionValue(input.fat),
      category: input.category,
      notes: input.notes?.trim()
        ? input.notes.trim().slice(0, NUTRITION_LIMITS.maxNotesLength)
        : undefined,
      createdAt: new Date().toISOString(),
    };
    await AsyncStorage.setItem(
      TEMPLATES_STORAGE_KEY,
      JSON.stringify([template, ...existing]),
    );
    return template;
  });
}

export async function deleteMealTemplate(id: string): Promise<boolean> {
  return runTemplateSerialized(async () => {
    const existing = await readTemplatesUnsafe();
    const filtered = existing.filter((item) => item.id !== id);
    if (filtered.length === existing.length) return false;
    await AsyncStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(filtered));
    return true;
  });
}
