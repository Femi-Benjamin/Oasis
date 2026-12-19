import { NUTRITION_LIMITS } from "@/constants/nutrition";
import { getLocalDateKey, sortMealsNewestFirst } from "@/services/nutrition";
import type {
  CreateMealInput,
  Meal,
  MealCategory,
  UpdateMealInput,
} from "@/types/meal";
import { isValidMealCategory, roundNutritionValue } from "@/utils/validation";
import AsyncStorage from "@react-native-async-storage/async-storage";

export const MEALS_STORAGE_KEY = "meals";

const FALLBACK_LEGACY_TIMESTAMP = new Date(0).toISOString();

let storageQueue: Promise<void> = Promise.resolve();

function runSerialized<T>(operation: () => Promise<T>): Promise<T> {
  const next = storageQueue.then(operation, operation);
  storageQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

function generateMealId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function isNonNegativeFinite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function parseIsoTimestamp(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }
  const timestamp = Date.parse(value);
  if (Number.isNaN(timestamp)) {
    return null;
  }
  return new Date(timestamp).toISOString();
}

function extractTimestampFromLegacyId(id: string): string | null {
  const dashIndex = id.indexOf("-");
  if (dashIndex <= 0) {
    return null;
  }
  const prefix = id.slice(0, dashIndex);
  if (!/^\d{10,15}$/.test(prefix)) {
    return null;
  }
  const ms = Number(prefix);
  if (!Number.isFinite(ms) || ms <= 0 || ms > Date.now() + 86_400_000) {
    return null;
  }
  return new Date(ms).toISOString();
}

function migrateMealRecord(
  raw: unknown,
  index: number,
): { meal: Meal; migrated: boolean } | null {
  if (typeof raw !== "object" || raw === null) {
    return null;
  }

  const record = raw as Record<string, unknown>;

  if (typeof record.name !== "string" || !record.name.trim()) {
    return null;
  }
  if (
    !isNonNegativeFinite(record.calories) ||
    !isNonNegativeFinite(record.protein) ||
    !isNonNegativeFinite(record.carbs) ||
    !isNonNegativeFinite(record.fat)
  ) {
    return null;
  }

  let migrated = false;

  let id: string;
  if (typeof record.id === "string" && record.id.trim().length > 0) {
    id = record.id;
  } else {
    const seed = `${index}:${record.name}:${record.calories}:${record.protein}:${record.carbs}:${record.fat}`;
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i += 1) hash = Math.imul(hash ^ seed.charCodeAt(i), 16777619);
    id = `legacy-${(hash >>> 0).toString(36)}`;
    migrated = true;
  }

  let category: MealCategory;
  if (isValidMealCategory(record.category)) {
    category = record.category;
  } else {
    category = "snacks";
    migrated = true;
  }

  let createdAt = parseIsoTimestamp(record.createdAt);
  if (!createdAt) {
    createdAt = extractTimestampFromLegacyId(id) ?? FALLBACK_LEGACY_TIMESTAMP;
    migrated = true;
  }

  let updatedAt = parseIsoTimestamp(record.updatedAt);
  if (!updatedAt) {
    updatedAt = createdAt;
    migrated = true;
  }

  const notes =
    typeof record.notes === "string" && record.notes.trim()
      ? record.notes.trim().slice(0, NUTRITION_LIMITS.maxNotesLength)
      : undefined;

  const isFavorite =
    typeof record.isFavorite === "boolean" ? record.isFavorite : false;

  return {
    meal: {
      id,
      name: record.name.trim().slice(0, NUTRITION_LIMITS.maxNameLength),
      calories: roundNutritionValue(record.calories),
      protein: roundNutritionValue(record.protein),
      carbs: roundNutritionValue(record.carbs),
      fat: roundNutritionValue(record.fat),
      category,
      createdAt,
      updatedAt,
      notes,
      isFavorite,
    },
    migrated,
  };
}

function validateMealValues(input: {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  category: MealCategory;
}): void {
  const trimmedName = input.name.trim();
  if (!trimmedName) {
    throw new Error("Meal name cannot be empty.");
  }
  if (trimmedName.length > NUTRITION_LIMITS.maxNameLength) {
    throw new Error(
      `Meal name cannot exceed ${NUTRITION_LIMITS.maxNameLength} characters.`,
    );
  }
  if (
    !isNonNegativeFinite(input.calories) ||
    input.calories > NUTRITION_LIMITS.maxCalories
  ) {
    throw new Error("Calories must be a valid non-negative number.");
  }
  if (
    !isNonNegativeFinite(input.protein) ||
    input.protein > NUTRITION_LIMITS.maxMacroGrams ||
    !isNonNegativeFinite(input.carbs) ||
    input.carbs > NUTRITION_LIMITS.maxMacroGrams ||
    !isNonNegativeFinite(input.fat) ||
    input.fat > NUTRITION_LIMITS.maxMacroGrams
  ) {
    throw new Error("Macronutrients must be valid non-negative numbers.");
  }
  if (!isValidMealCategory(input.category)) {
    throw new Error("Invalid meal category.");
  }
}

