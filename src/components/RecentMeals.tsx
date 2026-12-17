import { useAppTheme } from "@/theme/ThemeContext";
import { RADII } from "@/theme/tokens";
import type { Meal } from "@/types/meal";
import { triggerSelectionHaptic } from "@/utils/haptics";
import { router } from "expo-router";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import MealItem from "./MealItem";

type RecentMealsProps = {
  meals: Meal[];
  onChange: () => void;
};

export default function RecentMeals({ meals, onChange }: RecentMealsProps) {
  const { theme } = useAppTheme();

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
          Recent Meals Today
        </Text>
        <TouchableOpacity
          onPress={() => {
            triggerSelectionHaptic();
            router.navigate("/meals");
          }}
          accessibilityRole="button"
          accessibilityLabel="View full food diary"
        >
          <Text style={[styles.seeAll, { color: theme.colors.primary }]}>
            See Diary
          </Text>
        </TouchableOpacity>
      </View>

      {meals.length === 0 ? (
        <View
          style={[
            styles.emptyCard,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <Text
            style={[styles.empty, { color: theme.colors.textSecondary }]}
          >
            No meals logged today yet. Tap Add Meal to log your first meal.
          </Text>
        </View>
      ) : (
        meals
          .slice(0, 5)
          .map((meal) => (
            <MealItem key={meal.id} meal={meal} onChange={onChange} />
          ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: 22,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
  },
  seeAll: {
    fontSize: 13,
    fontWeight: "600",
  },
  emptyCard: {
    borderRadius: RADII.md,
    padding: 16,
    borderWidth: 1,
  },
  empty: {
    fontSize: 13,
    lineHeight: 19,
  },
});
