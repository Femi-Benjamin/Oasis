export const PALETTE = {
  deepIndigo: "#2B3A67",
  obsidian: "#12151E",
  slateSurface: "#1B202E",
  slateCard: "#252C3F",
  alabaster: "#F7F6F2",
  pureWhite: "#FFFFFF",
  softSand: "#EDEBE4",
  cottonTan: "#8D795B",
  cottonCream: "#F0E6D1",
  charcoal: "#1B1E28",
  slateGrey: "#555B66",
  silverGrey: "#9CA3AF",
  dangerLight: "#D14343",
  dangerDark: "#F87171",
  waterLight: "#175EA8",
  waterDark: "#60A5FA",
} as const;

export type AppTheme = {
  isDark: boolean;
  colors: {
    background: string;
    surface: string;
    surfaceSecondary: string;
    card: string;
    primary: string;
    onPrimary: string;
    highlight: string;
    onHighlight: string;
    accent: string;
    overTarget: string;
    text: string;
    textSecondary: string;
    border: string;
    tabBar: string;
    tabBarBorder: string;
    danger: string;
    success: string;
    water: string;
    calories: string;
    protein: string;
    carbs: string;
    fat: string;
  };
};

export const LIGHT_THEME: AppTheme = {
  isDark: false,
  colors: {
    background: PALETTE.alabaster,
    surface: PALETTE.pureWhite,
    surfaceSecondary: PALETTE.softSand,
    card: PALETTE.pureWhite,
    primary: PALETTE.deepIndigo,
    onPrimary: PALETTE.pureWhite,
    highlight: PALETTE.cottonTan,
    onHighlight: PALETTE.pureWhite,
    accent: PALETTE.cottonTan,
    overTarget: "#B54708",
    text: PALETTE.charcoal,
    textSecondary: PALETTE.slateGrey,
    border: "#E2DFD5",
    tabBar: PALETTE.pureWhite,
    tabBarBorder: "#E5E2D9",
    danger: PALETTE.dangerLight,
    success: "#187044",
    water: PALETTE.waterLight,
    calories: "#B5473C",
    protein: PALETTE.deepIndigo,
    carbs: "#087F8C",
    fat: "#8B5CF6",
  },
};

export const DARK_THEME: AppTheme = {
  isDark: true,
  colors: {
    background: PALETTE.obsidian,
    surface: PALETTE.slateSurface,
    surfaceSecondary: PALETTE.slateCard,
    card: PALETTE.slateSurface,
    primary: PALETTE.cottonCream,
    onPrimary: PALETTE.obsidian,
    highlight: PALETTE.cottonCream,
    onHighlight: PALETTE.obsidian,
    accent: PALETTE.cottonCream,
    overTarget: "#FFB454",
    text: "#F3F4F6",
    textSecondary: PALETTE.silverGrey,
    border: "#2C344A",
    tabBar: "#0E1118",
    tabBarBorder: "#22283A",
    danger: PALETTE.dangerDark,
    success: "#55C98A",
    water: PALETTE.waterDark,
    calories: "#FF8A78",
    protein: "#818CF8",
    carbs: "#4DD0D0",
    fat: "#C084FC",
  },
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
} as const;

export const RADII = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
} as const;
