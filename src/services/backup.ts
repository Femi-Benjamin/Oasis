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
type OasisBackup = {
  backupVersion: 1; app: "OASIS"; exportedAt: string; meals: Meal[]; waterEntries: WaterEntry[];
  mealTemplates: MealTemplate[]; goals: NutritionGoals; userPreferences: UserPreferences;
  notifications: { mealRemindersEnabled: boolean; waterReminderMode: WaterReminderMode; quietHours: WaterReminderHours };
};
type RawRecord = Record<string, unknown>;
const record = (value: unknown): value is RawRecord => typeof value === "object" && value !== null && !Array.isArray(value);
const finiteNonnegative = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;

function validateBackup(input: unknown): OasisBackup {
  if (!record(input) || input.app !== "OASIS" || input.backupVersion !== OASIS_BACKUP_VERSION || typeof input.exportedAt !== "string" || Number.isNaN(Date.parse(input.exportedAt))) throw new Error("Unsupported or invalid OASIS backup version.");
  if (!Array.isArray(input.meals) || !Array.isArray(input.waterEntries) || !Array.isArray(input.mealTemplates) || !record(input.goals) || !record(input.userPreferences) || !record(input.notifications)) throw new Error("Backup is missing required data sections.");
  const ids = new Set<string>();
  for (const item of input.meals) {
    if (!record(item) || typeof item.id !== "string" || !item.id || ids.has(item.id) || typeof item.name !== "string" || !item.name.trim() || item.name.length > NUTRITION_LIMITS.maxNameLength || ![item.calories, item.protein, item.carbs, item.fat].every(finiteNonnegative) || !isValidMealCategory(item.category) || typeof item.createdAt !== "string" || Number.isNaN(Date.parse(item.createdAt)) || typeof item.updatedAt !== "string" || Number.isNaN(Date.parse(item.updatedAt)) || (item.notes !== undefined && (typeof item.notes !== "string" || item.notes.length > NUTRITION_LIMITS.maxNotesLength))) throw new Error("Backup contains an invalid meal record.");
    ids.add(item.id);
  }
  for (const item of input.waterEntries) {
    if (!record(item) || typeof item.id !== "string" || !item.id || !finiteNonnegative(item.amountMl) || item.amountMl <= 0 || typeof item.createdAt !== "string" || Number.isNaN(Date.parse(item.createdAt)) || typeof item.dateKey !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(item.dateKey)) throw new Error("Backup contains an invalid water record.");
  }
  for (const item of input.mealTemplates) {
    if (!record(item) || typeof item.id !== "string" || !item.id || typeof item.name !== "string" || !item.name.trim() || ![item.calories, item.protein, item.carbs, item.fat].every(finiteNonnegative) || !isValidMealCategory(item.category) || typeof item.createdAt !== "string" || Number.isNaN(Date.parse(item.createdAt))) throw new Error("Backup contains an invalid meal template.");
  }
  const goals = input.goals;
  if (typeof goals.calories !== "number" || goals.calories < NUTRITION_LIMITS.minGoalCalories || goals.calories > NUTRITION_LIMITS.maxGoalCalories || ![goals.protein, goals.carbs, goals.fat].every((n) => typeof n === "number" && n >= NUTRITION_LIMITS.minGoalMacro && n <= NUTRITION_LIMITS.maxGoalMacro)) throw new Error("Backup contains invalid nutrition goals.");
  const prefs = input.userPreferences;
  if (typeof prefs.userName !== "string" || prefs.userName.length > 50 || !["system", "light", "dark"].includes(String(prefs.appearance)) || !["metric", "imperial"].includes(String(prefs.unitSystem)) || typeof prefs.waterGoalMl !== "number" || prefs.waterGoalMl < NUTRITION_LIMITS.minWaterGoalMl || prefs.waterGoalMl > NUTRITION_LIMITS.maxWaterGoalMl) throw new Error("Backup contains invalid user preferences.");
  const notifications = input.notifications;
  if (typeof notifications.mealRemindersEnabled !== "boolean" || !["off", "daily", "hourly", "half-hourly"].includes(String(notifications.waterReminderMode)) || !isValidWaterReminderHours(notifications.quietHours)) throw new Error("Backup contains invalid reminder settings.");
  return input as OasisBackup;
}

export async function restoreOasisBackup(text: string): Promise<OasisBackup> {
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { throw new Error("The pasted backup is not valid JSON."); }
  const backup = validateBackup(parsed);
  const original = new Map<string, string | null>();
  for (const key of BACKUP_STORAGE_KEYS) original.set(key, await AsyncStorage.getItem(key));
  const oldMeals = await getVerifiedReminderState().catch(() => false);
  const oldWater = await getVerifiedWaterReminderState().catch(() => "off" as const);
  const oldHours = await getWaterReminderHours().catch(() => DEFAULT_WATER_REMINDER_HOURS);
  const values: [string, string][] = [
    [MEALS_STORAGE_KEY, JSON.stringify(backup.meals)], [WATER_ENTRIES_KEY, JSON.stringify(backup.waterEntries)],
    [TEMPLATES_STORAGE_KEY, JSON.stringify(backup.mealTemplates)], [GOALS_STORAGE_KEY, JSON.stringify(backup.goals)],
    [PREFERENCES_STORAGE_KEY, JSON.stringify(backup.userPreferences)], [WATER_REMINDER_QUIET_HOURS_KEY, JSON.stringify(backup.notifications.quietHours)],
  ];
  try {
    for (const [key, value] of values) await AsyncStorage.setItem(key, value);
    if (backup.notifications.mealRemindersEnabled) {
      if (!(await requestPermissions())) throw new Error("Notification permission is required to restore meal reminders.");
      await scheduleMealReminders();
    } else await cancelMealReminders();
    const waterMode = backup.notifications.waterReminderMode;
    if (waterMode === "off") await cancelWaterReminders();
    else {
      if (!(await requestPermissions())) throw new Error("Notification permission is required to restore water reminders.");
      await scheduleWaterReminders(waterMode, backup.notifications.quietHours);
    }
    if (waterMode === "off") await saveWaterReminderHours(backup.notifications.quietHours);
    return backup;
  } catch (error) {
    let rollbackError: unknown;
    for (const [key, value] of original) {
      try { if (value === null) await AsyncStorage.removeItem(key); else await AsyncStorage.setItem(key, value); }
      catch (restoreError) { rollbackError = restoreError; }
    }
    try {
      if (oldMeals) await scheduleMealReminders(); else await cancelMealReminders();
      if (oldWater === "off") await cancelWaterReminders(); else await scheduleWaterReminders(oldWater, oldHours);
    } catch (notificationError) { rollbackError = notificationError; }
    if (rollbackError) throw new Error("Restore failed and rollback could not fully complete. Reopen the app and check your backup and reminder settings.", { cause: rollbackError });
    throw new Error(error instanceof Error ? error.message : "Could not restore backup. Previous data was restored.", { cause: error });
  }
}
