import type { WaterReminderMode } from "@/types/meal";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";

export const REMINDERS_ENABLED_KEY = "remindersEnabled";
export const REMINDER_IDS_KEY = "macrozone_reminder_ids";
export const MACROZONE_REMINDER_SOURCE = "macrozone-meal-reminder";

export const WATER_REMINDER_MODE_KEY = "macrozone_water_reminder_mode";
export const WATER_REMINDER_QUIET_HOURS_KEY = "macrozone_water_reminder_quiet_hours";
export type WaterReminderHours = { startHour: number; endHour: number };
export const DEFAULT_WATER_REMINDER_HOURS: WaterReminderHours = { startHour: 9, endHour: 21 };

export function isValidWaterReminderHours(value: unknown): value is WaterReminderHours {
  if (typeof value !== "object" || value === null) return false;
  const hours = value as Record<string, unknown>;
  return Number.isInteger(hours.startHour) && Number.isInteger(hours.endHour) &&
    (hours.startHour as number) >= 5 && (hours.startHour as number) <= 22 &&
    (hours.endHour as number) >= 6 && (hours.endHour as number) <= 23 &&
    (hours.endHour as number) - (hours.startHour as number) >= 2 &&
    (hours.endHour as number) - (hours.startHour as number) <= 16;
}

export async function getWaterReminderHours(): Promise<WaterReminderHours> {
  const raw = await AsyncStorage.getItem(WATER_REMINDER_QUIET_HOURS_KEY);
  if (!raw) return DEFAULT_WATER_REMINDER_HOURS;
  try { const parsed: unknown = JSON.parse(raw); return isValidWaterReminderHours(parsed) ? parsed : DEFAULT_WATER_REMINDER_HOURS; }
  catch { return DEFAULT_WATER_REMINDER_HOURS; }
}

export async function saveWaterReminderHours(hours: WaterReminderHours): Promise<void> {
  if (!isValidWaterReminderHours(hours)) throw new Error("Water reminder hours must be valid and span 2 to 16 hours.");
  await AsyncStorage.setItem(WATER_REMINDER_QUIET_HOURS_KEY, JSON.stringify(hours));
}
export const WATER_REMINDER_IDS_KEY = "macrozone_water_reminder_ids";
export const MACROZONE_WATER_REMINDER_SOURCE = "macrozone-water-reminder";

function isActiveWaterReminderMode(
  mode: unknown,
): mode is Exclude<WaterReminderMode, "off"> {
  return mode === "daily" || mode === "hourly" || mode === "half-hourly";
}

function getWaterReminderTimes(mode: Exclude<WaterReminderMode, "off">, hours: WaterReminderHours): [number, number][] {
  if (mode === "daily") return [[hours.startHour, 0], [hours.startHour + Math.floor((hours.endHour - hours.startHour) / 2), 0]];
  const stepMinutes = mode === "half-hourly" ? 30 : 60;
  const slotCount = Math.ceil(((hours.endHour - hours.startHour) * 60) / stepMinutes);
  return Array.from({ length: slotCount }, (_, index) => {
    const minuteOfDay = hours.startHour * 60 + index * stepMinutes;
    return [Math.floor(minuteOfDay / 60), minuteOfDay % 60] as [number, number];
  }).filter(([hour, minute]) => hour < hours.endHour || (hour === hours.endHour && minute === 0));
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

async function getStoredIdsByKey(storageKey: string): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return [];
  }
}

async function setStoredIdsByKey(
  storageKey: string,
  ids: string[],
): Promise<void> {
  if (ids.length === 0) {
    await AsyncStorage.removeItem(storageKey);
    return;
  }
  await AsyncStorage.setItem(storageKey, JSON.stringify(ids));
}

async function ensureAndroidNotificationChannel(): Promise<void> {
  if (process.env.EXPO_OS !== "android") return;
  await Notifications.setNotificationChannelAsync("oasis-reminders", {
    name: "OASIS reminders",
    importance: Notifications.AndroidImportance.DEFAULT,
    vibrationPattern: [0, 180, 100, 180],
    lightColor: "#175EA8",
  });
}

export async function requestPermissions(): Promise<boolean> {
  await ensureAndroidNotificationChannel();
  const existing = await Notifications.getPermissionsAsync();
  if (existing.status === "granted") {
    return true;
  }
  const requested = await Notifications.requestPermissionsAsync();
  return requested.status === "granted";
}

