import { NUTRITION_LIMITS } from "@/constants/nutrition";
import type {
  AppearanceMode,
  UnitSystem,
  UserPreferences,
} from "@/types/meal";
import AsyncStorage from "@react-native-async-storage/async-storage";

export const PREFERENCES_STORAGE_KEY = "macrozone_user_preferences";

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  userName: "",
  appearance: "system",
  unitSystem: "metric",
  waterGoalMl: NUTRITION_LIMITS.defaultWaterGoalMl,
};

function isValidAppearance(value: unknown): value is AppearanceMode {
  return value === "system" || value === "light" || value === "dark";
}

function isValidUnitSystem(value: unknown): value is UnitSystem {
  return value === "metric" || value === "imperial";
}

export async function getUserPreferences(): Promise<UserPreferences> {
  try {
    const raw = await AsyncStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_USER_PREFERENCES };

    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) {
      return { ...DEFAULT_USER_PREFERENCES };
    }

    const r = parsed as Record<string, unknown>;
    return {
      userName: typeof r.userName === "string" ? r.userName.slice(0, 50) : "",
      appearance: isValidAppearance(r.appearance)
        ? r.appearance
        : DEFAULT_USER_PREFERENCES.appearance,
      unitSystem: isValidUnitSystem(r.unitSystem)
        ? r.unitSystem
        : DEFAULT_USER_PREFERENCES.unitSystem,
      waterGoalMl:
        typeof r.waterGoalMl === "number" &&
        Number.isFinite(r.waterGoalMl) &&
        r.waterGoalMl >= NUTRITION_LIMITS.minWaterGoalMl &&
        r.waterGoalMl <= NUTRITION_LIMITS.maxWaterGoalMl
          ? Math.round(r.waterGoalMl)
          : DEFAULT_USER_PREFERENCES.waterGoalMl,
    };
  } catch {
    return { ...DEFAULT_USER_PREFERENCES };
  }
}

let preferencesQueue: Promise<void> = Promise.resolve();

export async function saveUserPreferences(
  updates: Partial<UserPreferences>,
): Promise<UserPreferences> {
  const operation = preferencesQueue.then(() => savePreferencesUnsafe(updates));
  preferencesQueue = operation.then(() => undefined, () => undefined);
  return operation;
}

async function savePreferencesUnsafe(updates: Partial<UserPreferences>): Promise<UserPreferences> {
  const current = await getUserPreferences();
  const next: UserPreferences = {
    userName:
      updates.userName !== undefined
        ? updates.userName.trim().slice(0, 50)
        : current.userName,
    appearance:
      updates.appearance !== undefined && isValidAppearance(updates.appearance)
        ? updates.appearance
        : current.appearance,
    unitSystem:
      updates.unitSystem !== undefined && isValidUnitSystem(updates.unitSystem)
        ? updates.unitSystem
        : current.unitSystem,
    waterGoalMl:
      updates.waterGoalMl !== undefined &&
      Number.isFinite(updates.waterGoalMl) &&
      updates.waterGoalMl >= NUTRITION_LIMITS.minWaterGoalMl &&
      updates.waterGoalMl <= NUTRITION_LIMITS.maxWaterGoalMl
        ? Math.round(updates.waterGoalMl)
        : current.waterGoalMl,
  };

  await AsyncStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(next));
  return next;
}
