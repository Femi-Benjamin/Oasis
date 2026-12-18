import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import {
  __getAsyncStorageSnapshot,
  __resetAsyncStorage,
  __seedAsyncStorage,
} from "./mocks/async-storage";
import {
  DEFAULT_NUTRITION_GOALS,
} from "@/constants/nutrition";
import {
  GOALS_STORAGE_KEY,
  getNutritionGoals,
  resetNutritionGoals,
  saveNutritionGoals,
} from "@/storage/goals";
import {
  MEALS_STORAGE_KEY,
  addMeal,
  clearAllMeals,
  deleteMeal,
  getHistoricalMeals,
  getMealById,
  getMeals,
  getMealsByDate,
  updateMeal,
} from "@/storage/meals";

describe("Meal storage and migration", () => {
  beforeEach(() => {
    __resetAsyncStorage();
  });

  it("creates, retrieves, edits, and deletes meals", async () => {
    const created = await addMeal({
      name: "  Oatmeal with Berries  ",
      calories: 320.5,
      protein: 12.3,
      carbs: 54.2,
      fat: 6.1,
      category: "breakfast",
    });

    assert.equal(created.name, "Oatmeal with Berries");
    assert.equal(created.calories, 320.5);
    assert.equal(created.category, "breakfast");
    assert.ok(created.id);
    assert.ok(created.createdAt);
    assert.equal(created.createdAt, created.updatedAt);

    const fetched = await getMealById(created.id);
    assert.deepEqual(fetched, created);

    const updated = await updateMeal(created.id, {
      name: "Oatmeal & Protein",
      calories: 420,
      protein: 32,
    });
    assert.equal(updated.name, "Oatmeal & Protein");
    assert.equal(updated.calories, 420);
    assert.equal(updated.protein, 32);
    assert.equal(updated.carbs, 54.2);
    assert.equal(updated.createdAt, created.createdAt);

    const cleared = await updateMeal(created.id, { notes: "" });
    assert.equal(cleared.notes, undefined);
    assert.equal(cleared.name, "Oatmeal & Protein");

    const deleted = await deleteMeal(created.id);
    assert.equal(deleted, true);
    assert.equal(await getMealById(created.id), null);
    assert.deepEqual(await getMeals(), []);
  });

  it("rejects invalid meal inputs on create and update", async () => {
    await assert.rejects(
      () =>
        addMeal({
          name: "   ",
          calories: 200,
          protein: 10,
          carbs: 20,
          fat: 5,
          category: "lunch",
        }),
      /empty/i,
    );

    await assert.rejects(
      () =>
        addMeal({
          name: "Salad",
          calories: -50,
          protein: 10,
          carbs: 20,
          fat: 5,
          category: "lunch",
        }),
      /non-negative/i,
    );

    const meal = await addMeal({
      name: "Salad",
      calories: 250,
      protein: 15,
      carbs: 20,
      fat: 10,
      category: "lunch",
    });

    await assert.rejects(
      () => updateMeal(meal.id, { protein: -1 }),
      /non-negative/i,
    );

    await assert.rejects(
      () => updateMeal("non-existent-id", { name: "Updated" }),
      /not found/i,
    );
  });

  it("migrates legacy meals without discarding records", async () => {
    const legacyEpoch = new Date(2025, 4, 10, 13, 30, 0).getTime();
    __seedAsyncStorage({
      [MEALS_STORAGE_KEY]: JSON.stringify([
        {
          id: `${legacyEpoch}-abc123`,
          name: "Legacy Chicken",
          calories: 500,
          protein: 45,
          carbs: 10,
          fat: 20,
        },
        {
          name: "Legacy No ID",
          calories: 200,
          protein: 5,
          carbs: 30,
          fat: 4,
        },
      ]),
    });

    const meals = await getMeals();
    assert.equal(meals.length, 2);

    const chicken = meals.find((m) => m.name === "Legacy Chicken");
    assert.ok(chicken);
    assert.equal(chicken!.category, "snacks");
    assert.equal(
      new Date(chicken!.createdAt).getTime(),
      legacyEpoch,
    );

    const noId = meals.find((m) => m.name === "Legacy No ID");
    assert.ok(noId);
    assert.ok(noId!.id.length > 0);
    assert.equal(noId!.category, "snacks");

    // Verify migration persisted cleanly
    const persisted = JSON.parse(
      __getAsyncStorageSnapshot()[MEALS_STORAGE_KEY],
    ) as unknown[];
    assert.equal(persisted.length, 2);
  });

  it("handles malformed JSON and partially corrupted arrays without losing valid meals", async () => {
    __seedAsyncStorage({
      [MEALS_STORAGE_KEY]: "{not-valid-json",
    });
    assert.deepEqual(await getMeals(), []);
    // Must not overwrite the raw storage on parse error
    assert.equal(
      __getAsyncStorageSnapshot()[MEALS_STORAGE_KEY],
      "{not-valid-json",
    );

    __seedAsyncStorage({
      [MEALS_STORAGE_KEY]: JSON.stringify([
        {
          id: "valid-1",
          name: "Valid Meal",
          calories: 300,
          protein: 20,
          carbs: 30,
          fat: 10,
          category: "lunch",
          createdAt: "2026-12-15T12:00:00.000Z",
          updatedAt: "2026-12-15T12:00:00.000Z",
        },
        {
          id: "corrupt-1",
          name: "Negative Calories",
          calories: -100,
          protein: 0,
          carbs: 0,
          fat: 0,
        },
        "not-an-object",
      ]),
    });

    const meals = await getMeals();
    assert.equal(meals.length, 1);
    assert.equal(meals[0]?.name, "Valid Meal");
  });

  it("prevents concurrent addMeal calls from losing records", async () => {
    await Promise.all(
      Array.from({ length: 10 }, (_, idx) =>
        addMeal({
          name: `Concurrent Meal ${idx}`,
          calories: 100 + idx,
          protein: 10,
          carbs: 10,
          fat: 5,
          category: "snacks",
        }),
      ),
    );

    const meals = await getMeals();
    assert.equal(meals.length, 10);
  });

  it("filters meals by date and historical dates, and clears all", async () => {
    const today = new Date(2026, 11, 15, 12, 0, 0);
    const yesterday = new Date(2026, 11, 14, 18, 0, 0);

    await addMeal({
      name: "Today Lunch",
      calories: 500,
      protein: 35,
      carbs: 40,
      fat: 15,
      category: "lunch",
      createdAt: today.toISOString(),
    });

    await addMeal({
      name: "Yesterday Dinner",
      calories: 700,
      protein: 45,
      carbs: 60,
      fat: 25,
      category: "dinner",
      createdAt: yesterday.toISOString(),
    });

    const todayMeals = await getMealsByDate(today);
    assert.equal(todayMeals.length, 1);
    assert.equal(todayMeals[0]?.name, "Today Lunch");

    const historical = await getHistoricalMeals(today);
    assert.equal(historical.length, 1);
    assert.equal(historical[0]?.name, "Yesterday Dinner");

    await clearAllMeals();
    assert.deepEqual(await getMeals(), []);
  });
});