export async function cancelMealReminders(): Promise<void> {
  const storedIds = await getStoredIdsByKey(REMINDER_IDS_KEY);
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();

  const macrozoneIds = new Set<string>(storedIds);
  for (const item of scheduled) {
    const source = item.content?.data?.source;
    if (source === MACROZONE_REMINDER_SOURCE) {
      macrozoneIds.add(item.identifier);
    }
  }

  await Promise.all(
    Array.from(macrozoneIds).map((id) =>
      Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined),
    ),
  );

  await setStoredIdsByKey(REMINDER_IDS_KEY, []);
  await AsyncStorage.setItem(REMINDERS_ENABLED_KEY, "false");
}

export async function scheduleMealReminders(): Promise<string[]> {
  await ensureAndroidNotificationChannel();
  // Cancel any existing Macrozone meal reminders first to prevent duplicates
  await cancelMealReminders();

  const createdIds: string[] = [];
  try {
    const lunchId = await Notifications.scheduleNotificationAsync({
      content: {
        title: "OASIS",
        body: "Don't forget to log your lunch!",
        data: { source: MACROZONE_REMINDER_SOURCE, meal: "lunch" },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: 12,
        minute: 0,
        channelId: "oasis-reminders",
      },
    });
    createdIds.push(lunchId);

    const dinnerId = await Notifications.scheduleNotificationAsync({
      content: {
        title: "OASIS",
        body: "Time to log your dinner!",
        data: { source: MACROZONE_REMINDER_SOURCE, meal: "dinner" },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: 18,
        minute: 0,
        channelId: "oasis-reminders",
      },
    });
    createdIds.push(dinnerId);

    await setStoredIdsByKey(REMINDER_IDS_KEY, createdIds);
    await AsyncStorage.setItem(REMINDERS_ENABLED_KEY, "true");
    return createdIds;
  } catch (error) {
    await Promise.all(
      createdIds.map((id) =>
        Notifications.cancelScheduledNotificationAsync(id).catch(
          () => undefined,
        ),
      ),
    );
    await setStoredIdsByKey(REMINDER_IDS_KEY, []);
    await AsyncStorage.setItem(REMINDERS_ENABLED_KEY, "false");
    throw error;
  }
}

export async function getVerifiedReminderState(): Promise<boolean> {
  const [pref, storedIds, scheduled, permissions] = await Promise.all([
    AsyncStorage.getItem(REMINDERS_ENABLED_KEY),
    getStoredIdsByKey(REMINDER_IDS_KEY),
    Notifications.getAllScheduledNotificationsAsync().catch(() => []),
    Notifications.getPermissionsAsync().catch(() => ({
      status: "undetermined",
    })),
  ]);

  if (pref !== "true" || permissions.status !== "granted") {
    if (pref === "true") {
      await AsyncStorage.setItem(REMINDERS_ENABLED_KEY, "false");
    }
    return false;
  }

  const scheduledIds = new Set(scheduled.map((item) => item.identifier));
  const hasTrackedScheduled = storedIds.some((id) => scheduledIds.has(id));
  const hasTaggedScheduled = scheduled.some(
    (item) => item.content?.data?.source === MACROZONE_REMINDER_SOURCE,
  );

  const isActuallyActive = hasTrackedScheduled || hasTaggedScheduled;
  if (!isActuallyActive) {
    await AsyncStorage.setItem(REMINDERS_ENABLED_KEY, "false");
    await setStoredIdsByKey(REMINDER_IDS_KEY, []);
  }
  return isActuallyActive;
}

export async function cancelWaterReminders(): Promise<void> {
  const storedIds = await getStoredIdsByKey(WATER_REMINDER_IDS_KEY);
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();

  const waterIds = new Set<string>(storedIds);
  for (const item of scheduled) {
    const source = item.content?.data?.source;
    if (source === MACROZONE_WATER_REMINDER_SOURCE) {
      waterIds.add(item.identifier);
    }
  }

  await Promise.all(
    Array.from(waterIds).map((id) =>
      Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined),
    ),
  );

  await setStoredIdsByKey(WATER_REMINDER_IDS_KEY, []);
  await AsyncStorage.setItem(WATER_REMINDER_MODE_KEY, "off");
}

