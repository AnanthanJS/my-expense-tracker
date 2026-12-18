import { MD3DarkTheme, MD3LightTheme } from 'react-native-paper';
import type { TextStyle, ViewStyle } from 'react-native';
import {
  COLORS,
  CATEGORY_COLORS,
  calloutBorder,
  calloutTint,
  getBudgetTextTone,
  getBudgetTone,
  getCategoryColor,
  tint,
  type ThemeColors,
} from './colors';

export {
  COLORS,
  CATEGORY_COLORS,
  calloutBorder,
  calloutTint,
  getBudgetTextTone,
  getBudgetTone,
  getCategoryColor,
  tint,
  type ThemeColors,
};

// ---------------------------------------------------------------------------
// Paper bridge
// ---------------------------------------------------------------------------

export const paperLightTheme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: COLORS.light.primary,
    background: COLORS.light.background,
    surface: COLORS.light.surface,
  },
};

export const paperDarkTheme = {
  ...MD3DarkTheme,
  colors: {
    ...MD3DarkTheme.colors,
    primary: COLORS.dark.primary,
    background: COLORS.dark.background,
    surface: COLORS.dark.surface,
    onSurface: COLORS.dark.text,
  },
};

// ---------------------------------------------------------------------------
// Spacing (canonical source of truth)
// ---------------------------------------------------------------------------

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

/**
 * GUTTER — unified horizontal screen padding used by all four screens and
 * MainHeader so card edges align while swiping between tabs.
 */
export const GUTTER = 20;

// ---------------------------------------------------------------------------
// Radius scale
// ---------------------------------------------------------------------------

export const RADII = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  pill: 999,
};

// ---------------------------------------------------------------------------
// Typography — Sora (display) + Inter (text), consolidated to 8-step scale
// Steps: 12, 13, 15, 17, 20, 24, 28, 32 (+ 11 exclusively for BottomNavBar tabLabel)
// ---------------------------------------------------------------------------

const SORA = {
  regular:   'Sora_400Regular',
  medium:    'Sora_500Medium',
  semibold:  'Sora_600SemiBold',
  bold:      'Sora_700Bold',
  extrabold: 'Sora_800ExtraBold',
};

const INTER = {
  regular:   'Inter_400Regular',
  medium:    'Inter_500Medium',
  semibold:  'Inter_600SemiBold',
  bold:      'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
};

export const FONTS = {
  display: SORA,
  text: INTER,
};

export const TEXT = {
  // ── Display (Sora) — titles and hero moments ─────────────────────────────
  hero:       { fontFamily: SORA.extrabold, fontSize: 32, lineHeight: 38, letterSpacing: -0.8 },
  display:    { fontFamily: SORA.bold,      fontSize: 28, lineHeight: 34, letterSpacing: -0.6 },
  title:      { fontFamily: SORA.bold,      fontSize: 24, lineHeight: 30, letterSpacing: -0.4 },
  heading:    { fontFamily: SORA.semibold,  fontSize: 20, lineHeight: 26, letterSpacing: -0.2 },
  subheading: { fontFamily: SORA.semibold,  fontSize: 17, lineHeight: 24, letterSpacing: -0.1 },

  // ── Text (Inter) — everything that gets read ─────────────────────────────
  bodyLg:     { fontFamily: INTER.regular,  fontSize: 15, lineHeight: 22 },
  body:       { fontFamily: INTER.regular,  fontSize: 15, lineHeight: 22 },
  bodySm:     { fontFamily: INTER.regular,  fontSize: 13, lineHeight: 18 },

  /** Primary content inside a row — the thing you scan for. */
  rowTitle:   { fontFamily: INTER.medium,   fontSize: 15, lineHeight: 20, letterSpacing: -0.1 },
  /** Field labels and chips. */
  label:      { fontFamily: INTER.medium,   fontSize: 13, lineHeight: 18 },
  labelSm:    { fontFamily: INTER.medium,   fontSize: 12, lineHeight: 16 },
  /** Meta: dates, counts, helper text. */
  caption:    { fontFamily: INTER.regular,  fontSize: 12, lineHeight: 16 },
  /**
   * Nav pill only — 11px sits comfortably across 4 tabs.
   */
  tabLabel:   { fontFamily: INTER.medium,   fontSize: 11, lineHeight: 14, letterSpacing: 0.2 },

  // ── Buttons ──────────────────────────────────────────────────────────────
  button:     { fontFamily: INTER.semibold, fontSize: 15, lineHeight: 20, letterSpacing: -0.1 },
  buttonSm:   { fontFamily: INTER.semibold, fontSize: 13, lineHeight: 18 },

  // ── Money (tabular figures) ──────────────────────────────────────────────
  moneyHero:  { fontFamily: SORA.extrabold, fontSize: 32, lineHeight: 38, letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
  /** Chart centre labels — display weight, sized to fit a donut hole. */
  moneyTitle: { fontFamily: SORA.bold,      fontSize: 20, lineHeight: 26, letterSpacing: -0.3, fontVariant: ['tabular-nums'] },
  moneyLg:    { fontFamily: INTER.bold,     fontSize: 17, lineHeight: 22, letterSpacing: -0.2, fontVariant: ['tabular-nums'] },
  money:      { fontFamily: INTER.semibold, fontSize: 15, lineHeight: 20, letterSpacing: -0.1, fontVariant: ['tabular-nums'] },
  moneySm:    { fontFamily: INTER.medium,   fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] },
  /** Percentage inside the progress ring. */
  moneyRing:  { fontFamily: SORA.bold,      fontSize: 17, lineHeight: 22, letterSpacing: -0.2, fontVariant: ['tabular-nums'] },

  // ── Prose — wrapping paragraphs ──────────────────────────────────────────
  proseLg:    { fontFamily: INTER.regular,  fontSize: 15, lineHeight: 23 },
  prose:      { fontFamily: INTER.regular,  fontSize: 15, lineHeight: 22 },
  proseSm:    { fontFamily: INTER.regular,  fontSize: 13, lineHeight: 19 },
} satisfies Record<string, TextStyle>;

