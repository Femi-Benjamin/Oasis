import AsyncStorage from "@react-native-async-storage/async-storage";

const MEALS_STORAGE_KEY = "meals";

export type Meal = {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

type StoredMeal = Omit<Meal, "id"> & { id?: string };

function isMeal(value: unknown): value is StoredMeal {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  return (
    (!("id" in value) || typeof value.id === "string") &&
    "name" in value &&
    typeof value.name === "string" &&
    "calories" in value &&
    typeof value.calories === "number" &&
    Number.isFinite(value.calories) &&
    "protein" in value &&
    typeof value.protein === "number" &&
    Number.isFinite(value.protein) &&
    "carbs" in value &&
    typeof value.carbs === "number" &&
    Number.isFinite(value.carbs) &&
    "fat" in value &&
    typeof value.fat === "number" &&
    Number.isFinite(value.fat)
  );
}

export async function getMeals(): Promise<Meal[]> {
  const storedMeals = await AsyncStorage.getItem(MEALS_STORAGE_KEY);
  if (storedMeals === null) {
    return [];
  }

  const parsed: unknown = JSON.parse(storedMeals);
  if (!Array.isArray(parsed)) {
    throw new Error("Stored meal data is invalid.");
  }

  const storedMealsList: StoredMeal[] = [];
  for (const value of parsed) {
    if (!isMeal(value)) {
      throw new Error("Stored meal data is invalid.");
    }
    storedMealsList.push(value);
  }

  const meals = storedMealsList.map((meal) => ({
    ...meal,
    id: meal.id ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`,
  }));

  if (storedMealsList.some((meal) => meal.id === undefined)) {
    await AsyncStorage.setItem(MEALS_STORAGE_KEY, JSON.stringify(meals));
  }

  return meals;
}

export async function addMeal(meal: Omit<Meal, "id">): Promise<void> {
  const meals = await getMeals();
  await AsyncStorage.setItem(
    MEALS_STORAGE_KEY,
    JSON.stringify([
      ...meals,
      {
        ...meal,
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      },
    ]),
  );
}

export const deleteMeal = async (id: string): Promise<void> => {
  const meals = await getMeals();
  const filtered = meals.filter((meal) => meal.id !== id);
  await AsyncStorage.setItem(MEALS_STORAGE_KEY, JSON.stringify(filtered));
};

export const clearAllMeals = async (): Promise<void> => {
  await AsyncStorage.removeItem(MEALS_STORAGE_KEY);
};
