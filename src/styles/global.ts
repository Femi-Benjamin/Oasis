import { LIGHT_THEME } from "@/theme/tokens";
import { StyleSheet } from "react-native";

export const colors = {
  background: LIGHT_THEME.colors.background,
  header: LIGHT_THEME.colors.surface,
  surface: LIGHT_THEME.colors.surface,
  card: LIGHT_THEME.colors.card,
  primary: LIGHT_THEME.colors.primary,
  text: LIGHT_THEME.colors.text,
  textSecondary: LIGHT_THEME.colors.textSecondary,
  alert: LIGHT_THEME.colors.danger,
  success: LIGHT_THEME.colors.success,
};

export const globalStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop: 60,
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    color: colors.text,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.textSecondary,
    marginTop: 30,
    marginBottom: 16,
  },
  empty: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
});
