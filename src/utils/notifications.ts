import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";

export const REMINDERS_ENABLED_KEY = "remindersEnabled";
export const REMINDER_IDS_KEY = "macrozone_reminder_ids";
export const MACROZONE_REMINDER_SOURCE = "macrozone-meal-reminder";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

async function getStoredReminderIds(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(REMINDER_IDS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return [];
  }
}

async function setStoredReminderIds(ids: string[]): Promise<void> {
  if (ids.length === 0) {
    await AsyncStorage.removeItem(REMINDER_IDS_KEY);
    return;
  }
  await AsyncStorage.setItem(REMINDER_IDS_KEY, JSON.stringify(ids));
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
  const storedIds = await getStoredReminderIds();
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

  await setStoredReminderIds([]);
  await AsyncStorage.setItem(REMINDERS_ENABLED_KEY, "false");
}

export async function scheduleMealReminders(): Promise<string[]> {
  // Cancel any existing OASIS reminders first to prevent duplicates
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

    await setStoredReminderIds(createdIds);
    await AsyncStorage.setItem(REMINDERS_ENABLED_KEY, "true");
    return createdIds;
  } catch (error) {
    // Roll back any partially scheduled notifications
    await Promise.all(
      createdIds.map((id) =>
        Notifications.cancelScheduledNotificationAsync(id).catch(
          () => undefined,
        ),
      ),
    );
    await setStoredReminderIds([]);
    await AsyncStorage.setItem(REMINDERS_ENABLED_KEY, "false");
    throw error;
  }
}

export async function getVerifiedReminderState(): Promise<boolean> {
  const [pref, storedIds, scheduled, permissions] = await Promise.all([
    AsyncStorage.getItem(REMINDERS_ENABLED_KEY),
    getStoredReminderIds(),
    Notifications.getAllScheduledNotificationsAsync().catch(() => []),
    Notifications.getPermissionsAsync().catch(() => ({ status: "undetermined" })),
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
    await setStoredReminderIds([]);
  }
  return isActuallyActive;
}
