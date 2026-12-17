import { useAppTheme } from "@/theme/ThemeContext";
import { RADII } from "@/theme/tokens";
import { triggerSelectionHaptic } from "@/utils/haptics";
import {
  cancelMealReminders,
  getVerifiedReminderState,
  requestPermissions,
  scheduleMealReminders,
} from "@/utils/notifications";
import { useEffect, useState } from "react";
import { Alert, StyleSheet, Switch, Text, View } from "react-native";

export default function ReminderToggle() {
  const { theme } = useAppTheme();
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const verified = await getVerifiedReminderState();
        if (active) {
          setEnabled(verified);
        }
      } catch {
        if (active) {
          setEnabled(false);
        }
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const toggle = async (value: boolean) => {
    if (busy) return;
    triggerSelectionHaptic();
    setBusy(true);

    try {
      if (value) {
        const granted = await requestPermissions();
        if (!granted) {
          setEnabled(false);
          Alert.alert(
            "Notifications Disabled",
            "Please enable notification permissions in your device settings to receive meal reminders.",
          );
          return;
        }
        await scheduleMealReminders();
        setEnabled(true);
      } else {
        await cancelMealReminders();
        setEnabled(false);
      }
    } catch {
      const actualState = await getVerifiedReminderState().catch(() => false);
      setEnabled(actualState);
      Alert.alert(
        "Reminder Error",
        "Could not update meal reminders. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.card,
          borderColor: theme.colors.border,
        },
      ]}
    >
      <View style={styles.textCol}>
        <Text style={[styles.label, { color: theme.colors.text }]}>
          Meal Reminders
        </Text>
        <Text style={[styles.sublabel, { color: theme.colors.textSecondary }]}>
          Daily lunch (12:00) &amp; dinner (18:00) notifications
        </Text>
      </View>
      <Switch
        value={enabled}
        onValueChange={toggle}
        disabled={busy}
        trackColor={{
          false: theme.colors.surfaceSecondary,
          true: theme.colors.primary,
        }}
        thumbColor={theme.colors.surface}
        accessibilityLabel="Toggle daily meal reminders"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: RADII.lg,
    borderWidth: 1,
  },
  textCol: {
    flex: 1,
    paddingRight: 12,
  },
  label: {
    fontSize: 15,
    fontWeight: "600",
  },
  sublabel: {
    fontSize: 12,
    marginTop: 2,
  },
});
