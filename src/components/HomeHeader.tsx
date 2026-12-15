import { useAppTheme } from "@/theme/ThemeContext";
import { RADII } from "@/theme/tokens";
import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";

type HomeHeaderProps = {
  date: Date;
  userName?: string;
  currentStreak: number;
};

function getTimeGreeting(date: Date): string {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function HomeHeader({
  date,
  userName,
  currentStreak,
}: HomeHeaderProps) {
  const { theme } = useAppTheme();

  const currentDate = date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  const greeting = userName?.trim()
    ? `${getTimeGreeting(date)}, ${userName.trim()}`
    : getTimeGreeting(date);

  return (
    <View style={styles.container}>
      <View style={styles.textCol}>
        <Text style={[styles.greeting, { color: theme.colors.text }]}>
          {greeting}
        </Text>
        <Text style={[styles.date, { color: theme.colors.textSecondary }]}>
          {currentDate}
        </Text>
      </View>

      <View
        style={[
          styles.streakBadge,
          {
            backgroundColor: theme.colors.surfaceSecondary,
            borderColor: theme.colors.border,
          },
        ]}
        accessible
        accessibilityLabel={`${currentStreak} day logging streak`}
      >
        <Ionicons
          name="flame"
          size={15}
          color={currentStreak > 0 ? theme.colors.accent : theme.colors.textSecondary}
        />
        <Text style={[styles.streakText, { color: theme.colors.text }]}>
          {currentStreak}d streak
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
    gap: 12,
  },
  textCol: {
    flex: 1,
  },
  greeting: {
    fontSize: 22,
    fontWeight: "700",
  },
  date: {
    fontSize: 13,
    marginTop: 3,
  },
  streakBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  streakText: {
    fontSize: 12,
    fontWeight: "700",
  },
});
