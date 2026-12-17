import type { WaterReminderMode } from "@/types/meal";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";

export const REMINDERS_ENABLED_KEY = "remindersEnabled";
export const REMINDER_IDS_KEY = "macrozone_reminder_ids";
export const MACROZONE_REMINDER_SOURCE = "macrozone-meal-reminder";

export const WATER_REMINDER_MODE_KEY = "macrozone_water_reminder_mode";
export const WATER_REMINDER_IDS_KEY = "macrozone_water_reminder_ids";
export const MACROZONE_WATER_REMINDER_SOURCE = "macrozone-water-reminder";

function isActiveWaterReminderMode(
  mode: unknown,
): mode is Exclude<WaterReminderMode, "off"> {
  return mode === "daily" || mode === "hourly" || mode === "half-hourly";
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

export async function requestPermissions(): Promise<boolean> {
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
): Promise<string[]> {
  await cancelWaterReminders();

  const createdIds: string[] = [];
  try {
    if (mode === "daily") {
      const morningId = await Notifications.scheduleNotificationAsync({
        content: {
          title: "OASIS Hydration",
          body: "Start hydrating — log a glass of water!",
          data: {
            source: MACROZONE_WATER_REMINDER_SOURCE,
            frequency: "daily",
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: 10,
          minute: 0,
        },
      });
      createdIds.push(morningId);

      const afternoonId = await Notifications.scheduleNotificationAsync({
        content: {
          title: "OASIS Hydration",
          body: "Afternoon check-in: time to drink some water!",
          data: {
            source: MACROZONE_WATER_REMINDER_SOURCE,
            frequency: "daily",
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: 16,
          minute: 0,
        },
      });
      createdIds.push(afternoonId);
    } else if (mode === "hourly") {
      const hourlyId = await Notifications.scheduleNotificationAsync({
        content: {
          title: "OASIS Hydration",
          body: "Hourly reminder: take a moment to drink water!",
          data: {
            source: MACROZONE_WATER_REMINDER_SOURCE,
            frequency: "hourly",
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: 3600,
          repeats: true,
        },
      });
      createdIds.push(hourlyId);
    } else {
      const halfHourlyId = await Notifications.scheduleNotificationAsync({
        content: {
          title: "OASIS Hydration",
          body: "Time for a water break — drink a glass!",
          data: {
            source: MACROZONE_WATER_REMINDER_SOURCE,
            frequency: "half-hourly",
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: 1800,
          repeats: true,
        },
      });
      createdIds.push(halfHourlyId);
    }

    await setStoredIdsByKey(WATER_REMINDER_IDS_KEY, createdIds);
    await AsyncStorage.setItem(WATER_REMINDER_MODE_KEY, mode);
    return createdIds;
  } catch (error) {
    await Promise.all(
      createdIds.map((id) =>
        Notifications.cancelScheduledNotificationAsync(id).catch(
          () => undefined,
        ),
      ),
    );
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

  const scheduledIds = new Set(scheduled.map((item) => item.identifier));
  const hasTrackedScheduled = storedIds.some((id) => scheduledIds.has(id));
  const hasTaggedScheduled = scheduled.some(
    (item) => item.content?.data?.source === MACROZONE_WATER_REMINDER_SOURCE,
  );

  if (!hasTrackedScheduled && !hasTaggedScheduled) {
    await AsyncStorage.setItem(WATER_REMINDER_MODE_KEY, "off");
    await setStoredIdsByKey(WATER_REMINDER_IDS_KEY, []);
    return "off";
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
