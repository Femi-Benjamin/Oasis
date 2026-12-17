import { useAppTheme } from "@/theme/ThemeContext";
import { RADII } from "@/theme/tokens";
import type { WaterReminderMode } from "@/types/meal";
import { triggerSelectionHaptic } from "@/utils/haptics";
import {
  cancelWaterReminders,
  getVerifiedWaterReminderState,
  requestPermissions,
  scheduleWaterReminders,
} from "@/utils/notifications";
import { useEffect, useState } from "react";
import { Alert, StyleSheet, Text, TouchableOpacity, View } from "react-native";

const OPTIONS: { value: WaterReminderMode; label: string }[] = [
  { value: "off", label: "Off" },
  { value: "daily", label: "Daily" },
  { value: "hourly", label: "Hourly" },
  { value: "half-hourly", label: "30 min" },
];

export default function WaterReminderControl() {
  const { theme } = useAppTheme();
  const [mode, setMode] = useState<WaterReminderMode>("off");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    getVerifiedWaterReminderState()
      .then((verified) => {
        if (active) setMode(verified);
      })
      .catch(() => {
        if (active) setMode("off");
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSelect = async (nextMode: WaterReminderMode) => {
    if (busy || nextMode === mode) return;
    triggerSelectionHaptic();
    setBusy(true);

    try {
      if (nextMode === "off") {
        await cancelWaterReminders();
        setMode("off");
      } else {
        const granted = await requestPermissions();
        if (!granted) {
          setMode("off");
          Alert.alert(
            "Notifications Disabled",
            "Please enable notification permissions in your device settings to receive hydration reminders.",
          );
          return;
        }
        await scheduleWaterReminders(nextMode);
        setMode(nextMode);
      }
    } catch {
      const actual = await getVerifiedWaterReminderState().catch(
        () => "off" as const,
      );
      setMode(actual);
      Alert.alert(
        "Reminder Error",
        "Could not update hydration reminders. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  const description =
    mode === "half-hourly"
      ? "Reminder every 30 minutes to drink water"
      : mode === "hourly"
      ? "Every hour reminder to drink water"
      : mode === "daily"
        ? "Daily check-ins at 10:00 AM & 4:00 PM"
        : "No hydration reminders scheduled";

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
      <Text style={[styles.label, { color: theme.colors.text }]}>
        Water Hydration Reminders
      </Text>
      <Text style={[styles.sublabel, { color: theme.colors.textSecondary }]}>
        {description}
      </Text>

      <View style={styles.chipRow}>
        {OPTIONS.map((opt) => {
          const active = mode === opt.value;
          return (
            <TouchableOpacity
              key={opt.value}
              style={[
                styles.chip,
                {
                  backgroundColor: active
                    ? theme.colors.water
                    : theme.colors.surfaceSecondary,
                  borderColor: active
                    ? theme.colors.water
                    : theme.colors.border,
                },
              ]}
              onPress={() => handleSelect(opt.value)}
              disabled={busy}
              accessibilityRole="button"
              accessibilityState={{ selected: active, disabled: busy }}
              accessibilityLabel={`Water reminder ${opt.label}`}
            >
              <Text
                style={[
                  styles.chipText,
                  {
                    color: active
                      ? theme.colors.onPrimary
                      : theme.colors.text,
                  },
                ]}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: RADII.lg,
    borderWidth: 1,
    marginTop: 10,
  },
  label: {
    fontSize: 15,
    fontWeight: "600",
  },
  sublabel: {
    fontSize: 12,
    marginTop: 2,
    marginBottom: 12,
  },
  chipRow: {
    flexDirection: "row",
    gap: 8,
  },
  chip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: "center",
  },
  chipText: {
    fontSize: 13,
    fontWeight: "700",
  },
});
