import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import {
  __getAsyncStorageSnapshot,
  __resetAsyncStorage,
  __seedAsyncStorage,
} from "./mocks/async-storage";
import { __resetNotificationsMock } from "./mocks/expo-notifications";
import {
  MEALS_STORAGE_KEY,
  addMeal,
  getMeals,
  inspectStoredMeals,
  repairStoredMeals,
} from "@/storage/meals";
import { addWaterEntry } from "@/storage/water";
import { saveMealTemplate } from "@/storage/templates";
import { restoreOasisBackup } from "@/services/backup";
import { parseNutritionNumber, sanitizeNumericInput } from "@/utils/validation";

const meal = (overrides: Record<string, unknown> = {}) => ({
  id: "m1", name: "Soup", calories: 100, protein: 4, carbs: 12, fat: 2, category: "lunch",
  createdAt: "2026-12-17T12:00:00.000Z", updatedAt: "2026-12-17T12:00:00.000Z", ...overrides,
});
const v1Backup = (overrides: Record<string, unknown> = {}) => ({
  backupVersion: 1, app: "OASIS", exportedAt: "2026-12-18T10:00:00.000Z",
  meals: [meal()], waterEntries: [], mealTemplates: [],
  goals: { calories: 2000, protein: 150, carbs: 250, fat: 70 },
  userPreferences: { userName: "Ari", appearance: "system", unitSystem: "metric", waterGoalMl: 2000 },
  notifications: { mealRemindersEnabled: false, waterReminderMode: "off", quietHours: { startHour: 9, endHour: 21 } },
  ...overrides,
});

describe("Stored meal inspection and repair", () => {
  beforeEach(() => { __resetAsyncStorage(); __resetNotificationsMock(); });

  it("reports unreadable and partly malformed storage without changing it", async () => {
    __seedAsyncStorage({ [MEALS_STORAGE_KEY]: "{not-json" });
    assert.equal((await inspectStoredMeals()).state, "unreadable");
    __seedAsyncStorage({ [MEALS_STORAGE_KEY]: JSON.stringify([meal(), { id: "bad", name: "X", calories: "1" }]) });
    const status = await inspectStoredMeals();
    assert.deepEqual([status.state, status.validCount, status.malformedCount], ["malformed", 1, 1]);
  });

  it("repair keeps readable meals, quarantines the original, and unblocks writes", async () => {
    const original = JSON.stringify([meal(), { id: "bad", name: "X", calories: "1" }]);
    __seedAsyncStorage({ [MEALS_STORAGE_KEY]: original });
    await assert.rejects(() => addMeal({ name: "N", calories: 1, protein: 0, carbs: 0, fat: 0, category: "lunch" }), /Repair Stored Meals/);
    const result = await repairStoredMeals();
    assert.deepEqual([result.kept, result.discarded], [1, 1]);
    const snapshot = __getAsyncStorageSnapshot();
    assert.ok(Object.entries(snapshot).some(([k, v]) => k.startsWith("macrozone_meals_quarantine_") && v === original));
    await addMeal({ name: "N", calories: 1, protein: 0, carbs: 0, fat: 0, category: "lunch" });
    assert.equal((await getMeals()).length, 2);
  });

  it("repair of unparsable data sets it aside and clears the key", async () => {
    __seedAsyncStorage({ [MEALS_STORAGE_KEY]: "{not-json" });
    const result = await repairStoredMeals();
    assert.equal(result.unreadable, true);
    assert.equal(__getAsyncStorageSnapshot()[MEALS_STORAGE_KEY], undefined);
  });
});

describe("Water and template validation", () => {
  beforeEach(() => { __resetAsyncStorage(); });
  it("rejects water amounts that round to zero", async () => {
    await assert.rejects(() => addWaterEntry(0.4), /positive/i);
    await assert.rejects(() => addWaterEntry(0.49), /positive/i);
    assert.equal((await addWaterEntry(0.5)).amountMl, 1);
  });
  it("rejects invalid template numbers and categories", async () => {
    const base = { name: "T", calories: 100, protein: 1, carbs: 1, fat: 1, category: "lunch" as const };
    await assert.rejects(() => saveMealTemplate({ ...base, calories: -1 }), /calories/i);
    await assert.rejects(() => saveMealTemplate({ ...base, protein: Number.NaN }), /protein/i);
    await assert.rejects(() => saveMealTemplate({ ...base, fat: 1e9 }), /fat/i);
    await assert.rejects(() => saveMealTemplate({ ...base, category: "bogus" as never }), /category/i);
    assert.equal((await saveMealTemplate(base)).name, "T");
  });
});

describe("Decimal input with thousands separators", () => {
  it("treats the last mark as the decimal when both appear", () => {
    assert.equal(parseNutritionNumber(sanitizeNumericInput("1.234,5")), 1234.5);
    assert.equal(parseNutritionNumber(sanitizeNumericInput("1,234.5")), 1234.5);
    assert.equal(parseNutritionNumber("1.234,5"), 1234.5);
  });
  it("keeps existing single-mark behaviour", () => {
    assert.equal(parseNutritionNumber("1,5"), 1.5);
    assert.equal(parseNutritionNumber("1.5"), 1.5);
    assert.equal(parseNutritionNumber("1.5.5"), null);
  });
});

describe("Backup restore edge cases", () => {
  beforeEach(() => { __resetAsyncStorage(); __resetNotificationsMock(); });
  it("rejects meals above nutrition limits", async () => {
    await assert.rejects(() => restoreOasisBackup(JSON.stringify(v1Backup({ meals: [meal({ calories: 9e15 })] }))), /invalid meal/i);
  });
  it("restores a pre-versioning backup and leaves preferences alone", async () => {
    __seedAsyncStorage({ macrozone_user_preferences: JSON.stringify({ userName: "Keep" }) });
    const legacy = { exportedAt: "2026-12-01T10:00:00.000Z", app: "OASIS", goals: { calories: 1800, protein: 120, carbs: 200, fat: 60 }, meals: [meal()], waterEntries: [] };
    const { backup, warnings } = await restoreOasisBackup(JSON.stringify(legacy));
    assert.equal(backup.meals.length, 1);
    assert.deepEqual(warnings, []);
    const snap = __getAsyncStorageSnapshot();
    assert.equal(JSON.parse(snap[MEALS_STORAGE_KEY]!)[0].id, "m1");
    assert.equal(JSON.parse(snap["macrozone_user_preferences"]!).userName, "Keep");
  });
});
