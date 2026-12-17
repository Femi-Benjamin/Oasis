import { useAppTheme } from "@/theme/ThemeContext";
import { RADII } from "@/theme/tokens";
import type { UnitSystem } from "@/types/meal";
import { triggerSelectionHaptic } from "@/utils/haptics";
import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

type WaterCardProps = {
  totalMl: number;
  goalMl: number;
  unitSystem: UnitSystem;
  onAddWater: (amountMl: number) => void;
  onUndoLast?: () => void;
  canUndo?: boolean;
};

function formatWaterAmount(ml: number, unitSystem: UnitSystem): string {
  if (unitSystem === "imperial") {
    const oz = Math.round((ml / 29.5735) * 10) / 10;
    return `${oz} oz`;
  }
  return `${ml} ml`;
}

export default function WaterCard({
  totalMl,
  goalMl,
  unitSystem,
  onAddWater,
  onUndoLast,
  canUndo = false,
}: WaterCardProps) {
  const { theme } = useAppTheme();

  const progress = goalMl > 0 ? Math.min(1, totalMl / goalMl) : 0;
  const pct = goalMl > 0 ? Math.round((totalMl / goalMl) * 100) : 0;

  const quickAmounts =
    unitSystem === "imperial"
      ? [
          { label: "+8 oz", ml: 237 },
          { label: "+16 oz", ml: 473 },
        ]
      : [
          { label: "+250 ml", ml: 250 },
          { label: "+500 ml", ml: 500 },
        ];

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.card,
          borderColor: theme.colors.border,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Ionicons name="water" size={18} color={theme.colors.water} />
          <Text style={[styles.title, { color: theme.colors.text }]}>
            Hydration
          </Text>
        </View>
        <Text style={[styles.metrics, { color: theme.colors.textSecondary }]}>
          <Text style={[styles.metricBold, { color: theme.colors.text }]}>
            {formatWaterAmount(totalMl, unitSystem)}
          </Text>{" "}
          / {formatWaterAmount(goalMl, unitSystem)} ({pct}%)
        </Text>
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
              backgroundColor: theme.colors.water,
            },
          ]}
        />
      </View>

      <View style={styles.actionsRow}>
        {quickAmounts.map((item) => (
          <TouchableOpacity
            key={item.label}
            style={[
              styles.quickButton,
              {
                backgroundColor: theme.colors.surfaceSecondary,
                borderColor: theme.colors.border,
              },
            ]}
            onPress={() => {
              triggerSelectionHaptic();
              onAddWater(item.ml);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Add ${item.label} water`}
          >
            <Ionicons name="add" size={15} color={theme.colors.primary} />
            <Text style={[styles.quickText, { color: theme.colors.text }]}>
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}

        {canUndo && onUndoLast ? (
          <TouchableOpacity
            style={styles.undoButton}
            onPress={() => {
              triggerSelectionHaptic();
              onUndoLast();
            }}
            accessibilityRole="button"
            accessibilityLabel="Undo last water entry"
          >
            <Ionicons
              name="arrow-undo-outline"
              size={15}
              color={theme.colors.textSecondary}
            />
            <Text
              style={[styles.undoText, { color: theme.colors.textSecondary }]}
            >
              Undo
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.lg,
    padding: 16,
    borderWidth: 1,
    marginTop: 14,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  title: {
    fontSize: 15,
    fontWeight: "700",
  },
  metrics: {
    fontSize: 12,
  },
  metricBold: {
    fontWeight: "700",
    fontSize: 13,
  },
  track: {
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
    marginTop: 12,
  },
  fill: {
    height: "100%",
    borderRadius: 4,
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
  },
  quickButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  quickText: {
    fontSize: 13,
    fontWeight: "600",
  },
  undoButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginLeft: "auto",
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  undoText: {
    fontSize: 12,
    fontWeight: "600",
  },
});
