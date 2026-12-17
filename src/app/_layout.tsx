import { ThemeProvider, useAppTheme } from "@/theme/ThemeContext";
import { refreshOutdatedReminderBranding } from "@/utils/notifications";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

function RootNavigator() {
  const { theme } = useAppTheme();

  useEffect(() => {
    if (Platform.OS === "web") return;
    refreshOutdatedReminderBranding().catch((error: unknown) => {
      console.warn("Could not refresh notification branding.", error);
    });
  }, []);

  return (
    <>
      <StatusBar style={theme.isDark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="edit-meal"
          options={{ presentation: "modal", headerShown: false }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <RootNavigator />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
