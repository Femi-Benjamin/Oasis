import { PREFERENCES_STORAGE_KEY } from "@/storage/preferences";
import { MEALS_STORAGE_KEY } from "@/storage/meals";
import { WATER_ENTRIES_KEY } from "@/storage/water";
import { TEMPLATES_STORAGE_KEY } from "@/storage/templates";
import { GOALS_STORAGE_KEY } from "@/storage/goals";
import { NUTRITION_LIMITS } from "@/constants/nutrition";
import { isValidMealCategory } from "@/utils/validation";
import {
  DEFAULT_WATER_REMINDER_HOURS, WATER_REMINDER_QUIET_HOURS_KEY,
  REMINDERS_ENABLED_KEY, WATER_REMINDER_MODE_KEY, REMINDER_IDS_KEY, WATER_REMINDER_IDS_KEY,
  getVerifiedReminderState, getVerifiedWaterReminderState, getWaterReminderHours,
  isValidWaterReminderHours, requestPermissions, scheduleMealReminders, scheduleWaterReminders,
  cancelMealReminders, cancelWaterReminders, saveWaterReminderHours,
  type WaterReminderHours,
} from "@/utils/notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Meal, MealTemplate, NutritionGoals, UserPreferences, WaterEntry, WaterReminderMode } from "@/types/meal";

export const OASIS_BACKUP_VERSION = 1;
const BACKUP_STORAGE_KEYS = [MEALS_STORAGE_KEY, WATER_ENTRIES_KEY, TEMPLATES_STORAGE_KEY, GOALS_STORAGE_KEY, PREFERENCES_STORAGE_KEY, WATER_REMINDER_QUIET_HOURS_KEY, REMINDERS_ENABLED_KEY, WATER_REMINDER_MODE_KEY, REMINDER_IDS_KEY, WATER_REMINDER_IDS_KEY];
// Backups made before backupVersion existed contain only goals, meals and water.
// For those, the optional sections are absent and the matching data is left untouched on restore.
export type OasisBackup = {
  backupVersion?: 1; app: "OASIS"; exportedAt: string; meals: Meal[]; waterEntries: WaterEntry[];
  mealTemplates?: MealTemplate[]; goals: NutritionGoals; userPreferences?: UserPreferences;
  notifications?: { mealRemindersEnabled: boolean; waterReminderMode: WaterReminderMode; quietHours: WaterReminderHours };
};
export type RestoreResult = { backup: OasisBackup; warnings: string[] };
type RawRecord = Record<string, unknown>;
const record = (value: unknown): value is RawRecord => typeof value === "object" && value !== null && !Array.isArray(value);
const finiteNonnegative = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;
const withinNutritionLimits = (item: RawRecord): boolean =>
  finiteNonnegative(item.calories) && item.calories <= NUTRITION_LIMITS.maxCalories &&
  [item.protein, item.carbs, item.fat].every((n) => finiteNonnegative(n) && n <= NUTRITION_LIMITS.maxMacroGrams);

function validateBackup(input: unknown): OasisBackup {
  const legacy = record(input) && input.backupVersion === undefined;
  if (!record(input) || input.app !== "OASIS" || (!legacy && input.backupVersion !== OASIS_BACKUP_VERSION) || typeof input.exportedAt !== "string" || Number.isNaN(Date.parse(input.exportedAt))) throw new Error("Unsupported or invalid OASIS backup version.");
  if (!Array.isArray(input.meals) || !Array.isArray(input.waterEntries) || !record(input.goals)) throw new Error("Backup is missing required data sections.");
  if (!legacy && (!Array.isArray(input.mealTemplates) || !record(input.userPreferences) || !record(input.notifications))) throw new Error("Backup is missing required data sections.");
  const ids = new Set<string>();
  for (const item of input.meals) {
    if (!record(item) || typeof item.id !== "string" || !item.id || ids.has(item.id) || typeof item.name !== "string" || !item.name.trim() || item.name.length > NUTRITION_LIMITS.maxNameLength || !withinNutritionLimits(item) || !isValidMealCategory(item.category) || typeof item.createdAt !== "string" || Number.isNaN(Date.parse(item.createdAt)) || typeof item.updatedAt !== "string" || Number.isNaN(Date.parse(item.updatedAt)) || (item.notes !== undefined && (typeof item.notes !== "string" || item.notes.length > NUTRITION_LIMITS.maxNotesLength))) throw new Error("Backup contains an invalid meal record.");
    ids.add(item.id);
  }
  for (const item of input.waterEntries) {
    if (!record(item) || typeof item.id !== "string" || !item.id || !finiteNonnegative(item.amountMl) || item.amountMl <= 0 || item.amountMl > NUTRITION_LIMITS.maxWaterEntryMl || typeof item.createdAt !== "string" || Number.isNaN(Date.parse(item.createdAt)) || typeof item.dateKey !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(item.dateKey)) throw new Error("Backup contains an invalid water record.");
  }
  for (const item of (input.mealTemplates ?? []) as unknown[]) {
    if (!record(item) || typeof item.id !== "string" || !item.id || typeof item.name !== "string" || !item.name.trim() || !withinNutritionLimits(item) || !isValidMealCategory(item.category) || typeof item.createdAt !== "string" || Number.isNaN(Date.parse(item.createdAt))) throw new Error("Backup contains an invalid meal template.");
  }
  const goals = input.goals;
  if (typeof goals.calories !== "number" || goals.calories < NUTRITION_LIMITS.minGoalCalories || goals.calories > NUTRITION_LIMITS.maxGoalCalories || ![goals.protein, goals.carbs, goals.fat].every((n) => typeof n === "number" && n >= NUTRITION_LIMITS.minGoalMacro && n <= NUTRITION_LIMITS.maxGoalMacro)) throw new Error("Backup contains invalid nutrition goals.");
  const prefs = (input.userPreferences ?? { userName: "", appearance: "system", unitSystem: "metric", waterGoalMl: NUTRITION_LIMITS.defaultWaterGoalMl }) as RawRecord;
  if (typeof prefs.userName !== "string" || prefs.userName.length > 50 || !["system", "light", "dark"].includes(String(prefs.appearance)) || !["metric", "imperial"].includes(String(prefs.unitSystem)) || typeof prefs.waterGoalMl !== "number" || prefs.waterGoalMl < NUTRITION_LIMITS.minWaterGoalMl || prefs.waterGoalMl > NUTRITION_LIMITS.maxWaterGoalMl) throw new Error("Backup contains invalid user preferences.");
  const notifications = (input.notifications ?? { mealRemindersEnabled: false, waterReminderMode: "off", quietHours: DEFAULT_WATER_REMINDER_HOURS }) as RawRecord;
  if (typeof notifications.mealRemindersEnabled !== "boolean" || !["off", "daily", "hourly", "half-hourly"].includes(String(notifications.waterReminderMode)) || !isValidWaterReminderHours(notifications.quietHours)) throw new Error("Backup contains invalid reminder settings.");
  return input as OasisBackup;
}