export async function scheduleWaterReminders(
  mode: Exclude<WaterReminderMode, "off">,
  quietHours?: WaterReminderHours,
): Promise<string[]> {
  const hours = quietHours ?? await getWaterReminderHours();
  if (!isValidWaterReminderHours(hours)) throw new Error("Water reminder hours must be valid and span 2 to 16 hours.");
  await ensureAndroidNotificationChannel();
  await cancelWaterReminders();

  const createdIds: string[] = [];
  try {
    const times = getWaterReminderTimes(mode, hours);

    for (const [hour, minute] of times) {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: "OASIS Hydration",
          body: mode === "daily" ? (hour === times[0]?.[0] ? "Start hydrating — log a glass of water!" : "Hydration check-in: log a glass of water!") : mode === "hourly" ? "Hourly reminder: take a moment to drink water!" : "Time for a water break — drink a glass!",
          data: { source: MACROZONE_WATER_REMINDER_SOURCE, frequency: mode, hour, minute },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: "oasis-reminders" },
      });
      createdIds.push(id);
    }

    await setStoredIdsByKey(WATER_REMINDER_IDS_KEY, createdIds);
    await AsyncStorage.setItem(WATER_REMINDER_QUIET_HOURS_KEY, JSON.stringify(hours));
    await AsyncStorage.setItem(WATER_REMINDER_MODE_KEY, mode);
    return createdIds;
  } catch (error) {
    await Promise.all(createdIds.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined)));
    await setStoredIdsByKey(WATER_REMINDER_IDS_KEY, []);
    await AsyncStorage.setItem(WATER_REMINDER_MODE_KEY, "off");
    throw error;
  }
}

export async function getVerifiedWaterReminderState(): Promise<WaterReminderMode> {
  const [storedMode, storedIds, scheduled, permissions] = await Promise.all([
    AsyncStorage.getItem(WATER_REMINDER_MODE_KEY),
    getStoredIdsByKey(WATER_REMINDER_IDS_KEY),
    Notifications.getAllScheduledNotificationsAsync().catch(() => []),
    Notifications.getPermissionsAsync().catch(() => ({
      status: "undetermined",
    })),
  ]);

  if (
    (storedMode !== "daily" &&
      storedMode !== "hourly" &&
      storedMode !== "half-hourly") ||
    permissions.status !== "granted"
  ) {
    if (
      storedMode === "daily" ||
      storedMode === "hourly" ||
      storedMode === "half-hourly"
    ) {
      await AsyncStorage.setItem(WATER_REMINDER_MODE_KEY, "off");
    }
    return "off";
  }

  const tracked = scheduled.filter((item) => item.content?.data?.source === MACROZONE_WATER_REMINDER_SOURCE);
  const hours = await getWaterReminderHours();
  const expected = getWaterReminderTimes(storedMode, hours).map(([hour, minute]) => hour * 60 + minute).sort((a, b) => a - b);
  const actual = tracked.map((item) => {
    const trigger = item.trigger;
    if (typeof trigger !== "object" || trigger === null || !("hour" in trigger) || !("minute" in trigger)) return -1;
    return Number(trigger.hour) * 60 + Number(trigger.minute);
  }).sort((a, b) => a - b);
  const reconciled = expected.length === actual.length && expected.every((minute, index) => minute === actual[index]);
  const scheduledIds = new Set(scheduled.map((item) => item.identifier));
  const hasTrackedScheduled = storedIds.some((id) => scheduledIds.has(id));
  if (!reconciled || !hasTrackedScheduled) {
    try { await scheduleWaterReminders(storedMode, hours); return storedMode; }
    catch { await AsyncStorage.setItem(WATER_REMINDER_MODE_KEY, "off"); await setStoredIdsByKey(WATER_REMINDER_IDS_KEY, []); return "off"; }
  }
  return storedMode;
}

export async function refreshOutdatedReminderBranding(): Promise<void> {
  const [scheduled, permissions, mealPreference, storedWaterMode] =
    await Promise.all([
      Notifications.getAllScheduledNotificationsAsync(),
      Notifications.getPermissionsAsync(),
      AsyncStorage.getItem(REMINDERS_ENABLED_KEY),
      AsyncStorage.getItem(WATER_REMINDER_MODE_KEY),
    ]);

  if (permissions.status !== "granted") return;

  const hasOutdatedMealReminder = scheduled.some(
    (item) =>
      item.content?.data?.source === MACROZONE_REMINDER_SOURCE &&
      item.content.title?.startsWith("MacroZone"),
  );
  const outdatedWaterReminders = scheduled.filter(
    (item) =>
      item.content?.data?.source === MACROZONE_WATER_REMINDER_SOURCE &&
      item.content.title?.startsWith("MacroZone"),
  );

  const inferredWaterMode = outdatedWaterReminders[0]?.content.data
    ?.frequency;
  const waterMode = isActiveWaterReminderMode(storedWaterMode)
    ? storedWaterMode
    : isActiveWaterReminderMode(inferredWaterMode)
      ? inferredWaterMode
      : null;

  const refreshTasks: Promise<string[]>[] = [];
  if (hasOutdatedMealReminder && mealPreference === "true") {
    refreshTasks.push(scheduleMealReminders());
  }
  if (outdatedWaterReminders.length > 0 && waterMode) {
    refreshTasks.push(scheduleWaterReminders(waterMode));
  }

  await Promise.all(refreshTasks);
}
