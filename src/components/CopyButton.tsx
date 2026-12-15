import { formatDailySummaryText } from "@/services/nutrition";
import { useAppTheme } from "@/theme/ThemeContext";
import { RADII } from "@/theme/tokens";
import type { DailyNutritionSummary, NutritionGoals } from "@/types/meal";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { Alert, StyleSheet, Text, TouchableOpacity } from "react-native";

type CopyButtonProps = {
  summary: DailyNutritionSummary;
  goals?: NutritionGoals;
};

export default function CopyButton({ summary, goals }: CopyButtonProps) {
  const { theme } = useAppTheme();

  const handleCopy = async () => {
    try {
      const text = formatDailySummaryText(summary, goals);
      await Clipboard.setStringAsync(text);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Copied!", "Today's macro summary copied to clipboard.");
    } catch {
      Alert.alert("Error", "Could not copy summary to clipboard.");
    }
  };

  return (
    <TouchableOpacity
      style={[
        styles.button,
        {
          backgroundColor: theme.colors.surfaceSecondary,
          borderColor: theme.colors.border,
        },
      ]}
      onPress={handleCopy}
      accessibilityRole="button"
      accessibilityLabel="Copy today's macro summary"
    >
      <Ionicons name="copy-outline" size={16} color={theme.colors.primary} />
      <Text style={[styles.text, { color: theme.colors.primary }]}>
        Copy Summary
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  text: {
    fontSize: 13,
    fontWeight: "600",
  },
});
