import type {
  DailyNutritionSummary,
  DailyTrendPoint,
  FrequentMealStat,
  Meal,
  NutritionGoals,
  NutritionTotals,
  StreakStats,
} from "@/types/meal";
import { roundNutritionValue } from "@/utils/validation";

const EPOCH_DATE_KEY = "1970-01-01";

function toValidDate(input: Date | string | number): Date | null {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date;
}

export function getLocalDateKey(input: Date | string | number = new Date()): string {
  const date = toValidDate(input);
  if (!date) {
    return EPOCH_DATE_KEY;
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isSameLocalDay(
  timestamp: Date | string | number,
  referenceDate: Date = new Date(),
): boolean {
  const date = toValidDate(timestamp);
  if (!date) {
    return false;
  }
  return getLocalDateKey(date) === getLocalDateKey(referenceDate);
}

export function formatLocalDateLabel(
  dateKey: string,
  referenceDate: Date = new Date(),
): string {
  if (dateKey === EPOCH_DATE_KEY) {
    return "Earlier Meals";
  }

  const todayKey = getLocalDateKey(referenceDate);
  if (dateKey === todayKey) {
    return "Today";
  }

  const yesterday = new Date(referenceDate);
  yesterday.setDate(yesterday.getDate() - 1);
  if (dateKey === getLocalDateKey(yesterday)) {
    return "Yesterday";
  }

  const [yearStr, monthStr, dayStr] = dateKey.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (!year || !month || !day) {
    return dateKey;
  }

  const parsed = new Date(year, month - 1, day);
  return parsed.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: year !== referenceDate.getFullYear() ? "numeric" : undefined,
  });
}

export function sortMealsNewestFirst(meals: readonly Meal[]): Meal[] {
  return [...meals].sort((a, b) => {
    const timeA = Date.parse(a.createdAt);
    const timeB = Date.parse(b.createdAt);
    if (Number.isNaN(timeA) && Number.isNaN(timeB)) {
      return 0;
    }
    if (Number.isNaN(timeA)) {
      return 1;
    }
    if (Number.isNaN(timeB)) {
      return -1;
    }
    if (timeB !== timeA) {
      return timeB - timeA;
    }
    return b.id.localeCompare(a.id);
  });
}

export function filterMealsByDate(
  meals: readonly Meal[],
  referenceDate: Date = new Date(),
): Meal[] {
  const targetKey = getLocalDateKey(referenceDate);
  return sortMealsNewestFirst(
    meals.filter((meal) => getLocalDateKey(meal.createdAt) === targetKey),
  );
}

