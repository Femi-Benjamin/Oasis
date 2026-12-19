import CalorieHeroCard from "@/components/CalorieHeroCard";
import CopyButton from "@/components/CopyButton";
import GoalsModal from "@/components/GoalsModal";
import HomeHeader from "@/components/HomeHeader";
import MacroGrid from "@/components/MacroGrid";
import RecentMeals from "@/components/RecentMeals";
import ShareButton from "@/components/ShareButton";
import WaterCard from "@/components/WaterCard";
import { DEFAULT_NUTRITION_GOALS } from "@/constants/nutrition";
import {
  calculateDailySummary,
  calculateStreakStats,
  generateNutritionInsights,
  getLocalDateKey,
} from "@/services/nutrition";
import {
  getNutritionGoals,
  resetNutritionGoals,
  saveNutritionGoals,
} from "@/storage/goals";
import {
  addMeal,
  getFavoriteMeals,
  getMeals,
} from "@/storage/meals";
import {
  addWaterEntry,
  deleteWaterEntry,
  getWaterEntriesByDate,
} from "@/storage/water";
import { useAppTheme } from "@/theme/ThemeContext";
import { RADII } from "@/theme/tokens";
import type { Meal, NutritionGoals, WaterEntry } from "@/types/meal";
import { triggerSelectionHaptic, triggerSuccessHaptic } from "@/utils/haptics";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { theme, preferences } = useAppTheme();

  const [meals, setMeals] = useState<Meal[]>([]);
  const [favorites, setFavorites] = useState<Meal[]>([]);
  const [waterEntries, setWaterEntries] = useState<WaterEntry[]>([]);
  const [goals, setGoals] = useState<NutritionGoals>(DEFAULT_NUTRITION_GOALS);
  const [currentDate, setCurrentDate] = useState<Date>(() => new Date());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [goalsModalVisible, setGoalsModalVisible] = useState(false);

  const loadDashboardData = useCallback(async () => {
    setError(null);
    const now = new Date();
    try {
      const [loadedMeals, loadedGoals, loadedFavorites, loadedWater] =
        await Promise.all([
          getMeals(),
          getNutritionGoals(),
          getFavoriteMeals(),
          getWaterEntriesByDate(now),
        ]);
      setMeals(loadedMeals);
      setGoals(loadedGoals);
      setFavorites(loadedFavorites.slice(0, 6));
      setWaterEntries(loadedWater);
      setCurrentDate(now);
    } catch {
      setError("Could not load your nutrition data. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDashboardData();
    }, [loadDashboardData]),
  );

  const shownDateKey = getLocalDateKey(currentDate);

  useEffect(() => {
    const checkRollover = () => {
      // On a new local day, reload so water entries and meals match the new
      // date instead of keeping yesterday's data under today's header.
      if (shownDateKey !== getLocalDateKey(new Date())) {
        void loadDashboardData();
      }
    };

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        checkRollover();
      }
    });

    const interval = setInterval(checkRollover, 60_000);
    return () => {
      subscription.remove();
      clearInterval(interval);
    };
  }, [loadDashboardData, shownDateKey]);

  const todaySummary = useMemo(
    () => calculateDailySummary(meals, currentDate),
    [meals, currentDate],
  );

  const streak = useMemo(
    () => calculateStreakStats(meals, currentDate),
    [meals, currentDate],
  );

  const todayWaterEntries = useMemo(() => {
    const key = getLocalDateKey(currentDate);
    return waterEntries.filter((item) => item.dateKey === key);
  }, [waterEntries, currentDate]);

  const todayWaterMl = useMemo(
    () => todayWaterEntries.reduce((sum, item) => sum + item.amountMl, 0),
    [todayWaterEntries],
  );

  const insights = useMemo(
    () =>
      generateNutritionInsights(
        todaySummary,
        goals,
        todayWaterMl,
        preferences.waterGoalMl,
        streak,
      ),
    [todaySummary, goals, todayWaterMl, preferences.waterGoalMl, streak],
  );

  const handleSaveGoals = async (nextGoals: NutritionGoals) => {
    const saved = await saveNutritionGoals(nextGoals);
    setGoals(saved);
  };

  const handleResetGoals = async () => {
    const reset = await resetNutritionGoals();
    setGoals(reset);
  };

  const handleAddWater = async (amountMl: number) => {
    try {
      await addWaterEntry(amountMl, currentDate);
      const updated = await getWaterEntriesByDate(currentDate);
      setWaterEntries(updated);
    } catch {
      Alert.alert("Error", "Could not log water intake.");
    }
  };

  const handleUndoWater = async () => {
    const latest = todayWaterEntries[0];
    if (!latest) return;
    try {
      await deleteWaterEntry(latest.id);
      const updated = await getWaterEntriesByDate(currentDate);
      setWaterEntries(updated);
    } catch {
      Alert.alert("Error", "Could not undo water entry.");
    }
  };

  const handleQuickLogFavorite = async (fav: Meal) => {
    try {
      await addMeal({
        name: fav.name,
        calories: fav.calories,
        protein: fav.protein,
        carbs: fav.carbs,
        fat: fav.fat,
        category: fav.category,
        notes: fav.notes,
        isFavorite: true,
      });
      triggerSuccessHaptic();
      await loadDashboardData();
    } catch {
      Alert.alert("Error", "Could not log favourite meal.");
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: Math.max(insets.top + 14, 36), paddingBottom: 32 },
      ]}
    >
      <View style={styles.topBar}>
        <Text style={[styles.brand, { color: theme.colors.primary }]}>
          OASIS
        </Text>
        <View style={styles.topActions}>
          <TouchableOpacity
            onPress={() => {
              triggerSelectionHaptic();
              setGoalsModalVisible(true);
            }}
            style={[
              styles.goalsButton,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Edit daily nutrition goals"
          >
            <Ionicons
              name="options-outline"
              size={16}
              color={theme.colors.primary}
            />
            <Text
              style={[styles.goalsButtonText, { color: theme.colors.primary }]}
            >
              Goals
            </Text>
          </TouchableOpacity>
          <ShareButton summary={todaySummary} goals={goals} />
        </View>
      </View>

      <HomeHeader
        date={currentDate}
        userName={preferences.userName}
        currentStreak={streak.currentStreak}
      />

      {loading ? (
        <View style={styles.stateBox}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : error ? (
        <View style={styles.stateBox}>
          <Text style={[styles.errorText, { color: theme.colors.danger }]}>
            {error}
          </Text>
          <TouchableOpacity
            style={[
              styles.retryButton,
              { backgroundColor: theme.colors.primary },
            ]}
            onPress={loadDashboardData}
            accessibilityRole="button"
            accessibilityLabel="Retry loading dashboard"
          >
            <Text
              style={[styles.retryText, { color: theme.colors.onPrimary }]}
            >
              Retry
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <CalorieHeroCard
            consumed={todaySummary.totals.calories}
            goal={goals.calories}
            mealCount={todaySummary.mealCount}
          />

          <MacroGrid totals={todaySummary.totals} goals={goals} />

          <View style={styles.quickActionRow}>
            <TouchableOpacity
              style={[
                styles.quickAddCta,
                { backgroundColor: theme.colors.primary },
              ]}
              onPress={() => {
                triggerSelectionHaptic();
                router.navigate("/add-meal");
              }}
              accessibilityRole="button"
              accessibilityLabel="Quick add meal"
            >
              <Ionicons name="add" size={18} color={theme.colors.onPrimary} />
              <Text
                style={[
                  styles.quickAddText,
                  { color: theme.colors.onPrimary },
                ]}
              >
                Log Meal
              </Text>
            </TouchableOpacity>
            <CopyButton summary={todaySummary} goals={goals} />
          </View>

          <WaterCard
            totalMl={todayWaterMl}
            goalMl={preferences.waterGoalMl}
            unitSystem={preferences.unitSystem}
            onAddWater={handleAddWater}
            onUndoLast={handleUndoWater}
            canUndo={todayWaterEntries.length > 0}
          />

          {insights.length > 0 ? (
            <View
              style={[
                styles.insightsCard,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <View style={styles.insightsHeader}>
                <Ionicons
                  name="sparkles-outline"
                  size={16}
                  color={theme.colors.accent}
                />
                <Text
                  style={[styles.insightsTitle, { color: theme.colors.text }]}
                >
                  Daily Highlights
                </Text>
              </View>
              {insights.map((line) => (
                <Text
                  key={line}
                  style={[
                    styles.insightLine,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  • {line}
                </Text>
              ))}
            </View>
          ) : null}

          {favorites.length > 0 ? (
            <View style={styles.favSection}>
              <Text style={[styles.favTitle, { color: theme.colors.text }]}>
                Quick-Add Favourites
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.favScroll}
              >
                {favorites.map((fav) => (
                  <TouchableOpacity
                    key={fav.id}
                    style={[
                      styles.favChip,
                      {
                        backgroundColor: theme.colors.card,
                        borderColor: theme.colors.border,
                      },
                    ]}
                    onPress={() => handleQuickLogFavorite(fav)}
                    accessibilityRole="button"
                    accessibilityLabel={`Quick add ${fav.name}, ${fav.calories} calories`}
                  >
                    <Ionicons
                      name="add-circle"
                      size={16}
                      color={theme.colors.primary}
                    />
                    <Text
                      style={[styles.favText, { color: theme.colors.text }]}
                    >
                      {fav.name}
                    </Text>
                    <Text
                      style={[
                        styles.favCal,
                        { color: theme.colors.textSecondary },
                      ]}
                    >
                      {fav.calories}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          ) : null}

          <RecentMeals
            meals={todaySummary.meals}
            onChange={loadDashboardData}
          />
        </>
      )}

      <GoalsModal
        visible={goalsModalVisible}
        goals={goals}
        onClose={() => setGoalsModalVisible(false)}
        onSave={handleSaveGoals}
        onReset={handleResetGoals}
      />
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
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  brand: {
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  topActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  goalsButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  goalsButtonText: {
    fontSize: 12,
    fontWeight: "700",
  },
  quickActionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 14,
  },
  quickAddCta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: RADII.pill,
  },
  quickAddText: {
    fontSize: 13,
    fontWeight: "700",
  },
  insightsCard: {
    borderRadius: RADII.lg,
    padding: 14,
    borderWidth: 1,
    marginTop: 14,
  },
  insightsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 6,
  },
  insightsTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  insightLine: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 2,
  },
  favSection: {
    marginTop: 20,
  },
  favTitle: {
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 10,
  },
  favScroll: {
    gap: 8,
  },
  favChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  favText: {
    fontSize: 13,
    fontWeight: "600",
  },
  favCal: {
    fontSize: 12,
  },
  stateBox: {
    paddingVertical: 40,
    alignItems: "center",
    gap: 12,
  },
  errorText: {
    fontSize: 14,
    textAlign: "center",
  },
  retryButton: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: RADII.md,
  },
  retryText: {
    fontWeight: "600",
  },
});