async function readAndMigrateMealsUnsafe(options: { forWrite?: boolean } = {}): Promise<Meal[]> {
  const storedMeals = await AsyncStorage.getItem(MEALS_STORAGE_KEY);
  if (storedMeals === null) {
    return [];
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(storedMeals);
  } catch {
    console.error("Stored meal data is unreadable; original data was preserved.");
    if (options.forWrite) throw new Error("Stored meal data is unreadable and was preserved. Open Profile and choose Repair Stored Meals before changing meals.");
    return [];
  }

  if (!Array.isArray(parsed)) {
    console.error("Stored meal data has an invalid format; original data was preserved.");
    if (options.forWrite) throw new Error("Stored meal data has an invalid format and was preserved.");
    return [];
  }

  const meals: Meal[] = [];
  let needsPersistence = false;
  let skippedCount = 0;

  for (const [index, item] of parsed.entries()) {
    const result = migrateMealRecord(item, index);
    if (!result) {
      skippedCount += 1;
      continue;
    }
    if (result.migrated) {
      needsPersistence = true;
    }
    meals.push(result.meal);
  }

  if (skippedCount > 0) {
    console.warn(`Found ${skippedCount} malformed meal record(s); original data preserved.`);
    if (options.forWrite) throw new Error(`Cannot change meals: ${skippedCount} malformed stored record(s) were preserved. Open Profile and choose Repair Stored Meals.`);
  }

  if (needsPersistence && skippedCount === 0) {
    await AsyncStorage.setItem(MEALS_STORAGE_KEY, JSON.stringify(meals));
  }

  return meals;
}

export async function getMeals(): Promise<Meal[]> {
  return runSerialized(async () => {
    const meals = await readAndMigrateMealsUnsafe();
    return sortMealsNewestFirst(meals);
  });
}

export async function getMealById(id: string): Promise<Meal | null> {
  const meals = await getMeals();
  return meals.find((meal) => meal.id === id) ?? null;
}

export async function getMealsByDate(date: Date = new Date()): Promise<Meal[]> {
  const targetKey = getLocalDateKey(date);
  const meals = await getMeals();
  return meals.filter((meal) => getLocalDateKey(meal.createdAt) === targetKey);
}

export async function getHistoricalMeals(
  referenceDate: Date = new Date(),
): Promise<Meal[]> {
  const todayKey = getLocalDateKey(referenceDate);
  const meals = await getMeals();
  return meals.filter((meal) => getLocalDateKey(meal.createdAt) !== todayKey);
}

export async function getFavoriteMeals(): Promise<Meal[]> {
  const meals = await getMeals();
  const seen = new Set<string>();
  const favorites: Meal[] = [];
  for (const meal of meals) {
    if (!meal.isFavorite) continue;
    const dedupeKey = `${meal.name.toLowerCase()}::${meal.calories}`;
    if (!seen.has(dedupeKey)) {
      seen.add(dedupeKey);
      favorites.push(meal);
    }
  }
  return favorites;
}

export async function addMeal(input: CreateMealInput): Promise<Meal> {
  validateMealValues(input);

  return runSerialized(async () => {
    const meals = await readAndMigrateMealsUnsafe({ forWrite: true });
    const nowIso = parseIsoTimestamp(input.createdAt) ?? new Date().toISOString();
    const trimmedNotes = input.notes?.trim();

    const newMeal: Meal = {
      id: generateMealId(),
      name: input.name.trim(),
      calories: roundNutritionValue(input.calories),
      protein: roundNutritionValue(input.protein),
      carbs: roundNutritionValue(input.carbs),
      fat: roundNutritionValue(input.fat),
      category: input.category,
      createdAt: nowIso,
      updatedAt: nowIso,
      notes: trimmedNotes
        ? trimmedNotes.slice(0, NUTRITION_LIMITS.maxNotesLength)
        : undefined,
      isFavorite: Boolean(input.isFavorite),
    };

    const nextMeals = [newMeal, ...meals];
    await AsyncStorage.setItem(MEALS_STORAGE_KEY, JSON.stringify(nextMeals));
    return newMeal;
  });
}

