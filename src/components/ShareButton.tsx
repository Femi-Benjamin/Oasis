import { formatDailySummaryText } from "@/services/nutrition";
import { useAppTheme } from "@/theme/ThemeContext";
import type { DailyNutritionSummary, NutritionGoals } from "@/types/meal";
import { triggerSelectionHaptic } from "@/utils/haptics";
import { Ionicons } from "@expo/vector-icons";
import { Alert, Share, TouchableOpacity } from "react-native";

type ShareButtonProps = {
  summary: DailyNutritionSummary;
  goals?: NutritionGoals;
};

export default function ShareButton({ summary, goals }: ShareButtonProps) {
  const { theme } = useAppTheme();

  const handleShare = async () => {
    triggerSelectionHaptic();
    try {
      await Share.share({
        message: formatDailySummaryText(summary, goals),
      });
    } catch {
      Alert.alert("Error", "Could not open share dialog.");
    }
  };

  return (
    <TouchableOpacity
      onPress={handleShare}
      accessibilityRole="button"
      accessibilityLabel="Share today's macro summary"
      hitSlop={8}
    >
      <Ionicons name="share-outline" size={22} color={theme.colors.primary} />
    </TouchableOpacity>
  );
}
