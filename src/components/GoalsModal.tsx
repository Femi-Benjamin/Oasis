import { DEFAULT_NUTRITION_GOALS } from "@/constants/nutrition";
import { useAppTheme } from "@/theme/ThemeContext";
import { RADII } from "@/theme/tokens";
import type { NutritionGoals } from "@/types/meal";
import {
  triggerSelectionHaptic,
  triggerSuccessHaptic,
} from "@/utils/haptics";
import {
  GoalsValidationErrors,
  sanitizeNumericInput,
  validateGoalsFormInput,
} from "@/utils/validation";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

type GoalsModalProps = {
  visible: boolean;
  goals: NutritionGoals;
  onClose: () => void;
  onSave: (goals: NutritionGoals) => Promise<void>;
  onReset: () => Promise<void>;
};

export default function GoalsModal({
  visible,
  goals,
  onClose,
  onSave,
  onReset,
}: GoalsModalProps) {
  const { theme } = useAppTheme();
  const [calories, setCalories] = useState(String(goals.calories));
  const [protein, setProtein] = useState(String(goals.protein));
  const [carbs, setCarbs] = useState(String(goals.carbs));
  const [fat, setFat] = useState(String(goals.fat));
  const [errors, setErrors] = useState<GoalsValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const resetFormFromGoals = () => {
    setCalories(String(goals.calories));
    setProtein(String(goals.protein));
    setCarbs(String(goals.carbs));
    setFat(String(goals.fat));
    setErrors({});
    setSubmitError(null);
  };

  const handleSave = async () => {
    if (saving) return;

    const result = validateGoalsFormInput({ calories, protein, carbs, fat });
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }

    setSaving(true);
    setErrors({});
    setSubmitError(null);
    try {
      await onSave(result.data);
      triggerSuccessHaptic();
      onClose();
    } catch {
      setSubmitError("Could not save nutrition goals. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (saving) return;
    setSaving(true);
    setErrors({});
    setSubmitError(null);
    try {
      await onReset();
      triggerSuccessHaptic();
      setCalories(String(DEFAULT_NUTRITION_GOALS.calories));
      setProtein(String(DEFAULT_NUTRITION_GOALS.protein));
      setCarbs(String(DEFAULT_NUTRITION_GOALS.carbs));
      setFat(String(DEFAULT_NUTRITION_GOALS.fat));
      onClose();
    } catch {
      setSubmitError("Could not reset nutrition goals.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onShow={resetFormFromGoals}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <Text style={[styles.title, { color: theme.colors.text }]}>
            Daily Nutrition Goals
          </Text>
          <Text
            style={[styles.subtitle, { color: theme.colors.textSecondary }]}
          >
            Configure your personal daily targets.
          </Text>

          {submitError ? (
            <Text style={[styles.errorBanner, { color: theme.colors.danger }]}>
              {submitError}
            </Text>
          ) : null}

          <Text style={[styles.label, { color: theme.colors.textSecondary }]}>
            Calories (kcal)
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: theme.colors.surfaceSecondary,
                color: theme.colors.text,
                borderColor: errors.calories
                  ? theme.colors.danger
                  : theme.colors.border,
              },
            ]}
            keyboardType="decimal-pad"
            value={calories}
            onChangeText={(text) => {
              setCalories(sanitizeNumericInput(text));
              setErrors((prev) => ({ ...prev, calories: undefined }));
            }}
            editable={!saving}
            accessibilityLabel="Daily calories goal"
          />
          {errors.calories ? (
            <Text style={[styles.errorText, { color: theme.colors.danger }]}>
              {errors.calories}
            </Text>
          ) : null}

          <View style={styles.row}>
            <View style={styles.rowItem}>
              <Text
                style={[styles.label, { color: theme.colors.textSecondary }]}
              >
                Protein (g)
              </Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.colors.surfaceSecondary,
                    color: theme.colors.text,
                    borderColor: errors.protein
                      ? theme.colors.danger
                      : theme.colors.border,
                  },
                ]}
                keyboardType="decimal-pad"
                value={protein}
                onChangeText={(text) => {
                  setProtein(sanitizeNumericInput(text));
                  setErrors((prev) => ({ ...prev, protein: undefined }));
                }}
                editable={!saving}
                accessibilityLabel="Daily protein goal in grams"
              />
              {errors.protein ? (
                <Text
                  style={[styles.errorText, { color: theme.colors.danger }]}
                >
                  {errors.protein}
                </Text>
              ) : null}
            </View>

            <View style={styles.rowItem}>
              <Text
                style={[styles.label, { color: theme.colors.textSecondary }]}
              >
                Carbs (g)
              </Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.colors.surfaceSecondary,
                    color: theme.colors.text,
                    borderColor: errors.carbs
                      ? theme.colors.danger
                      : theme.colors.border,
                  },
                ]}
                keyboardType="decimal-pad"
                value={carbs}
                onChangeText={(text) => {
                  setCarbs(sanitizeNumericInput(text));
                  setErrors((prev) => ({ ...prev, carbs: undefined }));
                }}
                editable={!saving}
                accessibilityLabel="Daily carbs goal in grams"
              />
              {errors.carbs ? (
                <Text
                  style={[styles.errorText, { color: theme.colors.danger }]}
                >
                  {errors.carbs}
                </Text>
              ) : null}
            </View>

            <View style={styles.rowItem}>
              <Text
                style={[styles.label, { color: theme.colors.textSecondary }]}
              >
                Fat (g)
              </Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.colors.surfaceSecondary,
                    color: theme.colors.text,
                    borderColor: errors.fat
                      ? theme.colors.danger
                      : theme.colors.border,
                  },
                ]}
                keyboardType="decimal-pad"
                value={fat}
                onChangeText={(text) => {
                  setFat(sanitizeNumericInput(text));
                  setErrors((prev) => ({ ...prev, fat: undefined }));
                }}
                editable={!saving}
                accessibilityLabel="Daily fat goal in grams"
              />
              {errors.fat ? (
                <Text
                  style={[styles.errorText, { color: theme.colors.danger }]}
                >
                  {errors.fat}
                </Text>
              ) : null}
            </View>
          </View>

          <View style={styles.actions}>
            <TouchableOpacity
              onPress={handleReset}
              disabled={saving}
              style={styles.resetButton}
              accessibilityRole="button"
              accessibilityLabel="Reset goals to default"
            >
              <Text
                style={[
                  styles.resetText,
                  { color: theme.colors.textSecondary },
                ]}
              >
                Reset Default
              </Text>
            </TouchableOpacity>

            <View style={styles.rightActions}>
              <TouchableOpacity
                onPress={() => {
                  triggerSelectionHaptic();
                  onClose();
                }}
                disabled={saving}
                style={styles.cancelButton}
                accessibilityRole="button"
                accessibilityLabel="Cancel"
              >
                <Text
                  style={[
                    styles.cancelText,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  Cancel
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleSave}
                disabled={saving}
                style={[
                  styles.saveButton,
                  { backgroundColor: theme.colors.primary },
                ]}
                accessibilityRole="button"
                accessibilityLabel="Save daily goals"
              >
                {saving ? (
                  <ActivityIndicator
                    size="small"
                    color={theme.colors.onPrimary}
                  />
                ) : (
                  <Text
                    style={[styles.saveText, { color: theme.colors.onPrimary }]}
                  >
                    Save
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.55)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
    padding: 20,
    paddingBottom: 32,
    borderTopWidth: 1,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
  },
  subtitle: {
    fontSize: 13,
    marginTop: 4,
    marginBottom: 12,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    marginTop: 12,
    marginBottom: 6,
  },
  input: {
    borderRadius: RADII.md,
    padding: 12,
    fontSize: 15,
    borderWidth: 1,
  },
  errorText: {
    fontSize: 11,
    marginTop: 4,
  },
  errorBanner: {
    fontSize: 13,
    marginBottom: 8,
  },
  row: {
    flexDirection: "row",
    gap: 10,
  },
  rowItem: {
    flex: 1,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 24,
  },
  rightActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  resetButton: {
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  resetText: {
    fontSize: 14,
    fontWeight: "600",
  },
  cancelButton: {
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  cancelText: {
    fontSize: 15,
    fontWeight: "600",
  },
  saveButton: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: RADII.md,
    minWidth: 78,
    alignItems: "center",
  },
  saveText: {
    fontSize: 15,
    fontWeight: "700",
  },
});
