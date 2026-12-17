import MealItem from "@/components/MealItem";
import { MEAL_CATEGORIES, MEAL_CATEGORY_LABELS } from "@/constants/nutrition";
import {
  calculateDailySummary,
  calculateHistoricalDailySummaries,
  calculateNutritionTotals,
  formatLocalDateLabel,
  formatNumber,
  getLocalDateKey,
} from "@/services/nutrition";
import { clearAllMeals, getMeals } from "@/storage/meals";
import { useAppTheme } from "@/theme/ThemeContext";
import { RADII } from "@/theme/tokens";
import type { DailyNutritionSummary, Meal, MealCategory } from "@/types/meal";
import {
  triggerSelectionHaptic,
  triggerSuccessHaptic,
} from "@/utils/haptics";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type DiaryMode = "day" | "history";
type FilterCategory = MealCategory | "all";

type MealSection = {
  title: string;
  subtitle: string;
  data: Meal[];
};

export default function FoodDiaryScreen() {
  const insets = useSafeAreaInsets();
  const { theme } = useAppTheme();

  const [meals, setMeals] = useState<Meal[]>([]);
  const [mode, setMode] = useState<DiaryMode>("day");
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] =
    useState<FilterCategory>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMeals = useCallback(async () => {
    setError(null);
    try {
      const data = await getMeals();
      setMeals(data);
    } catch {
      setError("Could not load food diary. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadMeals();
    }, [loadMeals]),
  );

  const handleClearAll = () => {
    if (meals.length === 0) return;

    Alert.alert(
      "Clear All Meals",
      "This will permanently delete all meal records from your device. This action cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await clearAllMeals();
              triggerSuccessHaptic();
              await loadMeals();
            } catch {
              Alert.alert("Error", "Could not clear meals. Please try again.");
            }
          },
        },
      ],
    );
  };

  const shiftDay = (delta: number) => {
    triggerSelectionHaptic();
    setSelectedDate((prev) => {
      const next = new Date(prev);
      next.setDate(next.getDate() + delta);
      return next;
    });
  };

  const isTodaySelected =
    getLocalDateKey(selectedDate) === getLocalDateKey(new Date());

  const daySummary: DailyNutritionSummary = useMemo(
    () => calculateDailySummary(meals, selectedDate),
    [meals, selectedDate],
  );

  const daySections: MealSection[] = useMemo(() => {
    return MEAL_CATEGORIES.map((category) => {
      const catMeals = daySummary.meals.filter((m) => m.category === category);
      const totals = calculateNutritionTotals(catMeals);
      return {
        title: MEAL_CATEGORY_LABELS[category],
        subtitle:
          catMeals.length > 0
            ? `${formatNumber(totals.calories)} kcal • ${formatNumber(totals.protein)}g P`
            : "No meals logged",
        data: catMeals,
      };
    }).filter((section) => section.data.length > 0);
  }, [daySummary]);

  const filteredHistoryMeals = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return meals.filter((meal) => {
      if (selectedCategory !== "all" && meal.category !== selectedCategory) {
        return false;
      }
      if (normalizedQuery && !meal.name.toLowerCase().includes(normalizedQuery)) {
        return false;
      }
      return true;
    });
  }, [meals, searchQuery, selectedCategory]);

  const historySections: MealSection[] = useMemo(() => {
    const summaries = calculateHistoricalDailySummaries(filteredHistoryMeals);
    const now = new Date();
    return summaries.map((summary) => {
      const mealWord = summary.mealCount === 1 ? "meal" : "meals";
      return {
        title: formatLocalDateLabel(summary.dateKey, now),
        subtitle: `${formatNumber(summary.totals.calories)} kcal • ${formatNumber(summary.totals.protein)}g P • ${formatNumber(summary.totals.carbs)}g C • ${formatNumber(summary.totals.fat)}g F (${summary.mealCount} ${mealWord})`,
        data: summary.meals,
      };
    });
  }, [filteredHistoryMeals]);

  const activeSections = mode === "day" ? daySections : historySections;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.background,
          paddingTop: Math.max(insets.top + 14, 36),
        },
      ]}
    >
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: theme.colors.text }]}>
          Food Diary
        </Text>
        <TouchableOpacity
          onPress={handleClearAll}
          disabled={meals.length === 0}
          accessibilityRole="button"
          accessibilityLabel="Clear all meals"
          accessibilityState={{ disabled: meals.length === 0 }}
        >
          <Text
            style={[
              styles.clearButton,
              { color: theme.colors.danger },
              meals.length === 0 ? styles.clearButtonDisabled : undefined,
            ]}
          >
            Clear All
          </Text>
        </TouchableOpacity>
      </View>

      <View
        style={[
          styles.segmented,
          {
            backgroundColor: theme.colors.surfaceSecondary,
            borderColor: theme.colors.border,
          },
        ]}
      >
        {(["day", "history"] as const).map((tab) => {
          const active = mode === tab;
          return (
            <TouchableOpacity
              key={tab}
              style={[
                styles.segmentButton,
                active
                  ? { backgroundColor: theme.colors.primary }
                  : undefined,
              ]}
              onPress={() => {
                triggerSelectionHaptic();
                setMode(tab);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text
                style={[
                  styles.segmentText,
                  {
                    color: active
                      ? theme.colors.onPrimary
                      : theme.colors.textSecondary,
                  },
                ]}
              >
                {tab === "day" ? "Daily Diary" : "All History"}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {mode === "day" ? (
        <>
          <View
            style={[
              styles.dateNav,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <TouchableOpacity
              onPress={() => shiftDay(-1)}
              style={styles.navArrow}
              accessibilityRole="button"
              accessibilityLabel="Previous day"
            >
              <Ionicons
                name="chevron-back"
                size={20}
                color={theme.colors.primary}
              />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                triggerSelectionHaptic();
                setSelectedDate(new Date());
              }}
              accessibilityRole="button"
              accessibilityLabel="Jump to today"
            >
              <Text style={[styles.dateTitle, { color: theme.colors.text }]}>
                {formatLocalDateLabel(getLocalDateKey(selectedDate))}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => shiftDay(1)}
              disabled={isTodaySelected}
              style={styles.navArrow}
              accessibilityRole="button"
              accessibilityLabel="Next day"
            >
              <Ionicons
                name="chevron-forward"
                size={20}
                color={
                  isTodaySelected
                    ? theme.colors.textSecondary
                    : theme.colors.primary
                }
              />
            </TouchableOpacity>
          </View>

          <View
            style={[
              styles.daySummaryCard,
              {
                backgroundColor: theme.colors.card,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <Text
              style={[styles.daySummaryText, { color: theme.colors.text }]}
            >
              {formatNumber(daySummary.totals.calories)} kcal
            </Text>
            <Text
              style={[
                styles.daySummaryMacros,
                { color: theme.colors.textSecondary },
              ]}
            >
              {formatNumber(daySummary.totals.protein)}g P •{" "}
              {formatNumber(daySummary.totals.carbs)}g C •{" "}
              {formatNumber(daySummary.totals.fat)}g F • {daySummary.mealCount}{" "}
              {daySummary.mealCount === 1 ? "meal" : "meals"}
            </Text>
          </View>
        </>
      ) : (
        <>
          <View
            style={[
              styles.searchContainer,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <Ionicons
              name="search-outline"
              size={18}
              color={theme.colors.textSecondary}
            />
            <TextInput
              style={[styles.searchInput, { color: theme.colors.text }]}
              placeholder="Search meals..."
              placeholderTextColor={theme.colors.textSecondary}
              value={searchQuery}
              onChangeText={setSearchQuery}
              returnKeyType="search"
              accessibilityLabel="Search meals by name"
            />
            {searchQuery.length > 0 ? (
              <TouchableOpacity
                onPress={() => setSearchQuery("")}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                hitSlop={8}
              >
                <Ionicons
                  name="close-circle"
                  size={18}
                  color={theme.colors.textSecondary}
                />
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={styles.filterRow}>
            {(["all", ...MEAL_CATEGORIES] as const).map((cat) => {
              const active = selectedCategory === cat;
              const label = cat === "all" ? "All" : MEAL_CATEGORY_LABELS[cat];
              return (
                <TouchableOpacity
                  key={cat}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: active
                        ? theme.colors.primary
                        : theme.colors.surface,
                      borderColor: active
                        ? theme.colors.primary
                        : theme.colors.border,
                    },
                  ]}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setSelectedCategory(cat);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`Filter by ${label}`}
                >
                  <Text
                    style={[
                      styles.filterText,
                      {
                        color: active
                          ? theme.colors.onPrimary
                          : theme.colors.textSecondary,
                      },
                    ]}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </>
      )}

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={[styles.errorText, { color: theme.colors.danger }]}>
            {error}
          </Text>
          <TouchableOpacity
            style={[
              styles.retryButton,
              { backgroundColor: theme.colors.primary },
            ]}
            onPress={loadMeals}
            accessibilityRole="button"
            accessibilityLabel="Retry loading meals"
          >
            <Text
              style={[styles.retryText, { color: theme.colors.onPrimary }]}
            >
              Retry
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <SectionList
          sections={activeSections}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <MealItem
              meal={item}
              onChange={loadMeals}
              showCategoryBadge={mode === "history"}
            />
          )}
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionHeader}>
              <Text
                style={[styles.sectionTitle, { color: theme.colors.text }]}
              >
                {section.title}
              </Text>
              <Text
                style={[
                  styles.sectionSubtitle,
                  { color: theme.colors.textSecondary },
                ]}
              >
                {section.subtitle}
              </Text>
            </View>
          )}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text
                style={[
                  styles.emptyText,
                  { color: theme.colors.textSecondary },
                ]}
              >
                {mode === "day"
                  ? "No meals logged for this date."
                  : meals.length === 0
                    ? "No meals logged yet."
                    : "No meals match your search or category filter."}
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
  },
  clearButton: {
    fontSize: 15,
    fontWeight: "600",
  },
  clearButtonDisabled: {
    opacity: 0.4,
  },
  segmented: {
    flexDirection: "row",
    borderRadius: RADII.pill,
    padding: 4,
    borderWidth: 1,
    marginBottom: 12,
  },
  segmentButton: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    alignItems: "center",
  },
  segmentText: {
    fontSize: 13,
    fontWeight: "700",
  },
  dateNav: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 8,
    marginBottom: 10,
  },
  navArrow: {
    padding: 6,
  },
  dateTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  daySummaryCard: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 12,
    marginBottom: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  daySummaryText: {
    fontSize: 16,
    fontWeight: "800",
  },
  daySummaryMacros: {
    fontSize: 12,
    fontWeight: "500",
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 0,
  },
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 10,
    marginBottom: 8,
  },
  filterChip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  filterText: {
    fontSize: 12,
    fontWeight: "600",
  },
  listContent: {
    paddingBottom: 32,
  },
  sectionHeader: {
    paddingTop: 14,
    paddingBottom: 8,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  sectionSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  emptyBox: {
    paddingTop: 36,
    alignItems: "center",
  },
  emptyText: {
    fontSize: 14,
    textAlign: "center",
  },
  centered: {
    flex: 1,
    justifyContent: "center",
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
