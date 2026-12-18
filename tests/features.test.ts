import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { __resetAsyncStorage } from "./mocks/async-storage";
import {
  calculateDailySummary,
  calculateStreakStats,
  calculateTrendWindow,
  generateNutritionInsights,
  getMostFrequentMeals,
} from "@/services/nutrition";
import {
  addMeal,
  duplicateMeal,
  getFavoriteMeals,
  getMeals,
  toggleMealFavorite,
} from "@/storage/meals";
import {
  DEFAULT_USER_PREFERENCES,
  getUserPreferences,
  saveUserPreferences,
} from "@/storage/preferences";
import {
  deleteMealTemplate,
  getMealTemplates,
  saveMealTemplate,
} from "@/storage/templates";
import {
  addWaterEntry,
  clearAllWaterEntries,
  deleteWaterEntry,
  getDailyWaterTotalMl,
  getWaterEntriesByDate,
} from "@/storage/water";

describe("Water tracking storage", () => {
  beforeEach(() => {
    __resetAsyncStorage();
  });

  it("logs, sums, undoes, and clears water entries by local date", async () => {
    const today = new Date(2026, 11, 15, 10, 0, 0);
    const yesterday = new Date(2026, 11, 14, 15, 0, 0);

    const e1 = await addWaterEntry(250, today);
    await addWaterEntry(500, today);
    await addWaterEntry(300, yesterday);

    assert.equal(await getDailyWaterTotalMl(today), 750);
    assert.equal(await getDailyWaterTotalMl(yesterday), 300);
    assert.equal((await getWaterEntriesByDate(today)).length, 2);

    assert.equal(await deleteWaterEntry(e1.id), true);
    assert.equal(await getDailyWaterTotalMl(today), 500);

    await clearAllWaterEntries();
    assert.equal(await getDailyWaterTotalMl(today), 0);
  });
});

describe("Meal favourites, duplication, and templates", () => {
  beforeEach(() => {
    __resetAsyncStorage();
  });

  it("toggles favourites, deduplicates favourite list, and duplicates meals", async () => {
    const m1 = await addMeal({
      name: "Protein Smoothie",
      calories: 320,
      protein: 30,
      carbs: 35,
      fat: 6,
      category: "breakfast",
    });

    const toggled = await toggleMealFavorite(m1.id);
    assert.equal(toggled.isFavorite, true);

    const dup = await duplicateMeal(m1.id);
    const historicalCopy = await duplicateMeal(m1.id, new Date("2026-12-14T09:00:00.000Z"));
    assert.equal(new Date(historicalCopy.createdAt).toISOString(), "2026-12-14T09:00:00.000Z");
    assert.notEqual(dup.id, m1.id);
    assert.equal(dup.name, "Protein Smoothie");

    assert.equal((await getMeals()).length, 3);
    assert.equal((await getFavoriteMeals()).length, 1);
  });

  it("saves, retrieves, and deletes meal templates", async () => {
    const tpl = await saveMealTemplate({
      name: "Chicken Rice Bowl",
      calories: 550,
      protein: 45,
      carbs: 60,
      fat: 12,
      category: "lunch",
      notes: "200g chicken breast",
    });

    const list = await getMealTemplates();
    assert.equal(list.length, 1);
    assert.equal(list[0]?.name, "Chicken Rice Bowl");

    assert.equal(await deleteMealTemplate(tpl.id), true);
    assert.equal((await getMealTemplates()).length, 0);
  });
});

describe("User preferences and appearance persistence", () => {
  beforeEach(() => {
    __resetAsyncStorage();
  });

  it("returns defaults and persists appearance, name, unitSystem, and water goal", async () => {
    assert.deepEqual(await getUserPreferences(), DEFAULT_USER_PREFERENCES);

    const updated = await saveUserPreferences({
      userName: "  Alex  ",
      appearance: "dark",
      unitSystem: "imperial",
      waterGoalMl: 3000,
    });

    assert.deepEqual(updated, {
      userName: "Alex",
      appearance: "dark",
      unitSystem: "imperial",
      waterGoalMl: 3000,
    });
    assert.deepEqual(await getUserPreferences(), updated);
  });
});

describe("Streaks, trends, frequent meals, and insights", () => {
  beforeEach(() => {
    __resetAsyncStorage();
  });

  it("calculates streaks, trend windows, frequent meals, and insights from real meals", async () => {
    const d1 = new Date(2026, 11, 13, 12, 0, 0);
    const d2 = new Date(2026, 11, 14, 12, 0, 0);
    const d3 = new Date(2026, 11, 15, 12, 0, 0);

    await addMeal({
      name: "Oatmeal",
      calories: 350,
      protein: 15,
      carbs: 55,
      fat: 7,
      category: "breakfast",
      createdAt: d1.toISOString(),
    });
    await addMeal({
      name: "Oatmeal",
      calories: 350,
      protein: 15,
      carbs: 55,
      fat: 7,
      category: "breakfast",
      createdAt: d2.toISOString(),
    });
    await addMeal({
      name: "Salmon Bowl",
      calories: 650,
      protein: 45,
      carbs: 50,
      fat: 25,
      category: "dinner",
      createdAt: d3.toISOString(),
    });

    const meals = await getMeals();
    const streak = calculateStreakStats(meals, d3);
    assert.equal(streak.currentStreak, 3);
    assert.equal(streak.longestStreak, 3);
    assert.equal(streak.loggedDaysLast7, 3);

    const goals = { calories: 2000, protein: 150, carbs: 250, fat: 65 };
    const trend = calculateTrendWindow(meals, goals, 7, d3);
    assert.equal(trend.length, 7);
    assert.equal(trend[6]?.totals.calories, 650);

    const frequent = getMostFrequentMeals(meals, 3);
    assert.equal(frequent[0]?.name, "Oatmeal");
    assert.equal(frequent[0]?.count, 2);

    const todaySummary = calculateDailySummary(meals, d3);
    const insights = generateNutritionInsights(
      todaySummary,
      goals,
      2500,
      2500,
      streak,
    );
    assert.ok(insights.length >= 2);
  });
});