// ---------------------------------------------------------------------------
// Elevation — cross-platform theme-aware shadow tokens
// ---------------------------------------------------------------------------

type ElevationLevel = Pick<
  ViewStyle,
  'shadowColor' | 'shadowOffset' | 'shadowOpacity' | 'shadowRadius' | 'elevation'
>;

export const ELEVATION_LIGHT: Record<'sm' | 'md' | 'lg', ElevationLevel> = {
  sm: {
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  md: {
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 6,
  },
  lg: {
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 20,
    elevation: 12,
  },
};

export const ELEVATION_DARK: Record<'sm' | 'md' | 'lg', ElevationLevel> = {
  sm: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  md: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  lg: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.42,
    shadowRadius: 20,
    elevation: 12,
  },
};

/** Default light-safe elevation ramp. Prefer getElevation(level, isDark) for floating surfaces. */
export const ELEVATION = ELEVATION_LIGHT;

export function getElevation(level: 'sm' | 'md' | 'lg', isDark: boolean): ElevationLevel {
  return isDark ? ELEVATION_DARK[level] : ELEVATION_LIGHT[level];
}

// ---------------------------------------------------------------------------
// Modal scrim
// ---------------------------------------------------------------------------

/** Standard scrim opacity for all modal overlays. */
export const SCRIM = 0.5;

/** Ready-made scrim fill, so call sites stop rebuilding the rgba() string. */
export const SCRIM_COLOR = `rgba(0, 0, 0, ${SCRIM})`;

/** Near-opaque backdrop for the full-screen receipt viewer. */
export const SCRIM_COLOR_OPAQUE = 'rgba(0, 0, 0, 0.94)';

// ---------------------------------------------------------------------------
// Glass tokens — iOS-style frosted glass surfaces
// ---------------------------------------------------------------------------

export const GLASS = {
  light: {
    card: 'rgba(255, 255, 255, 0.94)',
    border: 'rgba(15, 23, 42, 0.09)',
    floating: 'rgba(255, 255, 255, 0.72)',
    shine: 'rgba(255, 255, 255, 0.60)',
    blur: 45,
    shadow: 'rgba(15, 23, 42, 0.10)',
  },
  dark: {
    card: 'rgba(255, 255, 255, 0.055)',
    border: 'rgba(255, 255, 255, 0.13)',
    floating: 'rgba(20, 20, 30, 0.60)',
    shine: 'rgba(255, 255, 255, 0.07)',
    blur: 65,
    shadow: 'rgba(0, 0, 0, 0.55)',
  },
};

// End of theme helpers — color helpers re-exported from ./colors above.