export function calculateNutritionTotals(
  meals: readonly Meal[],
): NutritionTotals {
  const rawTotals = meals.reduce<NutritionTotals>(
    (acc, meal) => ({
      calories: acc.calories + meal.calories,
      protein: acc.protein + meal.protein,
      carbs: acc.carbs + meal.carbs,
      fat: acc.fat + meal.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );

  return {
    calories: roundNutritionValue(rawTotals.calories),
    protein: roundNutritionValue(rawTotals.protein),
    carbs: roundNutritionValue(rawTotals.carbs),
    fat: roundNutritionValue(rawTotals.fat),
  };
}

export function calculateDailySummary(
  meals: readonly Meal[],
  referenceDate: Date = new Date(),
): DailyNutritionSummary {
  const dateKey = getLocalDateKey(referenceDate);
  const dayMeals = filterMealsByDate(meals, referenceDate);

  return {
    dateKey,
    totals: calculateNutritionTotals(dayMeals),
    mealCount: dayMeals.length,
    meals: dayMeals,
  };
}

export function calculateHistoricalDailySummaries(
  meals: readonly Meal[],
): DailyNutritionSummary[] {
  const grouped = new Map<string, Meal[]>();

  for (const meal of meals) {
    const key = getLocalDateKey(meal.createdAt);
    const existing = grouped.get(key);
    if (existing) {
      existing.push(meal);
    } else {
      grouped.set(key, [meal]);
    }
  }

  const sortedKeys = Array.from(grouped.keys()).sort((a, b) =>
    b.localeCompare(a),
  );

  return sortedKeys.map((dateKey) => {
    const dayMeals = sortMealsNewestFirst(grouped.get(dateKey) ?? []);
    return {
      dateKey,
      totals: calculateNutritionTotals(dayMeals),
      mealCount: dayMeals.length,
      meals: dayMeals,
    };
  });
}

export function calculateRemainingTargets(
  totals: NutritionTotals,
  goals: NutritionGoals,
): NutritionTotals {
  return {
    calories: Math.max(0, roundNutritionValue(goals.calories - totals.calories)),
    protein: Math.max(0, roundNutritionValue(goals.protein - totals.protein)),
    carbs: Math.max(0, roundNutritionValue(goals.carbs - totals.carbs)),
    fat: Math.max(0, roundNutritionValue(goals.fat - totals.fat)),
  };
}

export function formatNumber(value: number): string {
  const rounded = roundNutritionValue(value);
  return Number.isInteger(rounded)
    ? rounded.toLocaleString("en-US")
    : rounded.toLocaleString("en-US", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      });
}

export function formatDailySummaryText(
  summary: DailyNutritionSummary,
  goals?: NutritionGoals,
  referenceDate: Date = new Date(),
): string {
  const dateLabel = formatLocalDateLabel(summary.dateKey, referenceDate);
  const mealWord = summary.mealCount === 1 ? "meal" : "meals";
  const lines = [
    `OASIS Daily Summary (${dateLabel})`,
    "",
    `Calories: ${formatNumber(summary.totals.calories)}${goals ? ` / ${formatNumber(goals.calories)}` : ""}`,
    `Protein: ${formatNumber(summary.totals.protein)}g${goals ? ` / ${formatNumber(goals.protein)}g` : ""}`,
    `Carbs: ${formatNumber(summary.totals.carbs)}g${goals ? ` / ${formatNumber(goals.carbs)}g` : ""}`,
    `Fat: ${formatNumber(summary.totals.fat)}g${goals ? ` / ${formatNumber(goals.fat)}g` : ""}`,
    "",
    `Meals: ${summary.mealCount} ${mealWord} logged`,
  ];

  return lines.join("\n");
}

function addDays(date: Date, delta: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + delta);
  return next;
}

export function calculateStreakStats(
  meals: readonly Meal[],
  referenceDate: Date = new Date(),
): StreakStats {
  const loggedDateKeys = new Set<string>();
  for (const meal of meals) {
    const key = getLocalDateKey(meal.createdAt);
    if (key !== EPOCH_DATE_KEY) {
      loggedDateKeys.add(key);
    }
  }

  if (loggedDateKeys.size === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      loggedDaysLast7: 0,
      totalLoggedDays: 0,
    };
  }

  const todayKey = getLocalDateKey(referenceDate);
  const yesterdayKey = getLocalDateKey(addDays(referenceDate, -1));

  // Current streak counts consecutive days ending today or yesterday
  let currentStreak = 0;
  let cursor = loggedDateKeys.has(todayKey)
    ? addDays(referenceDate, 0)
    : loggedDateKeys.has(yesterdayKey)
      ? addDays(referenceDate, -1)
      : null;

  while (cursor && loggedDateKeys.has(getLocalDateKey(cursor))) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  // Last 7 days count (including today)
  let loggedDaysLast7 = 0;
  for (let i = 0; i < 7; i += 1) {
    const key = getLocalDateKey(addDays(referenceDate, -i));
    if (loggedDateKeys.has(key)) {
      loggedDaysLast7 += 1;
    }
  }

  // Longest streak across all recorded dates
  const sortedKeys = Array.from(loggedDateKeys).sort();
  let longestStreak = 0;
  let running = 0;
  let prevTime: number | null = null;

  for (const key of sortedKeys) {
    const [y, m, d] = key.split("-").map(Number);
    const currentTime = new Date(y, m - 1, d).getTime();
    if (prevTime !== null && Math.round((currentTime - prevTime) / 86_400_000) === 1) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) {
      longestStreak = running;
    }
    prevTime = currentTime;
  }

  return {
    currentStreak,
    longestStreak,
    loggedDaysLast7,
    totalLoggedDays: loggedDateKeys.size,
  };
}

