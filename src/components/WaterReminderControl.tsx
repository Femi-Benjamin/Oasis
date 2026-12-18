import { useAppTheme } from "@/theme/ThemeContext";
import { RADII } from "@/theme/tokens";
import type { WaterReminderMode } from "@/types/meal";
import { triggerSelectionHaptic } from "@/utils/haptics";
import {
  cancelWaterReminders,
  DEFAULT_WATER_REMINDER_HOURS,
  getWaterReminderHours,
  getVerifiedWaterReminderState,
  requestPermissions,
  saveWaterReminderHours,
  scheduleWaterReminders,
  type WaterReminderHours,
} from "@/utils/notifications";
import { useEffect, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

const OPTIONS: { value: WaterReminderMode; label: string }[] = [
  { value: "off", label: "Off" }, { value: "daily", label: "Daily" },
  { value: "hourly", label: "Hourly" }, { value: "half-hourly", label: "30 min" },
];
const START_HOURS = Array.from({ length: 17 }, (_, index) => index + 6);
const END_HOURS = Array.from({ length: 18 }, (_, index) => index + 6);

function formatHour(hour: number): string {
  return (hour % 12 || 12) + ":00 " + (hour < 12 ? "AM" : "PM");
}

export default function WaterReminderControl() {
  const { theme } = useAppTheme();
  const [mode, setMode] = useState<WaterReminderMode>("off");
  const [hours, setHours] = useState<WaterReminderHours>(DEFAULT_WATER_REMINDER_HOURS);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([getVerifiedWaterReminderState(), getWaterReminderHours()])
      .then(([verified, savedHours]) => { if (active) { setMode(verified); setHours(savedHours); } })
      .catch(() => { if (active) setMode("off"); });
    return () => { active = false; };
  }, []);

  const description = mode === "off" ? "No hydration reminders scheduled" :
    (mode === "half-hourly" ? "Every 30 minutes" : mode === "hourly" ? "Every hour" : "Daily check-ins") + " from " + formatHour(hours.startHour) + " to " + formatHour(hours.endHour);

  const changeHours = async (next: WaterReminderHours) => {
    if (busy) return;
    setBusy(true);
    try {
      if (mode === "off") await saveWaterReminderHours(next);
      else await scheduleWaterReminders(mode, next);
      setHours(next);
    } catch {
      Alert.alert("Reminder Error", "Could not update reminder hours. Please try again.");
      const [actual, saved] = await Promise.all([getVerifiedWaterReminderState().catch(() => "off" as const), getWaterReminderHours()]);
      setMode(actual); setHours(saved);
    } finally { setBusy(false); }
  };

  const handleSelect = async (nextMode: WaterReminderMode) => {
    if (busy || nextMode === mode) return;
    triggerSelectionHaptic(); setBusy(true);
    try {
      if (nextMode === "off") { await cancelWaterReminders(); setMode("off"); }
      else {
        if (!(await requestPermissions())) {
          setMode("off");
          Alert.alert("Notifications Disabled", "Enable notifications in device settings to receive hydration reminders.");
          return;
        }
        await scheduleWaterReminders(nextMode, hours); setMode(nextMode);
      }
    } catch {
      setMode(await getVerifiedWaterReminderState().catch(() => "off" as const));
      Alert.alert("Reminder Error", "Could not update hydration reminders. Please try again.");
    } finally { setBusy(false); }
  };

  const renderHourChoice = (kind: "start" | "end", hour: number) => {
    const active = kind === "start" ? hours.startHour === hour : hours.endHour === hour;
    const valid = kind === "start" ? hour < hours.endHour - 1 : hour > hours.startHour + 1 && hour - hours.startHour <= 16;
    const next = kind === "start" ? { ...hours, startHour: hour } : { ...hours, endHour: hour };
    return <TouchableOpacity key={kind + "-" + hour} style={[styles.hourChip, { backgroundColor: active ? theme.colors.water : theme.colors.surfaceSecondary, borderColor: active ? theme.colors.water : theme.colors.border, opacity: valid ? 1 : 0.45 }]} onPress={() => changeHours(next)} disabled={busy || !valid} accessibilityRole="button" accessibilityState={{ selected: active, disabled: busy || !valid }} accessibilityLabel={"Reminder " + kind + " " + formatHour(hour)}><Text style={{ color: active ? theme.colors.onPrimary : theme.colors.text, fontSize: 12 }}>{formatHour(hour)}</Text></TouchableOpacity>;
  };

  return <View style={[styles.container, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
    <Text style={[styles.label, { color: theme.colors.text }]}>Water Hydration Reminders</Text>
    <Text style={[styles.sublabel, { color: theme.colors.textSecondary }]}>{description}</Text>
    <Text style={[styles.hourHeading, { color: theme.colors.text }]}>Quiet hours</Text>
    <Text style={[styles.sublabel, { color: theme.colors.textSecondary }]}>Choose when reminders may be sent. Overnight hours are excluded.</Text>
    <Text style={[styles.hourLabel, { color: theme.colors.text }]}>Start</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hourRow}>{START_HOURS.map((hour) => renderHourChoice("start", hour))}</ScrollView>
    <Text style={[styles.hourLabel, { color: theme.colors.text }]}>Stop</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hourRow}>{END_HOURS.map((hour) => renderHourChoice("end", hour))}</ScrollView>
    <View style={styles.chipRow}>{OPTIONS.map((option) => {
      const active = mode === option.value;
      return <TouchableOpacity key={option.value} style={[styles.chip, { backgroundColor: active ? theme.colors.water : theme.colors.surfaceSecondary, borderColor: active ? theme.colors.water : theme.colors.border }]} onPress={() => handleSelect(option.value)} disabled={busy} accessibilityRole="button" accessibilityState={{ selected: active, disabled: busy }} accessibilityLabel={"Water reminder " + option.label}><Text style={[styles.chipText, { color: active ? theme.colors.onPrimary : theme.colors.text }]}>{option.label}</Text></TouchableOpacity>;
    })}</View>
  </View>;
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 16, paddingVertical: 14, borderRadius: RADII.lg, borderWidth: 1, marginTop: 10 },
  label: { fontSize: 15, fontWeight: "600" }, sublabel: { fontSize: 12, marginTop: 2, marginBottom: 8 },
  hourHeading: { fontSize: 13, fontWeight: "700", marginTop: 4 }, hourLabel: { fontSize: 12, fontWeight: "600", marginTop: 2 },
  hourRow: { flexDirection: "row", gap: 6, paddingVertical: 6 },
  hourChip: { minHeight: 44, paddingHorizontal: 10, borderRadius: RADII.md, borderWidth: 1, justifyContent: "center", alignItems: "center" },
  chipRow: { flexDirection: "row", gap: 8, marginTop: 8 }, chip: { flex: 1, minHeight: 48, borderRadius: RADII.md, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  chipText: { fontSize: 13, fontWeight: "700" },
});
