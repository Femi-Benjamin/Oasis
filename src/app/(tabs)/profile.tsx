import GoalsModal from "@/components/GoalsModal";
import ReminderToggle from "@/components/ReminderToggle";
import WaterReminderControl from "@/components/WaterReminderControl";
import { DEFAULT_NUTRITION_GOALS, NUTRITION_LIMITS } from "@/constants/nutrition";
import {
  getNutritionGoals,
  resetNutritionGoals,
  saveNutritionGoals,
} from "@/storage/goals";
import { clearAllMeals, getMeals } from "@/storage/meals";
import { clearAllWaterEntries, getWaterEntries } from "@/storage/water";
import { useAppTheme } from "@/theme/ThemeContext";
import { RADII } from "@/theme/tokens";
import type { AppearanceMode, NutritionGoals, UnitSystem } from "@/types/meal";
import {
  triggerSelectionHaptic,
  triggerSuccessHaptic,
} from "@/utils/haptics";
import { sanitizeNumericInput } from "@/utils/validation";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  Alert,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { theme, preferences, setAppearance, updatePreferences } = useAppTheme();

  const [nameInput, setNameInput] = useState(preferences.userName);
  const [waterGoalInput, setWaterGoalInput] = useState(
    String(preferences.waterGoalMl),
  );
  const [goals, setGoals] = useState<NutritionGoals>(DEFAULT_NUTRITION_GOALS);
  const [goalsModalVisible, setGoalsModalVisible] = useState(false);

  useFocusEffect(
    useCallback(() => {
      getNutritionGoals()
        .then(setGoals)
        .catch(() => undefined);
      setNameInput(preferences.userName);
      setWaterGoalInput(String(preferences.waterGoalMl));
    }, [preferences.userName, preferences.waterGoalMl]),
  );

  const handleSaveName = async () => {
    await updatePreferences({ userName: nameInput });
    triggerSuccessHaptic();
    Alert.alert("Saved", "Display name updated.");
  };

  const handleSaveWaterGoal = async () => {
    const parsed = Number(waterGoalInput);
    if (
      !Number.isFinite(parsed) ||
      parsed < NUTRITION_LIMITS.minWaterGoalMl ||
      parsed > NUTRITION_LIMITS.maxWaterGoalMl
    ) {
      Alert.alert(
        "Invalid Water Goal",
        `Please enter a value between ${NUTRITION_LIMITS.minWaterGoalMl} ml and ${NUTRITION_LIMITS.maxWaterGoalMl} ml.`,
      );
      return;
    }
    await updatePreferences({ waterGoalMl: Math.round(parsed) });
    triggerSuccessHaptic();
    Alert.alert("Saved", "Daily water goal updated.");
  };

  const handleExportBackup = async () => {
    triggerSelectionHaptic();
    try {
      const [meals, water, currentGoals] = await Promise.all([
        getMeals(),
        getWaterEntries(),
        getNutritionGoals(),
      ]);
      const payload = JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          app: "OASIS",
          goals: currentGoals,
          meals,
          waterEntries: water,
        },
        null,
        2,
      );
      await Share.share({ message: payload, title: "OASIS Data Backup" });
    } catch {
      Alert.alert("Export Failed", "Could not export your data.");
    }
  };

  const handleClearAllData = () => {
    Alert.alert(
      "Clear All Data",
      "This will permanently delete all logged meals and water records from this device. This action cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete Everything",
          style: "destructive",
          onPress: async () => {
            await Promise.all([clearAllMeals(), clearAllWaterEntries()]);
            triggerSuccessHaptic();
            Alert.alert("Cleared", "All meal and water records were deleted.");
          },
        },
      ],
    );
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: Math.max(insets.top + 14, 36), paddingBottom: 40 },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={[styles.title, { color: theme.colors.text }]}>
        Profile &amp; Settings
      </Text>

      <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]}>
        PERSONALIZATION
      </Text>
      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.colors.card,
            borderColor: theme.colors.border,
          },
        ]}
      >
        <Text style={[styles.fieldTitle, { color: theme.colors.text }]}>
          Display Name (optional)
        </Text>
        <View style={styles.inlineRow}>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: theme.colors.surfaceSecondary,
                color: theme.colors.text,
                borderColor: theme.colors.border,
              },
            ]}
            placeholder="Your name"
            placeholderTextColor={theme.colors.textSecondary}
            value={nameInput}
            onChangeText={setNameInput}
            maxLength={50}
            accessibilityLabel="Display name"
          />
          <TouchableOpacity
            style={[
              styles.smallButton,
              { backgroundColor: theme.colors.primary },
            ]}
            onPress={handleSaveName}
            accessibilityRole="button"
            accessibilityLabel="Save display name"
          >
            <Text
              style={[
                styles.smallButtonText,
                { color: theme.colors.onPrimary },
              ]}
            >
              Save
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]}>
        APPEARANCE
      </Text>
      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.colors.card,
            borderColor: theme.colors.border,
          },
        ]}
      >
        <View style={styles.chipRow}>
          {(["system", "light", "dark"] as AppearanceMode[]).map((mode) => {
            const active = preferences.appearance === mode;
            const label =
              mode === "system" ? "System" : mode === "light" ? "Light" : "Dark";
            return (
              <TouchableOpacity
                key={mode}
                style={[
                  styles.choiceChip,
                  {
                    backgroundColor: active
                      ? theme.colors.primary
                      : theme.colors.surfaceSecondary,
                    borderColor: active
                      ? theme.colors.primary
                      : theme.colors.border,
                  },
                ]}
                onPress={() => {
                  triggerSelectionHaptic();
                  setAppearance(mode);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`Appearance ${label}`}
              >
                <Text
                  style={[
                    styles.choiceText,
                    {
                      color: active
                        ? theme.colors.onPrimary
                        : theme.colors.text,
                    },
                  ]}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]}>
        NUTRITION &amp; HYDRATION GOALS
      </Text>
      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.colors.card,
            borderColor: theme.colors.border,
          },
        ]}
      >
        <TouchableOpacity
          style={styles.actionRow}
          onPress={() => {
            triggerSelectionHaptic();
            setGoalsModalVisible(true);
          }}
          accessibilityRole="button"
          accessibilityLabel="Configure daily calorie and macro goals"
        >
          <View>
            <Text style={[styles.fieldTitle, { color: theme.colors.text }]}>
              Calorie &amp; Macro Targets
            </Text>
            <Text
              style={[
                styles.fieldSub,
                { color: theme.colors.textSecondary },
              ]}
            >
              {goals.calories} kcal • {goals.protein}g P • {goals.carbs}g C •{" "}
              {goals.fat}g F
            </Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={theme.colors.textSecondary}
          />
        </TouchableOpacity>

        <View
          style={[styles.divider, { backgroundColor: theme.colors.border }]}
        />

        <Text style={[styles.fieldTitle, { color: theme.colors.text }]}>
          Daily Water Goal (ml)
        </Text>
        <View style={styles.inlineRow}>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: theme.colors.surfaceSecondary,
                color: theme.colors.text,
                borderColor: theme.colors.border,
              },
            ]}
            keyboardType="numeric"
            value={waterGoalInput}
            onChangeText={(text) =>
              setWaterGoalInput(sanitizeNumericInput(text))
            }
            accessibilityLabel="Daily water goal in milliliters"
          />
          <TouchableOpacity
            style={[
              styles.smallButton,
              { backgroundColor: theme.colors.primary },
            ]}
            onPress={handleSaveWaterGoal}
            accessibilityRole="button"
            accessibilityLabel="Save water goal"
          >
            <Text
              style={[
                styles.smallButtonText,
                { color: theme.colors.onPrimary },
              ]}
            >
              Save
            </Text>
          </TouchableOpacity>
        </View>

        <View
          style={[styles.divider, { backgroundColor: theme.colors.border }]}
        />

        <Text style={[styles.fieldTitle, { color: theme.colors.text }]}>
          Water Display Unit
        </Text>
        <View style={[styles.chipRow, { marginTop: 8 }]}>
          {(["metric", "imperial"] as UnitSystem[]).map((unit) => {
            const active = preferences.unitSystem === unit;
            const label = unit === "metric" ? "Metric (ml)" : "Imperial (oz)";
            return (
              <TouchableOpacity
                key={unit}
                style={[
                  styles.choiceChip,
                  {
                    backgroundColor: active
                      ? theme.colors.primary
                      : theme.colors.surfaceSecondary,
                    borderColor: active
                      ? theme.colors.primary
                      : theme.colors.border,
                  },
                ]}
                onPress={() => {
                  triggerSelectionHaptic();
                  updatePreferences({ unitSystem: unit });
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text
                  style={[
                    styles.choiceText,
                    {
                      color: active
                        ? theme.colors.onPrimary
                        : theme.colors.text,
                    },
                  ]}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]}>
        NOTIFICATIONS
      </Text>
      <ReminderToggle />
      <WaterReminderControl />

      <Text style={[styles.sectionLabel, { color: theme.colors.textSecondary }]}>
        DATA MANAGEMENT
      </Text>
      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.colors.card,
            borderColor: theme.colors.border,
          },
        ]}
      >
        <TouchableOpacity
          style={styles.actionRow}
          onPress={handleExportBackup}
          accessibilityRole="button"
          accessibilityLabel="Export nutrition data backup"
        >
          <View style={styles.iconTitleRow}>
            <Ionicons
              name="download-outline"
              size={18}
              color={theme.colors.primary}
            />
            <Text style={[styles.fieldTitle, { color: theme.colors.text }]}>
              Export JSON Backup
            </Text>
          </View>
          <Ionicons
            name="share-outline"
            size={18}
            color={theme.colors.textSecondary}
          />
        </TouchableOpacity>

        <View
          style={[styles.divider, { backgroundColor: theme.colors.border }]}
        />

        <TouchableOpacity
          style={styles.actionRow}
          onPress={handleClearAllData}
          accessibilityRole="button"
          accessibilityLabel="Clear all meals and water records"
        >
          <View style={styles.iconTitleRow}>
            <Ionicons
              name="trash-outline"
              size={18}
              color={theme.colors.danger}
            />
            <Text style={[styles.fieldTitle, { color: theme.colors.danger }]}>
              Clear All Meals &amp; Water
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      <View style={styles.aboutBox}>
        <Text style={[styles.aboutText, { color: theme.colors.textSecondary }]}>
          OASIS v1.0.0 • Offline-first personal nutrition tracker
        </Text>
      </View>

      <GoalsModal
        visible={goalsModalVisible}
        goals={goals}
        onClose={() => setGoalsModalVisible(false)}
        onSave={async (next) => {
          const saved = await saveNutritionGoals(next);
          setGoals(saved);
        }}
        onReset={async () => {
          const reset = await resetNutritionGoals();
          setGoals(reset);
        }}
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
  title: {
    fontSize: 26,
    fontWeight: "800",
    marginBottom: 8,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
    marginTop: 20,
    marginBottom: 8,
  },
  card: {
    borderRadius: RADII.lg,
    padding: 16,
    borderWidth: 1,
  },
  fieldTitle: {
    fontSize: 15,
    fontWeight: "600",
  },
  fieldSub: {
    fontSize: 12,
    marginTop: 2,
  },
  inlineRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 8,
    alignItems: "center",
  },
  input: {
    flex: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    borderWidth: 1,
  },
  smallButton: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: RADII.md,
  },
  smallButtonText: {
    fontSize: 14,
    fontWeight: "700",
  },
  chipRow: {
    flexDirection: "row",
    gap: 8,
  },
  choiceChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: "center",
  },
  choiceText: {
    fontSize: 13,
    fontWeight: "700",
  },
  actionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 4,
  },
  iconTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  divider: {
    height: 1,
    marginVertical: 14,
  },
  aboutBox: {
    marginTop: 28,
    alignItems: "center",
  },
  aboutText: {
    fontSize: 12,
  },
});
