import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calculateDailySummary,
  calculateHistoricalDailySummaries,
  calculateNutritionTotals,
  calculateRemainingTargets,
  formatDailySummaryText,
  getLocalDateKey,
} from "@/services/nutrition";
import type { Meal } from "@/types/meal";
import {
  parseNutritionNumber,
  sanitizeNumericInput,
  validateGoalsFormInput,
  validateMealFormInput,
} from "@/utils/validation";

function makeMeal(overrides: Partial<Meal> = {}): Meal {
  return {
    id: overrides.id ?? "meal-1",
    name: overrides.name ?? "Test Meal",
    calories: overrides.calories ?? 400,
    protein: overrides.protein ?? 30,
    carbs: overrides.carbs ?? 40,
    fat: overrides.fat ?? 10,
    category: overrides.category ?? "lunch",
    createdAt: overrides.createdAt ?? new Date(2026, 11, 15, 12, 0, 0).toISOString(),
    updatedAt: overrides.updatedAt ?? new Date(2026, 11, 15, 12, 0, 0).toISOString(),
  };
}

describe("Daily and historical nutrition calculations", () => {
  it("handles empty meal collections", () => {
    const reference = new Date(2026, 11, 15, 10, 0, 0);
    const summary = calculateDailySummary([], reference);
    assert.equal(summary.dateKey, "2026-12-15");
    assert.equal(summary.mealCount, 0);
    assert.deepEqual(summary.totals, {
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
    });
    assert.deepEqual(calculateHistoricalDailySummaries([]), []);
  });

  it("calculates today's totals without summing previous days", () => {
    const todayRef = new Date(2026, 11, 15, 14, 0, 0);
    const meals: Meal[] = [
      makeMeal({
        id: "m1",
        name: "Breakfast",
        calories: 350.2,
        protein: 20.1,
        carbs: 45.2,
        fat: 8.4,
        category: "breakfast",
        createdAt: new Date(2026, 11, 15, 8, 30, 0).toISOString(),
      }),
      makeMeal({
        id: "m2",
        name: "Lunch",
        calories: 550.3,
        protein: 40.2,
        carbs: 50.1,
        fat: 18.2,
        category: "lunch",
        createdAt: new Date(2026, 11, 15, 13, 0, 0).toISOString(),
      }),
      makeMeal({
        id: "m3",
        name: "Yesterday Dinner",
        calories: 900,
        protein: 60,
        carbs: 80,
        fat: 30,
        category: "dinner",
        createdAt: new Date(2026, 11, 14, 19, 0, 0).toISOString(),
      }),
    ];

    const summary = calculateDailySummary(meals, todayRef);
    assert.equal(summary.mealCount, 2);
    assert.deepEqual(summary.totals, {
      calories: 900.5,
      protein: 60.3,
      carbs: 95.3,
      fat: 26.6,
    });

    const historical = calculateHistoricalDailySummaries(meals);
    assert.equal(historical.length, 2);
    assert.equal(historical[0]?.dateKey, "2026-12-15");
    assert.equal(historical[1]?.dateKey, "2026-12-14");
    assert.equal(historical[1]?.totals.calories, 900);
  });

  it("respects local midnight date boundaries", () => {
    const beforeMidnight = new Date(2026, 11, 14, 23, 59, 59);
    const afterMidnight = new Date(2026, 11, 15, 0, 0, 1);

    assert.equal(getLocalDateKey(beforeMidnight), "2026-12-14");
    assert.equal(getLocalDateKey(afterMidnight), "2026-12-15");

    const meals = [
      makeMeal({
        id: "late",
        calories: 200,
        createdAt: beforeMidnight.toISOString(),
      }),
      makeMeal({
        id: "early",
        calories: 300,
        createdAt: afterMidnight.toISOString(),
      }),
    ];

    const dec14 = calculateDailySummary(meals, beforeMidnight);
    const dec15 = calculateDailySummary(meals, afterMidnight);
    assert.equal(dec14.totals.calories, 200);
    assert.equal(dec15.totals.calories, 300);
  });

  it("computes remaining targets and formats daily summary text", () => {
    const totals = calculateNutritionTotals([
      makeMeal({ calories: 1200, protein: 160, carbs: 100, fat: 40 }),
    ]);
    const remaining = calculateRemainingTargets(totals, {
      calories: 2000,
      protein: 150,
      carbs: 250,
      fat: 65,
    });
    assert.deepEqual(remaining, {
      calories: 800,
      protein: 0,
      carbs: 150,
      fat: 25,
    });

    const ref = new Date(2026, 11, 15, 12, 0, 0);
    const summary = calculateDailySummary([makeMeal({ createdAt: ref.toISOString() })], ref);
    const text = formatDailySummaryText(summary, undefined, ref);
    assert.match(text, /OASIS Daily Summary \(Today\)/);
    assert.match(text, /Calories: 400/);
    assert.match(text, /Meals: 1 meal logged/);
  });
});