describe("Nutrition goals storage", () => {
  beforeEach(() => {
    __resetAsyncStorage();
  });

  it("returns defaults when unset or corrupted, and saves/resets custom goals", async () => {
    assert.deepEqual(await getNutritionGoals(), DEFAULT_NUTRITION_GOALS);

    __seedAsyncStorage({
      [GOALS_STORAGE_KEY]: JSON.stringify({ calories: -10, protein: "bad" }),
    });
    assert.deepEqual(await getNutritionGoals(), DEFAULT_NUTRITION_GOALS);

    const custom = await saveNutritionGoals({
      calories: 2400,
      protein: 180,
      carbs: 260,
      fat: 70,
    });
    assert.deepEqual(custom, {
      calories: 2400,
      protein: 180,
      carbs: 260,
      fat: 70,
    });
    assert.deepEqual(await getNutritionGoals(), custom);

    const reset = await resetNutritionGoals();
    assert.deepEqual(reset, DEFAULT_NUTRITION_GOALS);
    assert.deepEqual(await getNutritionGoals(), DEFAULT_NUTRITION_GOALS);
  });
});

describe("Meal storage write protection", () => {
  beforeEach(() => __resetAsyncStorage());

  it("refuses writes while malformed JSON is stored and preserves the original blob", async () => {
    const original = "{bad json";
    __seedAsyncStorage({ [MEALS_STORAGE_KEY]: original });
    await assert.rejects(() => addMeal({ name: "New", calories: 1, protein: 0, carbs: 0, fat: 0, category: "lunch" }), /unreadable/i);
    await assert.rejects(() => deleteMeal("anything"), /unreadable/i);
    assert.equal(__getAsyncStorageSnapshot()[MEALS_STORAGE_KEY], original);
  });

  it("refuses mutation when one record is malformed and keeps legacy IDs stable across reads", async () => {
    __seedAsyncStorage({ [MEALS_STORAGE_KEY]: JSON.stringify([{ name: "Legacy", calories: 10, protein: 1, carbs: 2, fat: 1 }, { id: "bad", name: "Broken", calories: -1, protein: 0, carbs: 0, fat: 0 }]) });
    const first = await getMeals();
    const second = await getMeals();
    assert.equal(first[0]?.id, second[0]?.id);
    await assert.rejects(() => addMeal({ name: "New", calories: 1, protein: 0, carbs: 0, fat: 0, category: "lunch" }), /malformed/i);
    assert.equal(JSON.parse(__getAsyncStorageSnapshot()[MEALS_STORAGE_KEY]!).length, 2);
  });
});
