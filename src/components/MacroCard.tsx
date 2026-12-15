import { useAppTheme } from "@/theme/ThemeContext";
import { RADII } from "@/theme/tokens";
import { StyleSheet, Text, View } from "react-native";

type MacroCardProps = {
  label: string;
  value: string;
  goal: string;
  remainingText: string;
  progress: number;
  isOverGoal?: boolean;
  color: string;
};

export default function MacroCard({
  label,
  value,
  goal,
  remainingText,
  progress,
  isOverGoal = false,
  color,
}: MacroCardProps) {
  const { theme } = useAppTheme();
  const clampedProgress = Math.max(0, Math.min(1, progress));

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.card,
          borderColor: theme.colors.border,
          borderTopColor: color,
        },
      ]}
      accessible
      accessibilityLabel={`${label}: ${value} of ${goal}. ${remainingText}`}
    >
      <Text style={[styles.label, { color: theme.colors.textSecondary }]}>
        {label}
      </Text>
      <Text style={[styles.value, { color: theme.colors.text }]}>{value}</Text>
      <Text style={[styles.goal, { color: theme.colors.textSecondary }]}>
        / {goal}
      </Text>

      <View
        style={[
          styles.progressTrack,
          { backgroundColor: theme.colors.surfaceSecondary },
        ]}
      >
        <View
          style={[
            styles.progressFill,
            {
              width: `${Math.round(clampedProgress * 100)}%`,
              backgroundColor: isOverGoal ? theme.colors.danger : color,
            },
          ]}
        />
      </View>

      <Text
        style={[
          styles.remaining,
          {
            color: isOverGoal
              ? theme.colors.danger
              : theme.colors.textSecondary,
          },
        ]}
        numberOfLines={1}
      >
        {remainingText}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.lg,
    padding: 12,
    flex: 1,
    borderWidth: 1,
    borderTopWidth: 3,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
  },
  value: {
    fontSize: 20,
    fontWeight: "800",
    marginTop: 4,
  },
  goal: {
    fontSize: 11,
    marginTop: 1,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
    marginTop: 10,
  },
  progressFill: {
    height: "100%",
    borderRadius: 3,
  },
  remaining: {
    fontSize: 11,
    marginTop: 6,
    fontWeight: "500",
  },
});
