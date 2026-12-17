import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import {
  __resetAsyncStorage,
  __seedAsyncStorage,
} from "./mocks/async-storage";
import {
  __getScheduledSnapshot,
  __resetNotificationsMock,
  __seedScheduledNotification,
  __setFailNextSchedule,
  __setPermissionState,
} from "./mocks/expo-notifications";
import {
  MACROZONE_REMINDER_SOURCE,
  MACROZONE_WATER_REMINDER_SOURCE,
  REMINDER_IDS_KEY,
  REMINDERS_ENABLED_KEY,
  WATER_REMINDER_IDS_KEY,
  WATER_REMINDER_MODE_KEY,
  cancelMealReminders,
  cancelWaterReminders,
  getVerifiedReminderState,
  getVerifiedWaterReminderState,
  requestPermissions,
  refreshOutdatedReminderBranding,
  scheduleMealReminders,
  scheduleWaterReminders,
} from "@/utils/notifications";

describe("Managed meal notifications", () => {
  beforeEach(() => {
    __resetAsyncStorage();
    __resetNotificationsMock();
  });

  it("schedules OASIS reminders, avoids duplicates, and cancels only OASIS notifications", async () => {
    __seedScheduledNotification({
      identifier: "unrelated-app-reminder",
      content: { title: "Other", body: "Do not cancel me", data: { source: "other" } },
      trigger: null,
    });

    const ids1 = await scheduleMealReminders();
    assert.equal(ids1.length, 2);
    assert.equal(__getScheduledSnapshot().length, 3);
    assert.equal(await getVerifiedReminderState(), true);

    // Calling schedule again must replace OASIS reminders without creating duplicates
    const ids2 = await scheduleMealReminders();
    assert.equal(ids2.length, 2);
    assert.equal(__getScheduledSnapshot().length, 3);

    await cancelMealReminders();
    const remaining = __getScheduledSnapshot();
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0]?.identifier, "unrelated-app-reminder");
    assert.equal(await getVerifiedReminderState(), false);
  });

  it("handles permission denial cleanly", async () => {
    __setPermissionState("denied", "denied");
    const granted = await requestPermissions();
    assert.equal(granted, false);
    assert.equal(await getVerifiedReminderState(), false);
  });

  it("rolls back partial notifications on scheduling failure", async () => {
    __setFailNextSchedule(true);
    await assert.rejects(() => scheduleMealReminders(), /Simulated scheduling failure/);
    assert.equal(__getScheduledSnapshot().length, 0);
    assert.equal(await getVerifiedReminderState(), false);
  });

  it("verifies actual scheduled state when restoring toggle", async () => {
    await scheduleMealReminders();
    assert.equal(await getVerifiedReminderState(), true);

    // Simulate OS clearing scheduled notifications behind the scenes
    __resetNotificationsMock();
    assert.equal(await getVerifiedReminderState(), false);
  });

  it("schedules daily and hourly water reminders independently from meal reminders", async () => {
    await scheduleMealReminders();
    const dailyIds = await scheduleWaterReminders("daily");
    assert.equal(dailyIds.length, 2);
    assert.equal(await getVerifiedWaterReminderState(), "daily");
    // 2 meal + 2 daily water
    assert.equal(__getScheduledSnapshot().length, 4);

    // Switching to hourly replaces only water reminders, keeping meal reminders intact
    const hourlyIds = await scheduleWaterReminders("hourly");
    assert.equal(hourlyIds.length, 1);
    assert.equal(await getVerifiedWaterReminderState(), "hourly");
    assert.equal(__getScheduledSnapshot().length, 3);
    assert.equal(await getVerifiedReminderState(), true);

    // Cancelling water reminders leaves meal reminders intact
    await cancelWaterReminders();
    assert.equal(await getVerifiedWaterReminderState(), "off");
    assert.equal(__getScheduledSnapshot().length, 2);
    assert.equal(await getVerifiedReminderState(), true);
  });

  it("schedules half-hourly water reminders and verifies their cadence", async () => {
    await scheduleMealReminders();
    const ids = await scheduleWaterReminders("half-hourly");

    assert.equal(ids.length, 1);
    assert.equal(await getVerifiedWaterReminderState(), "half-hourly");

    const waterReminder = __getScheduledSnapshot().find(
      (item) => item.identifier === ids[0],
    );
    assert.deepEqual(waterReminder?.trigger, {
      type: "timeInterval",
      seconds: 1800,
      repeats: true,
    });
    assert.equal(
      waterReminder?.content.data?.frequency,
      "half-hourly",
    );
    assert.equal(waterReminder?.content.title, "OASIS Hydration");
    assert.equal(__getScheduledSnapshot().length, 3);
    assert.equal(await getVerifiedReminderState(), true);
  });

  it("refreshes existing scheduled reminders to the OASIS branding", async () => {
    __seedAsyncStorage({
      [REMINDERS_ENABLED_KEY]: "true",
      [REMINDER_IDS_KEY]: JSON.stringify(["old-meal-reminder"]),
      [WATER_REMINDER_MODE_KEY]: "hourly",
      [WATER_REMINDER_IDS_KEY]: JSON.stringify(["old-water-reminder"]),
    });
    __seedScheduledNotification({
      identifier: "old-meal-reminder",
      content: {
        title: "MacroZone",
        body: "Old meal reminder",
        data: { source: MACROZONE_REMINDER_SOURCE, meal: "lunch" },
      },
      trigger: null,
    });
    __seedScheduledNotification({
      identifier: "old-water-reminder",
      content: {
        title: "MacroZone Hydration",
        body: "Old hydration reminder",
        data: { source: MACROZONE_WATER_REMINDER_SOURCE, frequency: "hourly" },
      },
      trigger: null,
    });

    await refreshOutdatedReminderBranding();

    const refreshed = __getScheduledSnapshot();
    assert.equal(refreshed.length, 3);
    assert.equal(
      refreshed.filter((item) => item.content.title === "OASIS").length,
      2,
    );
    assert.equal(
      refreshed.filter((item) => item.content.title === "OASIS Hydration").length,
      1,
    );
    assert.equal(await getVerifiedReminderState(), true);
    assert.equal(await getVerifiedWaterReminderState(), "hourly");
  });

  it("rolls back water reminders on scheduling failure", async () => {
    __setFailNextSchedule(true);
    await assert.rejects(
      () => scheduleWaterReminders("hourly"),
      /Simulated scheduling failure/,
    );
    assert.equal(await getVerifiedWaterReminderState(), "off");
  });
});
