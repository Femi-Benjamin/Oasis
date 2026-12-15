import {
  DEFAULT_USER_PREFERENCES,
  getUserPreferences,
  saveUserPreferences,
} from "@/storage/preferences";
import { AppTheme, DARK_THEME, LIGHT_THEME } from "@/theme/tokens";
import type { AppearanceMode, UserPreferences } from "@/types/meal";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useColorScheme } from "react-native";

type ThemeContextValue = {
  theme: AppTheme;
  preferences: UserPreferences;
  preferencesLoaded: boolean;
  setAppearance: (mode: AppearanceMode) => Promise<void>;
  updatePreferences: (updates: Partial<UserPreferences>) => Promise<void>;
};

const ThemeContext = createContext<ThemeContextValue>({
  theme: LIGHT_THEME,
  preferences: DEFAULT_USER_PREFERENCES,
  preferencesLoaded: false,
  setAppearance: async () => undefined,
  updatePreferences: async () => undefined,
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [preferences, setPreferences] = useState<UserPreferences>(
    DEFAULT_USER_PREFERENCES,
  );
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    getUserPreferences()
      .then((loaded) => {
        if (active) {
          setPreferences(loaded);
          setPreferencesLoaded(true);
        }
      })
      .catch(() => {
        if (active) {
          setPreferencesLoaded(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const updatePreferences = useCallback(
    async (updates: Partial<UserPreferences>) => {
      const next = await saveUserPreferences(updates);
      setPreferences(next);
    },
    [],
  );

  const setAppearance = useCallback(
    async (appearance: AppearanceMode) => {
      await updatePreferences({ appearance });
    },
    [updatePreferences],
  );

  const theme = useMemo(() => {
    const useDark =
      preferences.appearance === "dark" ||
      (preferences.appearance === "system" && systemScheme === "dark");
    return useDark ? DARK_THEME : LIGHT_THEME;
  }, [preferences.appearance, systemScheme]);

  const value = useMemo(
    () => ({
      theme,
      preferences,
      preferencesLoaded,
      setAppearance,
      updatePreferences,
    }),
    [theme, preferences, preferencesLoaded, setAppearance, updatePreferences],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useAppTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