export async function restoreOasisBackup(text: string): Promise<RestoreResult> {
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { throw new Error("The pasted backup is not valid JSON."); }
  const backup = validateBackup(parsed);
  const original = new Map<string, string | null>();
  for (const key of BACKUP_STORAGE_KEYS) original.set(key, await AsyncStorage.getItem(key));
  const oldMeals = await getVerifiedReminderState().catch(() => false);
  const oldWater = await getVerifiedWaterReminderState().catch(() => "off" as const);
  const oldHours = await getWaterReminderHours().catch(() => DEFAULT_WATER_REMINDER_HOURS);
  const warnings: string[] = [];
  const values: [string, string][] = [
    [MEALS_STORAGE_KEY, JSON.stringify(backup.meals)], [WATER_ENTRIES_KEY, JSON.stringify(backup.waterEntries)],
    [GOALS_STORAGE_KEY, JSON.stringify(backup.goals)],
  ];
  if (backup.mealTemplates) values.push([TEMPLATES_STORAGE_KEY, JSON.stringify(backup.mealTemplates)]);
  if (backup.userPreferences) values.push([PREFERENCES_STORAGE_KEY, JSON.stringify(backup.userPreferences)]);
  if (backup.notifications) values.push([WATER_REMINDER_QUIET_HOURS_KEY, JSON.stringify(backup.notifications.quietHours)]);
  try {
    for (const [key, value] of values) await AsyncStorage.setItem(key, value);
    const notifications = backup.notifications;
    if (notifications) {
      const wantsReminders = notifications.mealRemindersEnabled || notifications.waterReminderMode !== "off";
      // A denied permission must not block restoring the user's data: restore it and leave reminders off.
      const canNotify = wantsReminders ? await requestPermissions() : true;
      if (!canNotify) warnings.push("Notification permission was denied, so reminders were left off. Turn them on again in Profile.");
      if (notifications.mealRemindersEnabled && canNotify) await scheduleMealReminders(); else await cancelMealReminders();
      const waterMode = notifications.waterReminderMode;
      if (waterMode !== "off" && canNotify) await scheduleWaterReminders(waterMode, notifications.quietHours);
      else { await cancelWaterReminders(); await saveWaterReminderHours(notifications.quietHours); }
    }
    return { backup, warnings };
  } catch (error) {
    let rollbackError: unknown;
    for (const [key, value] of original) {
      try { if (value === null) await AsyncStorage.removeItem(key); else await AsyncStorage.setItem(key, value); }
      catch (restoreError) { rollbackError = restoreError; }
    }
    try {
      if (backup.notifications) {
        if (oldMeals) await scheduleMealReminders(); else await cancelMealReminders();
        if (oldWater === "off") await cancelWaterReminders(); else await scheduleWaterReminders(oldWater, oldHours);
      }
    } catch (notificationError) { rollbackError = notificationError; }
    if (rollbackError) throw new Error("Restore failed and rollback could not fully complete. Reopen the app and check your backup and reminder settings.", { cause: rollbackError });
    throw new Error(error instanceof Error ? error.message : "Could not restore backup. Previous data was restored.", { cause: error });
  }
}
