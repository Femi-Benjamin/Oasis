import { ThemeProvider, useAppTheme } from "@/theme/ThemeContext";
import { refreshOutdatedReminderBranding } from "@/utils/notifications";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { Platform, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

function RootNavigator() {
  const { theme, preferencesLoaded } = useAppTheme();

  useEffect(() => {
    if (Platform.OS === "web") return;
    refreshOutdatedReminderBranding().catch((error: unknown) => {
      console.warn("Could not refresh notification branding.", error);
    });
  }, []);

  // Wait for saved appearance so a saved light/dark choice that differs from the
  // OS setting does not flash the wrong theme on launch.
  if (!preferencesLoaded) {
    return <View style={{ flex: 1, backgroundColor: theme.colors.background }} />;
  }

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
