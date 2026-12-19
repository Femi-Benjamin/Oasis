import {
  MEAL_CATEGORIES,
  MEAL_CATEGORY_LABELS,
  NUTRITION_LIMITS,
} from "@/constants/nutrition";
import { getFavoriteMeals } from "@/storage/meals";
import {
  deleteMealTemplate,
  getMealTemplates,
  saveMealTemplate,
} from "@/storage/templates";
import { useAppTheme } from "@/theme/ThemeContext";
import { RADII } from "@/theme/tokens";
import type {
  CreateMealInput,
  Meal,
  MealCategory,
  MealTemplate,
} from "@/types/meal";
import {
  triggerSelectionHaptic,
  triggerSuccessHaptic,
} from "@/utils/haptics";
import {
  MealValidationErrors,
  sanitizeNumericInput,
  validateMealFormInput,
} from "@/utils/validation";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type MealFormProps = {
  mode: "create" | "edit";
  initialMeal?: Meal;
  onSubmit: (data: CreateMealInput) => Promise<void>;
  onCancel?: () => void;
};

type DayPreset = "today" | "yesterday";

export default function MealForm({
  mode,
  initialMeal,
  onSubmit,
  onCancel,
}: MealFormProps) {
  const insets = useSafeAreaInsets();
  const { theme } = useAppTheme();

  const [name, setName] = useState(initialMeal?.name ?? "");
  const [calories, setCalories] = useState(
    initialMeal ? String(initialMeal.calories) : "",
  );
  const [protein, setProtein] = useState(
    initialMeal ? String(initialMeal.protein) : "",
  );
  const [carbs, setCarbs] = useState(
    initialMeal ? String(initialMeal.carbs) : "",
  );
  const [fat, setFat] = useState(initialMeal ? String(initialMeal.fat) : "");
  const [category, setCategory] = useState<MealCategory>(
    initialMeal?.category ?? "lunch",
  );
  const [notes, setNotes] = useState(initialMeal?.notes ?? "");
  const [isFavorite, setIsFavorite] = useState(
    Boolean(initialMeal?.isFavorite),
  );
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [dayPreset, setDayPreset] = useState<DayPreset>("today");

  const [favorites, setFavorites] = useState<Meal[]>([]);
  const [templates, setTemplates] = useState<MealTemplate[]>([]);

  const [errors, setErrors] = useState<MealValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submittingRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      setSuccessMessage(null);
    }, []),
  );

  useEffect(() => {
    if (mode !== "create") return;
    let active = true;
    Promise.all([getFavoriteMeals(), getMealTemplates()])
      .then(([favs, tpls]) => {
        if (active) {
          setFavorites(favs.slice(0, 6));
          setTemplates(tpls.slice(0, 6));
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [mode]);

  const clearFieldError = (field: keyof MealValidationErrors) => {
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (submitError) setSubmitError(null);
    if (successMessage) setSuccessMessage(null);
  };

  const applyPresetMeal = (preset: {
    name: string;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    category: MealCategory;
    notes?: string;
  }) => {
    setName(preset.name);
    setCalories(String(preset.calories));
    setProtein(String(preset.protein));
    setCarbs(String(preset.carbs));
    setFat(String(preset.fat));
    setCategory(preset.category);
    setNotes(preset.notes ?? "");
    setErrors({});
    setSubmitError(null);
    triggerSelectionHaptic();
  };

  const handleDeleteTemplate = (tpl: MealTemplate) => {
    Alert.alert(
      "Remove Template",
      `Delete saved template "${tpl.name}"?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await deleteMealTemplate(tpl.id);
            setTemplates((prev) => prev.filter((item) => item.id !== tpl.id));
            triggerSuccessHaptic();
          },
        },
      ],
    );
  };

  const handleSubmit = async () => {
    if (submittingRef.current || isSubmitting) {
      return;
    }

    let createdAtIso = initialMeal?.createdAt;
    if (mode === "create") {
      const target = new Date();
      if (dayPreset === "yesterday") {
        target.setDate(target.getDate() - 1);
      }
      createdAtIso = target.toISOString();
    }

    const validation = validateMealFormInput({
      name,
      calories,
      protein,
      carbs,
      fat,
      category,
      notes,
      isFavorite,
      createdAt: createdAtIso,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      setSuccessMessage(null);
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setErrors({});
    setSubmitError(null);
    setSuccessMessage(null);

    try {
      await onSubmit(validation.data);

      // The meal is already saved at this point. A template failure must not
      // surface as a save error, or a retry would duplicate the meal.
      let templateFailed = false;
      if (mode === "create" && saveAsTemplate) {
        try {
          const createdTpl = await saveMealTemplate({
            name: validation.data.name,
            calories: validation.data.calories,
            protein: validation.data.protein,
            carbs: validation.data.carbs,
            fat: validation.data.fat,
            category: validation.data.category,
            notes: validation.data.notes,
          });
          setTemplates((prev) => [createdTpl, ...prev].slice(0, 6));
        } catch {
          templateFailed = true;
        }
      }

      triggerSuccessHaptic();

      if (mode === "create") {
        setName("");
        setCalories("");
        setProtein("");
        setCarbs("");
        setFat("");
        setCategory("lunch");
        setNotes("");
        setIsFavorite(false);
        setSaveAsTemplate(false);
        setDayPreset("today");
        setSuccessMessage(
          templateFailed
            ? "Meal added, but the template could not be saved."
            : "Meal added successfully!",
        );
      } else {
        setSuccessMessage("Meal updated successfully!");
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Could not save your meal. Please try again.";
      setSubmitError(message);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: theme.colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.content,
          { paddingTop: Math.max(insets.top + 16, 40), paddingBottom: 40 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.headerRow}>
          <Text style={[styles.title, { color: theme.colors.text }]}>
            {mode === "create" ? "Add Meal" : "Edit Meal"}
          </Text>
          {onCancel ? (
            <TouchableOpacity
              onPress={() => {
                triggerSelectionHaptic();
                onCancel();
              }}
              accessibilityRole="button"
              accessibilityLabel="Cancel editing meal"
              style={styles.cancelButton}
            >
              <Text
                style={[styles.cancelText, { color: theme.colors.primary }]}
              >
                Cancel
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {mode === "create" && (templates.length > 0 || favorites.length > 0) ? (
          <View style={styles.quickFillSection}>
            {templates.length > 0 ? (
              <>
                <Text
                  style={[
                    styles.quickFillLabel,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  Saved Templates (tap to fill, hold to delete)
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipScroll}
                >
                  {templates.map((tpl) => (
                    <TouchableOpacity
                      key={tpl.id}
                      style={[
                        styles.presetChip,
                        {
                          backgroundColor: theme.colors.surface,
                          borderColor: theme.colors.border,
                        },
                      ]}
                      onPress={() => applyPresetMeal(tpl)}
                      onLongPress={() => handleDeleteTemplate(tpl)}
                      accessibilityRole="button"
                      accessibilityLabel={`Fill from template ${tpl.name}`}
                    >
                      <Ionicons
                        name="bookmark-outline"
                        size={14}
                        color={theme.colors.primary}
                      />
                      <Text
                        style={[
                          styles.presetText,
                          { color: theme.colors.text },
                        ]}
                      >
                        {tpl.name} ({tpl.calories})
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            ) : null}

            {favorites.length > 0 ? (
              <>
                <Text
                  style={[
                    styles.quickFillLabel,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  Favourites
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipScroll}
                >
                  {favorites.map((fav) => (
                    <TouchableOpacity
                      key={fav.id}
                      style={[
                        styles.presetChip,
                        {
                          backgroundColor: theme.colors.surface,
                          borderColor: theme.colors.border,
                        },
                      ]}
                      onPress={() => applyPresetMeal(fav)}
                      accessibilityRole="button"
                      accessibilityLabel={`Fill from favourite ${fav.name}`}
                    >
                      <Ionicons
                        name="star"
                        size={13}
                        color={theme.colors.accent}
                      />
                      <Text
                        style={[
                          styles.presetText,
                          { color: theme.colors.text },
                        ]}
                      >
                        {fav.name} ({fav.calories})
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            ) : null}
          </View>
        ) : null}

        {successMessage ? (
          <View
            style={[
              styles.banner,
              {
                backgroundColor: theme.colors.surfaceSecondary,
                borderColor: theme.colors.success,
              },
            ]}
            accessibilityRole="alert"
          >
            <Text style={[styles.bannerText, { color: theme.colors.success }]}>
              {successMessage}
            </Text>
          </View>
        ) : null}

        {submitError ? (
          <View
            style={[
              styles.banner,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.danger,
              },
            ]}
            accessibilityRole="alert"
          >
            <Text style={[styles.bannerText, { color: theme.colors.danger }]}>
              {submitError}
            </Text>
          </View>
        ) : null}

        <Text style={[styles.fieldLabel, { color: theme.colors.textSecondary }]}>
          Meal Name *
        </Text>
        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: theme.colors.surface,
              color: theme.colors.text,
              borderColor: errors.name
                ? theme.colors.danger
                : theme.colors.border,
            },
          ]}
          placeholder="e.g., Grilled Chicken Bowl"
          placeholderTextColor={theme.colors.textSecondary}
          value={name}
          onChangeText={(text) => {
            setName(text);
            clearFieldError("name");
          }}
          maxLength={NUTRITION_LIMITS.maxNameLength}
          editable={!isSubmitting}
          returnKeyType="next"
          accessibilityLabel="Meal name"
        />
        {errors.name ? (
          <Text style={[styles.errorText, { color: theme.colors.danger }]}>
            {errors.name}
          </Text>
        ) : null}

        <Text style={[styles.fieldLabel, { color: theme.colors.textSecondary }]}>
          Category *
        </Text>
        <View style={styles.categoryRow} accessibilityRole="radiogroup">
          {MEAL_CATEGORIES.map((item) => {
            const selected = category === item;
            return (
              <TouchableOpacity
                key={item}
                style={[
                  styles.categoryChip,
                  {
                    backgroundColor: selected
                      ? theme.colors.primary
                      : theme.colors.surface,
                    borderColor: selected
                      ? theme.colors.primary
                      : theme.colors.border,
                  },
                ]}
                onPress={() => {
                  triggerSelectionHaptic();
                  setCategory(item);
                  clearFieldError("category");
                }}
                disabled={isSubmitting}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={MEAL_CATEGORY_LABELS[item]}
              >
                <Text
                  style={[
                    styles.categoryText,
                    {
                      color: selected
                        ? theme.colors.onPrimary
                        : theme.colors.textSecondary,
                    },
                  ]}
                >
                  {MEAL_CATEGORY_LABELS[item]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        {errors.category ? (
          <Text style={[styles.errorText, { color: theme.colors.danger }]}>
            {errors.category}
          </Text>
        ) : null}

        {mode === "create" ? (
          <>
            <Text
              style={[styles.fieldLabel, { color: theme.colors.textSecondary }]}
            >
              Date
            </Text>
            <View style={styles.categoryRow}>
              {(["today", "yesterday"] as const).map((preset) => {
                const selected = dayPreset === preset;
                return (
                  <TouchableOpacity
                    key={preset}
                    style={[
                      styles.categoryChip,
                      {
                        backgroundColor: selected
                          ? theme.colors.surfaceSecondary
                          : theme.colors.surface,
                        borderColor: selected
                          ? theme.colors.primary
                          : theme.colors.border,
                      },
                    ]}
                    onPress={() => {
                      triggerSelectionHaptic();
                      setDayPreset(preset);
                    }}
                    disabled={isSubmitting}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                  >
                    <Text
                      style={[
                        styles.categoryText,
                        {
                          color: selected
                            ? theme.colors.primary
                            : theme.colors.textSecondary,
                        },
                      ]}
                    >
                      {preset === "today" ? "Today" : "Yesterday"}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        ) : null}

        <Text style={[styles.fieldLabel, { color: theme.colors.textSecondary }]}>
          Calories (kcal) *
        </Text>
        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: theme.colors.surface,
              color: theme.colors.text,
              borderColor: errors.calories
                ? theme.colors.danger
                : theme.colors.border,
            },
          ]}
          placeholder="e.g., 450"
          placeholderTextColor={theme.colors.textSecondary}
          keyboardType="decimal-pad"
          value={calories}
          onChangeText={(text) => {
            setCalories(sanitizeNumericInput(text));
            clearFieldError("calories");
          }}
          editable={!isSubmitting}
          accessibilityLabel="Calories"
        />
        {errors.calories ? (
          <Text style={[styles.errorText, { color: theme.colors.danger }]}>
            {errors.calories}
          </Text>
        ) : null}

        <View style={styles.row}>
          <View style={styles.rowItem}>
            <Text
              style={[styles.fieldLabel, { color: theme.colors.textSecondary }]}
            >
              Protein (g)
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: theme.colors.surface,
                  color: theme.colors.text,
                  borderColor: errors.protein
                    ? theme.colors.danger
                    : theme.colors.border,
                },
              ]}
              placeholder="0"
              placeholderTextColor={theme.colors.textSecondary}
              keyboardType="decimal-pad"
              value={protein}
              onChangeText={(text) => {
                setProtein(sanitizeNumericInput(text));
                clearFieldError("protein");
              }}
              editable={!isSubmitting}
              accessibilityLabel="Protein in grams"
            />
            {errors.protein ? (
              <Text style={[styles.errorText, { color: theme.colors.danger }]}>
                {errors.protein}
              </Text>
            ) : null}
          </View>

          <View style={styles.rowItem}>
            <Text
              style={[styles.fieldLabel, { color: theme.colors.textSecondary }]}
            >
              Carbs (g)
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: theme.colors.surface,
                  color: theme.colors.text,
                  borderColor: errors.carbs
                    ? theme.colors.danger
                    : theme.colors.border,
                },
              ]}
              placeholder="0"
              placeholderTextColor={theme.colors.textSecondary}
              keyboardType="decimal-pad"
              value={carbs}
              onChangeText={(text) => {
                setCarbs(sanitizeNumericInput(text));
                clearFieldError("carbs");
              }}
              editable={!isSubmitting}
              accessibilityLabel="Carbs in grams"
            />
            {errors.carbs ? (
              <Text style={[styles.errorText, { color: theme.colors.danger }]}>
                {errors.carbs}
              </Text>
            ) : null}
          </View>

          <View style={styles.rowItem}>
            <Text
              style={[styles.fieldLabel, { color: theme.colors.textSecondary }]}
            >
              Fat (g)
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: theme.colors.surface,
                  color: theme.colors.text,
                  borderColor: errors.fat
                    ? theme.colors.danger
                    : theme.colors.border,
                },
              ]}
              placeholder="0"
              placeholderTextColor={theme.colors.textSecondary}
              keyboardType="decimal-pad"
              value={fat}
              onChangeText={(text) => {
                setFat(sanitizeNumericInput(text));
                clearFieldError("fat");
              }}
              editable={!isSubmitting}
              accessibilityLabel="Fat in grams"
            />
            {errors.fat ? (
              <Text style={[styles.errorText, { color: theme.colors.danger }]}>
                {errors.fat}
              </Text>
            ) : null}
          </View>
        </View>

        <Text style={[styles.fieldLabel, { color: theme.colors.textSecondary }]}>
          Notes (optional)
        </Text>
        <TextInput
          style={[
            styles.input,
            styles.notesInput,
            {
              backgroundColor: theme.colors.surface,
              color: theme.colors.text,
              borderColor: theme.colors.border,
            },
          ]}
          placeholder="Portion details, ingredients, or how you felt..."
          placeholderTextColor={theme.colors.textSecondary}
          value={notes}
          onChangeText={setNotes}
          maxLength={NUTRITION_LIMITS.maxNotesLength}
          multiline
          editable={!isSubmitting}
          accessibilityLabel="Optional meal notes"
        />

        <View
          style={[
            styles.togglesCard,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <View style={styles.toggleRow}>
            <Text style={[styles.toggleLabel, { color: theme.colors.text }]}>
              Mark as Favourite
            </Text>
            <Switch
              value={isFavorite}
              onValueChange={(value) => {
                triggerSelectionHaptic();
                setIsFavorite(value);
              }}
              trackColor={{
                false: theme.colors.surfaceSecondary,
                true: theme.colors.accent,
              }}
              thumbColor={theme.colors.surface}
              accessibilityLabel="Mark meal as favourite"
            />
          </View>

          {mode === "create" ? (
            <View
              style={[
                styles.toggleRow,
                styles.toggleDivider,
                { borderTopColor: theme.colors.border },
              ]}
            >
              <Text style={[styles.toggleLabel, { color: theme.colors.text }]}>
                Save as Reusable Template
              </Text>
              <Switch
                value={saveAsTemplate}
                onValueChange={(value) => {
                  triggerSelectionHaptic();
                  setSaveAsTemplate(value);
                }}
                trackColor={{
                  false: theme.colors.surfaceSecondary,
                  true: theme.colors.primary,
                }}
                thumbColor={theme.colors.surface}
                accessibilityLabel="Save meal as reusable template"
              />
            </View>
          ) : null}
        </View>

        <TouchableOpacity
          style={[
            styles.button,
            { backgroundColor: theme.colors.primary },
            isSubmitting ? styles.buttonDisabled : undefined,
          ]}
          onPress={handleSubmit}
          disabled={isSubmitting}
          accessibilityRole="button"
          accessibilityLabel={mode === "create" ? "Add Meal" : "Save Changes"}
          accessibilityState={{ disabled: isSubmitting, busy: isSubmitting }}
        >
          {isSubmitting ? (
            <ActivityIndicator color={theme.colors.onPrimary} />
          ) : (
            <Text
              style={[styles.buttonText, { color: theme.colors.onPrimary }]}
            >
              {mode === "create" ? "Add Meal" : "Save Changes"}
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
  },
  cancelButton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  cancelText: {
    fontSize: 16,
    fontWeight: "600",
  },
  quickFillSection: {
    marginTop: 8,
    marginBottom: 4,
  },
  quickFillLabel: {
    fontSize: 12,
    fontWeight: "600",
    marginTop: 8,
    marginBottom: 6,
  },
  chipScroll: {
    gap: 8,
  },
  presetChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  presetText: {
    fontSize: 13,
    fontWeight: "600",
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "700",
    marginTop: 16,
    marginBottom: 6,
  },
  input: {
    padding: 14,
    borderRadius: RADII.md,
    fontSize: 15,
    borderWidth: 1,
  },
  notesInput: {
    minHeight: 72,
    textAlignVertical: "top",
  },
  errorText: {
    fontSize: 12,
    marginTop: 4,
  },
  categoryRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  categoryChip: {
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  categoryText: {
    fontSize: 13,
    fontWeight: "600",
  },
  row: {
    flexDirection: "row",
    gap: 10,
  },
  rowItem: {
    flex: 1,
  },
  togglesCard: {
    borderRadius: RADII.md,
    borderWidth: 1,
    marginTop: 18,
    paddingHorizontal: 14,
  },
  toggleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
  },
  toggleDivider: {
    borderTopWidth: 1,
  },
  toggleLabel: {
    fontSize: 14,
    fontWeight: "600",
  },
  button: {
    padding: 16,
    borderRadius: RADII.lg,
    alignItems: "center",
    marginTop: 24,
    minHeight: 54,
    justifyContent: "center",
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "700",
  },
  banner: {
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 12,
    marginTop: 12,
  },
  bannerText: {
    fontSize: 13,
    fontWeight: "600",
  },
});