export async function updateMeal(
  id: string,
  updates: UpdateMealInput,
): Promise<Meal> {
  return runSerialized(async () => {
    const meals = await readAndMigrateMealsUnsafe({ forWrite: true });
    const index = meals.findIndex((meal) => meal.id === id);
    if (index === -1) {
      throw new Error("Meal not found.");
    }

    const existing = meals[index];
    const nextCreatedAt =
      updates.createdAt !== undefined
        ? (parseIsoTimestamp(updates.createdAt) ?? existing.createdAt)
        : existing.createdAt;

    const merged = {
      name: updates.name !== undefined ? updates.name : existing.name,
      calories:
        updates.calories !== undefined ? updates.calories : existing.calories,
      protein:
        updates.protein !== undefined ? updates.protein : existing.protein,
      carbs: updates.carbs !== undefined ? updates.carbs : existing.carbs,
      fat: updates.fat !== undefined ? updates.fat : existing.fat,
      category:
        updates.category !== undefined ? updates.category : existing.category,
    };

    validateMealValues(merged);

    const nextNotes =
      updates.notes !== undefined
        ? updates.notes.trim().slice(0, NUTRITION_LIMITS.maxNotesLength) ||
          undefined
        : existing.notes;

    const updatedMeal: Meal = {
      ...existing,
      name: merged.name.trim(),
      calories: roundNutritionValue(merged.calories),
      protein: roundNutritionValue(merged.protein),
      carbs: roundNutritionValue(merged.carbs),
      fat: roundNutritionValue(merged.fat),
      category: merged.category,
      createdAt: nextCreatedAt,
      updatedAt: new Date().toISOString(),
      notes: nextNotes,
      isFavorite:
        updates.isFavorite !== undefined
          ? updates.isFavorite
          : existing.isFavorite,
    };

    const nextMeals = [...meals];
    nextMeals[index] = updatedMeal;
    await AsyncStorage.setItem(MEALS_STORAGE_KEY, JSON.stringify(nextMeals));
    return updatedMeal;
  });
}

export async function toggleMealFavorite(id: string): Promise<Meal> {
  const existing = await getMealById(id);
  if (!existing) {
    throw new Error("Meal not found.");
  }
  return updateMeal(id, { isFavorite: !existing.isFavorite });
}

export async function duplicateMeal(
  id: string,
  targetDate: Date = new Date(),
): Promise<Meal> {
  const existing = await getMealById(id);
  if (!existing) {
    throw new Error("Meal not found.");
  }
  return addMeal({
    name: existing.name,
    calories: existing.calories,
    protein: existing.protein,
    carbs: existing.carbs,
    fat: existing.fat,
    category: existing.category,
    notes: existing.notes,
    isFavorite: existing.isFavorite,
    createdAt: targetDate.toISOString(),
  });
}

export async function deleteMeal(id: string): Promise<boolean> {
  return runSerialized(async () => {
    const meals = await readAndMigrateMealsUnsafe({ forWrite: true });
    const filtered = meals.filter((meal) => meal.id !== id);
    if (filtered.length === meals.length) {
      return false;
    }
    await AsyncStorage.setItem(MEALS_STORAGE_KEY, JSON.stringify(filtered));
    return true;
  });
}

export async function clearAllMeals(): Promise<void> {
  return runSerialized(async () => {
    await AsyncStorage.removeItem(MEALS_STORAGE_KEY);
  });
}

export const MEALS_QUARANTINE_KEY_PREFIX = "macrozone_meals_quarantine_";

export type StoredMealsStatus = {
  state: "empty" | "ok" | "malformed" | "unreadable";
  validCount: number;
  malformedCount: number;
};

/** Read-only check of what is actually stored, without touching it. */
export async function inspectStoredMeals(): Promise<StoredMealsStatus> {
  return runSerialized(async () => {
    const raw = await AsyncStorage.getItem(MEALS_STORAGE_KEY);
    if (raw === null) return { state: "empty", validCount: 0, malformedCount: 0 };
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return { state: "unreadable", validCount: 0, malformedCount: 0 };
    }
    if (!Array.isArray(parsed)) {
      return { state: "unreadable", validCount: 0, malformedCount: 0 };
    }
    let validCount = 0;
    let malformedCount = 0;
    for (const [index, item] of parsed.entries()) {
      if (migrateMealRecord(item, index)) validCount += 1;
      else malformedCount += 1;
    }
    return {
      state: malformedCount > 0 ? "malformed" : "ok",
      validCount,
      malformedCount,
    };
  });
}

/**
 * Keeps the readable meals and discards the rest. The original stored text is
 * first copied to a separate quarantine key so nothing is lost silently.
 */
export async function repairStoredMeals(): Promise<{
  kept: number;
  discarded: number;
  unreadable: boolean;
}> {
  return runSerialized(async () => {
    const raw = await AsyncStorage.getItem(MEALS_STORAGE_KEY);
    if (raw === null) return { kept: 0, discarded: 0, unreadable: false };

    await AsyncStorage.setItem(`${MEALS_QUARANTINE_KEY_PREFIX}${Date.now()}`, raw);

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
    if (!Array.isArray(parsed)) {
      await AsyncStorage.removeItem(MEALS_STORAGE_KEY);
      return { kept: 0, discarded: 0, unreadable: true };
    }

    const kept: Meal[] = [];
    let discarded = 0;
    for (const [index, item] of parsed.entries()) {
      const result = migrateMealRecord(item, index);
      if (result) kept.push(result.meal);
      else discarded += 1;
    }
    await AsyncStorage.setItem(MEALS_STORAGE_KEY, JSON.stringify(kept));
    return { kept: kept.length, discarded, unreadable: false };
  });
}
