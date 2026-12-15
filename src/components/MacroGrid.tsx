import {
  calculateRemainingTargets,
  formatNumber,
} from "@/services/nutrition";
import { useAppTheme } from "@/theme/ThemeContext";
import type { NutritionGoals, NutritionTotals } from "@/types/meal";
import { roundNutritionValue } from "@/utils/validation";
import { StyleSheet, View } from "react-native";
import MacroCard from "./MacroCard";

type MacroGridProps = {
  totals: NutritionTotals;
  goals: NutritionGoals;
};

function getRemainingLabel(
  consumed: number,
  goal: number,
  remaining: number,
): { text: string; isOver: boolean; progress: number } {
  if (goal <= 0) {
    return {
      text: `${formatNumber(consumed)}g logged`,
      isOver: false,
      progress: consumed > 0 ? 1 : 0,
    };
  }

  const progress = consumed / goal;
  if (consumed > goal) {
    const over = roundNutritionValue(consumed - goal);
    return {
      text: `${formatNumber(over)}g over`,
      isOver: true,
      progress: 1,
    };
  }

  return {
    text: `${formatNumber(remaining)}g left`,
    isOver: false,
    progress,
  };
}

export default function MacroGrid({ totals, goals }: MacroGridProps) {
  const { theme } = useAppTheme();
  const remaining = calculateRemainingTargets(totals, goals);

  const proMeta = getRemainingLabel(
    totals.protein,
    goals.protein,
    remaining.protein,
  );
  const carbMeta = getRemainingLabel(
    totals.carbs,
    goals.carbs,
    remaining.carbs,
  );
  const fatMeta = getRemainingLabel(totals.fat, goals.fat, remaining.fat);

  return (
    <View style={styles.grid}>
      <MacroCard
        label="Protein"
        value={`${formatNumber(totals.protein)}g`}
        goal={`${formatNumber(goals.protein)}g`}
        remainingText={proMeta.text}
        progress={proMeta.progress}
        isOverGoal={proMeta.isOver}
        color={theme.colors.protein}
      />
      <MacroCard
        label="Carbs"
        value={`${formatNumber(totals.carbs)}g`}
        goal={`${formatNumber(goals.carbs)}g`}
        remainingText={carbMeta.text}
        progress={carbMeta.progress}
        isOverGoal={carbMeta.isOver}
        color={theme.colors.carbs}
      />
      <MacroCard
        label="Fat"
        value={`${formatNumber(totals.fat)}g`}
        goal={`${formatNumber(goals.fat)}g`}
        remainingText={fatMeta.text}
        progress={fatMeta.progress}
        isOverGoal={fatMeta.isOver}
        color={theme.colors.fat}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    gap: 10,
  },
});
