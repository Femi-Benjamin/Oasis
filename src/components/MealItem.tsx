import { MEAL_CATEGORY_LABELS } from "@/constants/nutrition";
import { formatNumber } from "@/services/nutrition";
import { deleteMeal, duplicateMeal, toggleMealFavorite } from "@/storage/meals";
import { useAppTheme } from "@/theme/ThemeContext";
import { RADII } from "@/theme/tokens";
import type { Meal } from "@/types/meal";
import {
  triggerSelectionHaptic,
  triggerSuccessHaptic,
} from "@/utils/haptics";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { memo } from "react";
import { Alert, StyleSheet, Text, TouchableOpacity, View } from "react-native";

type MealItemProps = {
  meal: Meal;
  onChange: () => void;
  showCategoryBadge?: boolean;
};

function formatMealTime(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms) || ms <= 0) return "";
  return new Date(ms).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function MealItemComponent({
  meal,
  onChange,
  showCategoryBadge = true,
}: MealItemProps) {
  const { theme } = useAppTheme();

  const confirmDelete = () => {
    triggerSelectionHaptic();
    Alert.alert(
      "Delete Meal",
      `Are you sure you want to delete "${meal.name}"?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteMeal(meal.id);
              triggerSuccessHaptic();
              onChange();
            } catch {
              Alert.alert("Error", "Could not delete meal. Please try again.");
            }
          },
        },
      ],
    );
  };

  const handleToggleFavorite = async () => {
    try {
      await toggleMealFavorite(meal.id);
      triggerSelectionHaptic();
      onChange();
    } catch {
      Alert.alert("Error", "Could not update favourite status.");
    }
  };

  const handleDuplicate = async () => {
    try {
      await duplicateMeal(meal.id, new Date(meal.createdAt));
      triggerSuccessHaptic();
      onChange();
    } catch {
      Alert.alert("Error", "Could not duplicate meal.");
    }
  };

  const handleEdit = () => {
    triggerSelectionHaptic();
    router.push({
      pathname: "/edit-meal",
      params: { id: meal.id },
    });
  };

  const timeLabel = formatMealTime(meal.createdAt);

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.card,
          borderColor: theme.colors.border,
        },
      ]}
    >
      <TouchableOpacity
        style={styles.content}
        onPress={handleEdit}
        onLongPress={confirmDelete}
        accessibilityRole="button"
        accessibilityLabel={`${meal.name}, ${MEAL_CATEGORY_LABELS[meal.category]}, ${formatNumber(meal.calories)} calories`}
        accessibilityHint="Tap to edit or long press to delete"
      >
        <View style={styles.topRow}>
          <Text
            style={[styles.name, { color: theme.colors.text }]}
            numberOfLines={1}
          >
            {meal.name}
          </Text>
          {showCategoryBadge ? (
            <View
              style={[
                styles.badge,
                { backgroundColor: theme.colors.surfaceSecondary },
              ]}
            >
              <Text
                style={[styles.badgeText, { color: theme.colors.primary }]}
              >
                {MEAL_CATEGORY_LABELS[meal.category]}
              </Text>
            </View>
          ) : null}
        </View>

        <Text style={[styles.macros, { color: theme.colors.textSecondary }]}>
          {formatNumber(meal.calories)} kcal • {formatNumber(meal.protein)}g P •{" "}
          {formatNumber(meal.carbs)}g C • {formatNumber(meal.fat)}g F
          {timeLabel ? ` • ${timeLabel}` : ""}
        </Text>

        {meal.notes ? (
          <Text
            style={[styles.notes, { color: theme.colors.textSecondary }]}
            numberOfLines={1}
          >
            {meal.notes}
          </Text>
        ) : null}
      </TouchableOpacity>

      <View style={styles.actions}>
        <TouchableOpacity
          onPress={handleToggleFavorite}
          style={styles.iconButton}
          accessibilityRole="button"
          accessibilityLabel={
            meal.isFavorite
              ? `Remove ${meal.name} from favourites`
              : `Mark ${meal.name} as favourite`
          }
          hitSlop={6}
        >
          <Ionicons
            name={meal.isFavorite ? "star" : "star-outline"}
            size={18}
            color={
              meal.isFavorite
                ? theme.colors.accent
                : theme.colors.textSecondary
            }
          />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={handleDuplicate}
          style={styles.iconButton}
          accessibilityRole="button"
          accessibilityLabel={`Duplicate ${meal.name}`}
          hitSlop={6}
        >
          <Ionicons
            name="duplicate-outline"
            size={17}
            color={theme.colors.primary}
          />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={confirmDelete}
          style={styles.iconButton}
          accessibilityRole="button"
          accessibilityLabel={`Delete ${meal.name}`}
          hitSlop={6}
        >
          <Ionicons
            name="trash-outline"
            size={17}
            color={theme.colors.danger}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const MealItem = memo(MealItemComponent);
export default MealItem;

const styles = StyleSheet.create({
  container: {
    borderRadius: RADII.md,
    padding: 14,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    borderWidth: 1,
  },
  content: {
    flex: 1,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  name: {
    fontSize: 15,
    fontWeight: "700",
    flexShrink: 1,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADII.pill,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "600",
  },
  macros: {
    fontSize: 12,
    marginTop: 4,
  },
  notes: {
    fontSize: 11,
    marginTop: 3,
    fontStyle: "italic",
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  iconButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
});