export function calculateTrendWindow(
  meals: readonly Meal[],
  goals: NutritionGoals,
  days: number = 7,
  referenceDate: Date = new Date(),
): DailyTrendPoint[] {
  const byDate = new Map<string, Meal[]>();
  for (const meal of meals) {
    const key = getLocalDateKey(meal.createdAt);
    const list = byDate.get(key);
    if (list) {
      list.push(meal);
    } else {
      byDate.set(key, [meal]);
    }
  }

  const points: DailyTrendPoint[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const day = addDays(referenceDate, -offset);
    const dateKey = getLocalDateKey(day);
    const dayMeals = byDate.get(dateKey) ?? [];
    const totals = calculateNutritionTotals(dayMeals);
    const label =
      days <= 7
        ? day.toLocaleDateString("en-US", { weekday: "short" })
        : `${day.getMonth() + 1}/${day.getDate()}`;

    const goalMet =
      dayMeals.length > 0 &&
      totals.calories >= goals.calories * 0.8 &&
      totals.calories <= goals.calories * 1.15;

    points.push({
      dateKey,
      label,
      totals,
      mealCount: dayMeals.length,
      goalMet,
    });
  }

  return points;
}

export function getMostFrequentMeals(
  meals: readonly Meal[],
  limit: number = 5,
): FrequentMealStat[] {
  const map = new Map<
    string,
    { name: string; count: number; totalCalories: number; category: Meal["category"] }
  >();

  for (const meal of meals) {
    const key = meal.name.trim().toLowerCase();
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
      existing.totalCalories += meal.calories;
    } else {
      map.set(key, {
        name: meal.name.trim(),
        count: 1,
        totalCalories: meal.calories,
        category: meal.category,
      });
    }
  }

  return Array.from(map.values())
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map((entry) => ({
      name: entry.name,
      count: entry.count,
      avgCalories: roundNutritionValue(entry.totalCalories / entry.count),
      category: entry.category,
    }));
}

export function generateNutritionInsights(
  todaySummary: DailyNutritionSummary,
  goals: NutritionGoals,
  waterMl: number,
  waterGoalMl: number,
  streak: StreakStats,
): string[] {
  const insights: string[] = [];

  if (todaySummary.mealCount === 0) {
    insights.push("Log your first meal today to start tracking your macro balance.");
  } else {
    const proteinPct =
      goals.protein > 0
        ? Math.round((todaySummary.totals.protein / goals.protein) * 100)
        : 0;
    const calDiff = roundNutritionValue(
      goals.calories - todaySummary.totals.calories,
    );

    if (calDiff > 0) {
      insights.push(
        `You have ${formatNumber(calDiff)} kcal remaining toward today's target.`,
      );
    } else if (calDiff < 0) {
      insights.push(
        `Today's intake is ${formatNumber(Math.abs(calDiff))} kcal above your configured target.`,
      );
    } else {
      insights.push("You have hit your exact calorie target for today.");
    }

    if (proteinPct >= 90) {
      insights.push(`Protein intake is on track at ${proteinPct}% of your daily goal.`);
    } else if (todaySummary.mealCount >= 2 && proteinPct < 50) {
      insights.push(
        `Protein is at ${proteinPct}% of your goal — consider a protein-rich option next.`,
      );
    }
  }

  if (waterGoalMl > 0 && waterMl >= waterGoalMl) {
    insights.push("Daily hydration goal reached.");
  }

  if (streak.currentStreak >= 3) {
    insights.push(`Consistent logging: ${streak.currentStreak}-day streak active.`);
  }

  return insights.slice(0, 3);
}
