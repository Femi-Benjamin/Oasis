import MealForm from "@/components/MealForm";
import { getMealById, updateMeal } from "@/storage/meals";
import { useAppTheme } from "@/theme/ThemeContext";
import type { CreateMealInput, Meal } from "@/types/meal";
import { triggerSelectionHaptic } from "@/utils/haptics";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export default function EditMealScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { theme } = useAppTheme();
  const [meal, setMeal] = useState<Meal | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const load = async () => {
      if (!id) {
        if (active) {
          setError("No meal selected.");
          setLoading(false);
        }
        return;
      }

      try {
        const found = await getMealById(id);
        if (!active) return;
        if (!found) {
          setError("Meal could not be found.");
        } else {
          setMeal(found);
        }
      } catch {
        if (active) {
          setError("Failed to load meal.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [id]);

  const handleUpdate = async (data: CreateMealInput) => {
    if (!meal) return;
    await updateMeal(meal.id, data);
    router.back();
  };

  if (loading) {
    return (
      <View
        style={[
          styles.centered,
          { backgroundColor: theme.colors.background },
        ]}
      >
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (error || !meal) {
    return (
      <View
        style={[
          styles.centered,
          { backgroundColor: theme.colors.background },
        ]}
      >
        <Text style={[styles.errorText, { color: theme.colors.text }]}>
          {error ?? "Meal not found."}
        </Text>
        <TouchableOpacity
          style={[
            styles.backButton,
            { backgroundColor: theme.colors.primary },
          ]}
          onPress={() => {
            triggerSelectionHaptic();
            router.back();
          }}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Text
            style={[styles.backButtonText, { color: theme.colors.onPrimary }]}
          >
            Go Back
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <MealForm
      key={meal.id}
      mode="edit"
      initialMeal={meal}
      onSubmit={handleUpdate}
      onCancel={() => router.back()}
    />
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  errorText: {
    fontSize: 16,
    textAlign: "center",
    marginBottom: 16,
  },
  backButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
  },
  backButtonText: {
    fontSize: 15,
    fontWeight: "600",
  },
});
