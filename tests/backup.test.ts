import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { __getAsyncStorageSnapshot, __resetAsyncStorage, __seedAsyncStorage } from "./mocks/async-storage";
import { __resetNotificationsMock, __setFailNextSchedule } from "./mocks/expo-notifications";
import { MEALS_STORAGE_KEY } from "@/storage/meals";
import { restoreOasisBackup } from "@/services/backup";

const validBackup = (overrides: Record<string, unknown> = {}) => ({
  backupVersion: 1, app: "OASIS", exportedAt: "2026-12-18T10:00:00.000Z",
  meals: [{ id: "backup-meal", name: "Soup", calories: 100, protein: 4, carbs: 12, fat: 2, category: "lunch", createdAt: "2026-12-17T12:00:00.000Z", updatedAt: "2026-12-17T12:00:00.000Z" }],
  waterEntries: [], mealTemplates: [], goals: { calories: 2000, protein: 150, carbs: 250, fat: 70 },
  userPreferences: { userName: "Ari", appearance: "system", unitSystem: "metric", waterGoalMl: 2000 },
  notifications: { mealRemindersEnabled: false, waterReminderMode: "off", quietHours: { startHour: 9, endHour: 21 } },
  ...overrides,
});

describe("OASIS JSON backup restore", () => {
  beforeEach(() => { __resetAsyncStorage(); __resetNotificationsMock(); });
  it("validates and replaces stored app data after confirmation is handled by the caller", async () => {
    __seedAsyncStorage({ [MEALS_STORAGE_KEY]: JSON.stringify([{ id: "old" }]) });
    await restoreOasisBackup(JSON.stringify(validBackup()));
    const stored = __getAsyncStorageSnapshot();
    assert.equal(JSON.parse(stored[MEALS_STORAGE_KEY]!)[0].id, "backup-meal");
    assert.equal(JSON.parse(stored["macrozone_user_preferences"]!).userName, "Ari");
  });
  it("rejects an unsupported version without changing existing data", async () => {
    const original = JSON.stringify([{ id: "keep-me" }]);
    __seedAsyncStorage({ [MEALS_STORAGE_KEY]: original });
    await assert.rejects(() => restoreOasisBackup(JSON.stringify(validBackup({ backupVersion: 99 }))), /version/i);
    assert.equal(__getAsyncStorageSnapshot()[MEALS_STORAGE_KEY], original);
  });
  it("rolls stored data back when restoring reminders fails", async () => {
    const original = JSON.stringify([{ id: "keep-me" }]);
    __seedAsyncStorage({ [MEALS_STORAGE_KEY]: original });
    __setFailNextSchedule(true);
    await assert.rejects(() => restoreOasisBackup(JSON.stringify(validBackup({ notifications: { mealRemindersEnabled: false, waterReminderMode: "hourly", quietHours: { startHour: 9, endHour: 21 } } }))), /Simulated scheduling failure/i);
    assert.equal(__getAsyncStorageSnapshot()[MEALS_STORAGE_KEY], original);
  });
});
