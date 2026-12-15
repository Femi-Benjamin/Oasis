import { formatNumber } from "@/services/nutrition";
import { useAppTheme } from "@/theme/ThemeContext";
import { RADII } from "@/theme/tokens";
import { roundNutritionValue } from "@/utils/validation";
import { StyleSheet, Text, View } from "react-native";

type CalorieHeroCardProps = {
  consumed: number;
  goal: number;
  mealCount: number;
};

export default function CalorieHeroCard({
  consumed,
  goal,
  mealCount,
}: CalorieHeroCardProps) {
  const { theme } = useAppTheme();

  const isOver = goal > 0 && consumed > goal;
  const remaining = goal > 0 ? Math.max(0, roundNutritionValue(goal - consumed)) : 0;
  const overage = isOver ? roundNutritionValue(consumed - goal) : 0;
  const progress = goal > 0 ? Math.min(1, Math.max(0, consumed / goal)) : 0;
  const pct = goal > 0 ? Math.round((consumed / goal) * 100) : 0;

  const mealLabel = mealCount === 1 ? "1 meal logged" : `${mealCount} meals logged`;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.card,
          borderColor: theme.colors.border,
        },
      ]}
      accessible
      accessibilityLabel={`Calories: ${formatNumber(consumed)} of ${formatNumber(goal)}. ${isOver ? `${formatNumber(overage)} over` : `${formatNumber(remaining)} remaining`}`}
    >
      <View style={styles.topRow}>
        <View>
          <Text style={[styles.eyebrow, { color: theme.colors.textSecondary }]}>
            TODAY&apos;S CALORIES
          </Text>
          <View style={styles.valueRow}>
            <Text style={[styles.consumed, { color: theme.colors.text }]}>
              {formatNumber(consumed)}
            </Text>
            <Text style={[styles.goal, { color: theme.colors.textSecondary }]}>
              / {formatNumber(goal)} kcal
            </Text>
          </View>
        </View>

        <View style={styles.remainingBox}>
          <Text
            style={[
              styles.remainingValue,
              {
                color: isOver ? theme.colors.danger : theme.colors.primary,
              },
            ]}
          >
            {isOver ? `+${formatNumber(overage)}` : formatNumber(remaining)}
          </Text>
          <Text
            style={[styles.remainingLabel, { color: theme.colors.textSecondary }]}
          >
            {isOver ? "kcal over" : "kcal left"}
          </Text>
        </View>
      </View>

      <View
        style={[
          styles.track,
          { backgroundColor: theme.colors.surfaceSecondary },
        ]}
      >
        <View
          style={[
            styles.fill,
            {
              width: `${Math.round(progress * 100)}%`,
              backgroundColor: isOver
                ? theme.colors.danger
                : theme.colors.highlight,
            },
          ]}
        />
      </View>

      <View style={styles.footer}>
        <Text style={[styles.footerText, { color: theme.colors.textSecondary }]}>
          {mealLabel}
        </Text>
        <Text style={[styles.footerText, { color: theme.colors.textSecondary }]}>
          {pct}% of daily goal
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.xl,
    padding: 18,
    borderWidth: 1,
    marginBottom: 12,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  valueRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
    marginTop: 4,
  },
  consumed: {
    fontSize: 32,
    fontWeight: "800",
  },
  goal: {
    fontSize: 14,
    fontWeight: "500",
  },
  remainingBox: {
    alignItems: "flex-end",
  },
  remainingValue: {
    fontSize: 20,
    fontWeight: "800",
  },
  remainingLabel: {
    fontSize: 11,
    fontWeight: "600",
  },
  track: {
    height: 10,
    borderRadius: 5,
    overflow: "hidden",
    marginTop: 14,
  },
  fill: {
    height: "100%",
    borderRadius: 5,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 10,
  },
  footerText: {
    fontSize: 12,
    fontWeight: "500",
  },
});
