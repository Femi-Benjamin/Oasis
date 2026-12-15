import MealForm from "@/components/MealForm";
import { addMeal } from "@/storage/meals";
import type { CreateMealInput } from "@/types/meal";
import { router } from "expo-router";

export default function AddMealScreen() {
  const handleAddMeal = async (data: CreateMealInput) => {
    await addMeal(data);
    router.navigate("/");
  };

  return <MealForm mode="create" onSubmit={handleAddMeal} />;
}
