# OASIS

OASIS is an offline-first personal nutrition and wellness tracking application built with **Expo**, **React Native**, **TypeScript**, and **Expo Router**.

## Features

- **Adaptive Theme System**: Purpose-built **Light** (Warm Alabaster & Deep Indigo with cotton accents), **Dark** (Obsidian Slate with soft cotton accents), and **System** appearance modes persisted across launches.
- **5-Tab Navigation**:
  - **Home**: Personalized greeting, daily calorie hero card, macro progress cards, quick-add water tracker, daily highlights, quick-add favourites, and today's recent meals.
  - **Diary**: Daily Food Diary grouped by Breakfast, Lunch, Dinner, and Snacks with date navigation, plus an All History view with search, category filters, and confirmed Clear All.
  - **Add Meal**: Validated meal logging with decimal support, date presets, optional notes, reusable meal templates, and favourites.
  - **Insights**: 7-day and 30-day calorie trend bar charts, average daily macros, goal completion rate, logging streaks, and most frequently logged meals derived from stored records.
  - **Profile**: Display name, appearance mode, metric/imperial water units, configurable calorie/macro/water goals, managed meal reminders, configurable hydration quiet hours, and versioned JSON backup export/restore.
- **Managed Notifications**: Tracks and cancels only OASIS-managed reminder IDs and verifies scheduled notification state on load.

## Project Structure

```text
src/
  app/
    _layout.tsx          # Root stack navigator + SafeAreaProvider + ThemeProvider
    edit-meal.tsx        # Modal screen for editing existing meals
    (tabs)/
      _layout.tsx        # 5-tab bottom navigator (Home, Diary, Add Meal, Insights, Profile)
      index.tsx          # Home dashboard
      meals.tsx          # Food diary & searchable history
      add-meal.tsx       # Create meal screen
      insights.tsx       # Analytics, trends, and streaks
      profile.tsx        # Settings, goals, appearance, and backup
  components/            # Reusable UI components
  constants/             # Meal categories, default goals, and validation limits
  services/              # Centralized nutrition, streak, and trend calculations
  storage/               # Serialized AsyncStorage persistence & legacy migration
  styles/                # Base style compatibility exports
  theme/                 # Premium Wellness light/dark tokens and ThemeContext
  types/                 # Strict TypeScript domain models
  utils/                 # Input validation and managed notification helpers
tests/                   # Automated unit and integration tests
```

## Scripts

```bash
npm start          # Start the Expo dev server
npm run android    # Run on Android
npm run ios        # Run on iOS
npm run web        # Run on web
npm run lint       # Run ESLint across the repository
npm run typecheck  # Run TypeScript compiler check (tsc --noEmit)
npm test           # Run automated test suite
```
