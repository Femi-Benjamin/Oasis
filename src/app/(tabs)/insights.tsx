import { DEFAULT_NUTRITION_GOALS, MEAL_CATEGORY_LABELS } from "@/constants/nutrition";
import {
  calculateStreakStats,
  calculateTrendWindow,
  formatNumber,
  getMostFrequentMeals,
} from "@/services/nutrition";
import { getNutritionGoals } from "@/storage/goals";
import { getMeals } from "@/storage/meals";
import { useAppTheme } from "@/theme/ThemeContext";
import { RADII } from "@/theme/tokens";
import type { Meal, NutritionGoals } from "@/types/meal";
import { triggerSelectionHaptic } from "@/utils/haptics";
import { roundNutritionValue } from "@/utils/validation";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type WindowRange = 7 | 30;

export default function InsightsScreen() {
  const insets = useSafeAreaInsets();
  const { theme } = useAppTheme();

  const [meals, setMeals] = useState<Meal[]>([]);
  const [goals, setGoals] = useState<NutritionGoals>(DEFAULT_NUTRITION_GOALS);
  const [range, setRange] = useState<WindowRange>(7);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const [loadedMeals, loadedGoals] = await Promise.all([
        getMeals(),
        getNutritionGoals(),
      ]);
      setMeals(loadedMeals);
      setGoals(loadedGoals);
    } catch {
      setError("Could not load your insights. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const streak = useMemo(() => calculateStreakStats(meals), [meals]);

  const trendPoints = useMemo(
    () => calculateTrendWindow(meals, goals, range),
    [meals, goals, range],
  );

  const activeDays = useMemo(
    () => trendPoints.filter((p) => p.mealCount > 0),
    [trendPoints],
  );

  const averages = useMemo(() => {
    if (activeDays.length === 0) {
      return { calories: 0, protein: 0, carbs: 0, fat: 0, goalHitRate: 0 };
    }
    const totals = activeDays.reduce(
      (acc, p) => ({
        calories: acc.calories + p.totals.calories,
        protein: acc.protein + p.totals.protein,
        carbs: acc.carbs + p.totals.carbs,
        fat: acc.fat + p.totals.fat,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 },
    );
    const goalMetCount = activeDays.filter((p) => p.goalMet).length;
    return {
      calories: roundNutritionValue(totals.calories / activeDays.length),
      protein: roundNutritionValue(totals.protein / activeDays.length),
      carbs: roundNutritionValue(totals.carbs / activeDays.length),
      fat: roundNutritionValue(totals.fat / activeDays.length),
      goalHitRate: Math.round((goalMetCount / activeDays.length) * 100),
    };
  }, [activeDays]);

  const frequentMeals = useMemo(() => getMostFrequentMeals(meals, 5), [meals]);

  const maxChartCalories = useMemo(() => {
    const peak = Math.max(
      goals.calories,
      ...trendPoints.map((p) => p.totals.calories),
    );
    return peak > 0 ? peak : 2000;
  }, [goals.calories, trendPoints]);

  const chartPoints = trendPoints;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: Math.max(insets.top + 14, 36), paddingBottom: 36 },
      ]}
    >
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: theme.colors.text }]}>
          Insights
        </Text>
        <View
          style={[
            styles.rangeToggle,
            {
              backgroundColor: theme.colors.surfaceSecondary,
              borderColor: theme.colors.border,
            },
          ]}
        >
          {([7, 30] as const).map((days) => {
            const active = range === days;
            return (
              <TouchableOpacity
                key={days}
                style={[
                  styles.rangeChip,
                  active
                    ? { backgroundColor: theme.colors.primary }
                    : undefined,
                ]}
                onPress={() => {
                  triggerSelectionHaptic();
                  setRange(days);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text
                  style={[
                    styles.rangeText,
                    {
                      color: active
                        ? theme.colors.onPrimary
                        : theme.colors.textSecondary,
                    },
                  ]}
                >
                  {days}D
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={{ color: theme.colors.danger, textAlign: "center" }}>
            {error}
          </Text>
          <TouchableOpacity
            onPress={loadData}
            accessibilityRole="button"
            accessibilityLabel="Retry loading insights"
            style={{
              marginTop: 12,
              minHeight: 44,
              paddingHorizontal: 18,
              justifyContent: "center",
              borderRadius: 12,
              backgroundColor: theme.colors.primary,
            }}
          >
            <Text style={{ color: theme.colors.onPrimary, fontWeight: "600" }}>
              Retry
            </Text>
          </TouchableOpacity>
        </View>
      ) : meals.length === 0 ? (
        <View
          style={[
            styles.emptyCard,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <Ionicons
            name="analytics-outline"
            size={32}
            color={theme.colors.primary}
          />
          <Text style={[styles.emptyTitle, { color: theme.colors.text }]}>
            No Insights Yet
          </Text>
          <Text
            style={[styles.emptyBody, { color: theme.colors.textSecondary }]}
          >
            Log meals in your Food Diary to see real calorie trends, macro
            averages, and consistency streaks.
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.kpiRow}>
            <View
              style={[
                styles.kpiCard,
                {
                  backgroundColor: theme.colors.card,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <Text
                style={[styles.kpiLabel, { color: theme.colors.textSecondary }]}
              >
                Current Streak
              </Text>
              <Text style={[styles.kpiValue, { color: theme.colors.primary }]}>
                {streak.currentStreak}d
              </Text>
              <Text
                style={[styles.kpiSub, { color: theme.colors.textSecondary }]}
              >
                Best: {streak.longestStreak}d
              </Text>
            </View>

            <View
              style={[
                styles.kpiCard,
                {
                  backgroundColor: theme.colors.card,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <Text
                style={[styles.kpiLabel, { color: theme.colors.textSecondary }]}
              >
                Avg Calories
              </Text>
              <Text style={[styles.kpiValue, { color: theme.colors.text }]}>
                {formatNumber(averages.calories)}
              </Text>
              <Text
                style={[styles.kpiSub, { color: theme.colors.textSecondary }]}
              >
                Goal: {formatNumber(goals.calories)}
              </Text>
            </View>

            <View
              style={[
                styles.kpiCard,
                {
                  backgroundColor: theme.colors.card,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <Text
                style={[styles.kpiLabel, { color: theme.colors.textSecondary }]}
              >
                Goal Rate
              </Text>
              <Text style={[styles.kpiValue, { color: theme.colors.accent }]}>
                {averages.goalHitRate}%
              </Text>
              <Text
                style={[styles.kpiSub, { color: theme.colors.textSecondary }]}
              >
                {activeDays.length} active days
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.chartCard,
              {
                backgroundColor: theme.colors.card,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <View style={styles.chartHeader}>
              <Text style={[styles.cardTitle, { color: theme.colors.text }]}>
                Calorie Trend ({range === 7 ? "Last 7 Days" : "Last 30 Days"})
              </Text>
              <Text
                style={[
                  styles.chartTarget,
                  { color: theme.colors.textSecondary },
                ]}
              >
                Target: {formatNumber(goals.calories)}
              </Text>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.barArea}>
              {chartPoints.map((point) => {
                const heightPct = Math.max(
                  4,
                  Math.round((point.totals.calories / maxChartCalories) * 100),
                );
                const barColor =
                  point.mealCount === 0
                    ? theme.colors.surfaceSecondary
                    : point.totals.calories > goals.calories * 1.15
                      ? theme.colors.overTarget
                      : theme.colors.highlight;

                return (
                  <View key={point.dateKey} style={[styles.barCol, range === 30 && styles.monthBarCol]}>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            height: `${Math.min(100, heightPct)}%`,
                            backgroundColor: barColor,
                          },
                        ]}
                      />
                    </View>
                    <Text
                      style={[
                        styles.barLabel,
                        { color: theme.colors.textSecondary },
                      ]}
                      numberOfLines={1}
                    >
                      {range === 30 && new Date(point.dateKey).getDate() % 5 !== 1 ? "" : point.label}
                    </Text>
                  </View>
                );
              })}
            </ScrollView>
          </View>

          <View
            style={[
              styles.macroAvgCard,
              {
                backgroundColor: theme.colors.card,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <Text style={[styles.cardTitle, { color: theme.colors.text }]}>
              Average Daily Macros ({range}D)
            </Text>
            <View style={styles.macroRow}>
              <View style={styles.macroStat}>
                <Text
                  style={[styles.macroVal, { color: theme.colors.protein }]}
                >
                  {formatNumber(averages.protein)}g
                </Text>
                <Text
                  style={[
                    styles.macroName,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  Protein
                </Text>
              </View>
              <View style={styles.macroStat}>
                <Text style={[styles.macroVal, { color: theme.colors.carbs }]}>
                  {formatNumber(averages.carbs)}g
                </Text>
                <Text
                  style={[
                    styles.macroName,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  Carbs
                </Text>
              </View>
              <View style={styles.macroStat}>
                <Text style={[styles.macroVal, { color: theme.colors.fat }]}>
                  {formatNumber(averages.fat)}g
                </Text>
                <Text
                  style={[
                    styles.macroName,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  Fat
                </Text>
              </View>
            </View>
          </View>

          {frequentMeals.length > 0 ? (
            <View
              style={[
                styles.frequentCard,
                {
                  backgroundColor: theme.colors.card,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <Text style={[styles.cardTitle, { color: theme.colors.text }]}>
                Most Frequently Logged
              </Text>
              {frequentMeals.map((item) => (
                <View
                  key={item.name}
                  style={[
                    styles.freqRow,
                    { borderTopColor: theme.colors.border },
                  ]}
                >
                  <View style={styles.freqLeft}>
                    <Text
                      style={[styles.freqName, { color: theme.colors.text }]}
                    >
                      {item.name}
                    </Text>
                    <Text
                      style={[
                        styles.freqMeta,
                        { color: theme.colors.textSecondary },
                      ]}
                    >
                      {MEAL_CATEGORY_LABELS[item.category]} • avg{" "}
                      {formatNumber(item.avgCalories)} kcal
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.freqBadge,
                      { backgroundColor: theme.colors.surfaceSecondary },
                    ]}
                  >
                    <Text
                      style={[
                        styles.freqCount,
                        { color: theme.colors.primary },
                      ]}
                    >
                      {item.count}x
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
  },
  rangeToggle: {
    flexDirection: "row",
    borderRadius: RADII.pill,
    padding: 3,
    borderWidth: 1,
  },
  rangeChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  rangeText: {
    fontSize: 12,
    fontWeight: "700",
  },
  centered: {
    paddingVertical: 48,
    alignItems: "center",
  },
  emptyCard: {
    borderRadius: RADII.xl,
    padding: 28,
    borderWidth: 1,
    alignItems: "center",
    gap: 10,
    marginTop: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  emptyBody: {
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
  },
  kpiRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 14,
  },
  kpiCard: {
    flex: 1,
    borderRadius: RADII.lg,
    padding: 12,
    borderWidth: 1,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: "600",
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: "800",
    marginTop: 4,
  },
  kpiSub: {
    fontSize: 11,
    marginTop: 2,
  },
  chartCard: {
    borderRadius: RADII.lg,
    padding: 16,
    borderWidth: 1,
    marginBottom: 14,
  },
  chartHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  chartTarget: {
    fontSize: 12,
    fontWeight: "500",
  },
  barArea: {
    flexDirection: "row",
    alignItems: "flex-end",
    height: 130,
    gap: 6,
  },
  barCol: {
    flex: 1,
    alignItems: "center",
    height: "100%",
  },
  monthBarCol: { flex: 0, width: 24 },
  barTrack: {
    flex: 1,
    width: "100%",
    justifyContent: "flex-end",
    alignItems: "center",
  },
  barFill: {
    width: "72%",
    borderRadius: 6,
  },
  barLabel: {
    fontSize: 10,
    marginTop: 6,
    fontWeight: "600",
  },
  macroAvgCard: {
    borderRadius: RADII.lg,
    padding: 16,
    borderWidth: 1,
    marginBottom: 14,
  },
  macroRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginTop: 14,
  },
  macroStat: {
    alignItems: "center",
  },
  macroVal: {
    fontSize: 20,
    fontWeight: "800",
  },
  macroName: {
    fontSize: 12,
    marginTop: 2,
    fontWeight: "600",
  },
  frequentCard: {
    borderRadius: RADII.lg,
    padding: 16,
    borderWidth: 1,
  },
  freqRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 10,
    marginTop: 10,
    borderTopWidth: 1,
  },
  freqLeft: {
    flex: 1,
    paddingRight: 10,
  },
  freqName: {
    fontSize: 14,
    fontWeight: "600",
  },
  freqMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  freqBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  freqCount: {
    fontSize: 12,
    fontWeight: "700",
  },
});