describe("Input validation and sanitization", () => {
  it("sanitizes numeric inputs and rejects invalid/negative values", () => {
    assert.equal(sanitizeNumericInput("12a.5.6-"), "12.56");
    assert.equal(parseNutritionNumber("-10"), null);
    assert.equal(parseNutritionNumber("abc"), null);
    assert.equal(parseNutritionNumber("12.34"), 12.3);
    assert.equal(parseNutritionNumber("0"), 0);
  });

  it("validates meal form inputs including whitespace-only names and limits", () => {
    const invalid = validateMealFormInput({
      name: "   ",
      calories: "-5",
      protein: "abc",
      carbs: "10",
      fat: "99999",
      category: "lunch",
    });
    assert.equal(invalid.valid, false);
    if (!invalid.valid) {
      assert.ok(invalid.errors.name);
      assert.ok(invalid.errors.calories);
      assert.ok(invalid.errors.protein);
      assert.ok(invalid.errors.fat);
    }

    const valid = validateMealFormInput({
      name: "  Greek Yogurt  ",
      calories: "150.5",
      protein: "15",
      carbs: "",
      fat: "4.5",
      category: "snacks",
    });
    assert.equal(valid.valid, true);
    if (valid.valid) {
      assert.equal(valid.data.name, "Greek Yogurt");
      assert.equal(valid.data.calories, 150.5);
      assert.equal(valid.data.carbs, 0);
      assert.equal(valid.data.category, "snacks");
    }
  });

  it("validates nutrition goals inputs", () => {
    const invalid = validateGoalsFormInput({
      calories: "0",
      protein: "-1",
      carbs: "100",
      fat: "50",
    });
    assert.equal(invalid.valid, false);

    const valid = validateGoalsFormInput({
      calories: "2200",
      protein: "160",
      carbs: "240",
      fat: "70",
    });
    assert.equal(valid.valid, true);
  });
});

describe("Locale aware numeric entry", () => {
  it("preserves comma decimals and accepts leading or trailing decimal input", () => {
    assert.equal(sanitizeNumericInput("1,5"), "1.5");
    assert.equal(parseNutritionNumber("1,5"), 1.5);
    assert.equal(parseNutritionNumber("1٫5", "ar-EG"), 1.5);
    assert.equal(sanitizeNumericInput("1٫5", "ar-EG"), "1.5");
    assert.equal(parseNutritionNumber(sanitizeNumericInput("1,5")), 1.5);
    assert.equal(parseNutritionNumber(".5"), 0.5);
    assert.equal(parseNutritionNumber("5."), 5);
    assert.equal(parseNutritionNumber("1.2.3"), null);
  });
});

describe("Meal note clearing validation", () => {
  it("keeps an intentional blank note as an update value", () => {
    const result = validateMealFormInput({ name: "Soup", calories: "100", protein: "1", carbs: "2", fat: "1", category: "lunch", notes: "" });
    assert.equal(result.valid, true);
    if (result.valid) assert.equal(result.data.notes, "");
  });
});
