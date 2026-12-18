export const COLORS = {
  // Light Theme (Clean Professional)
  light: {
    primary: '#2563eb',       // Blue 600
    background: '#f8fafc',    // Slate 50
    surface: '#ffffff',       // White
    surfaceLight: '#f1f5f9',  // Slate 100
    text: '#0f172a',          // Slate 900
    textMuted: '#475569',     // Slate 600
    textDim: '#5b6b80',       // WCAG AA >= 4.5:1 on surface & surfaceLight
    accent: '#3b82f6',        // Blue 500
    danger: '#ef4444',        // Red 500 (fills/icons/borders only)
    success: '#22c55e',       // Green 500 (fills/icons/borders only)
    info: '#0ea5e9',          // Sky 500
    warning: '#f59e0b',       // Amber 500 (fills/icons/borders only)
    dangerText: '#b91c1c',    // Red 700 (WCAG AA >= 4.5:1 on light surfaces)
    successText: '#15803d',   // Green 700 (WCAG AA >= 4.5:1 on light surfaces)
    warningText: '#b45309',   // Amber 700 (WCAG AA >= 4.5:1 on light surfaces)
    onPrimary: '#ffffff',
    onDanger: '#ffffff',
    onSurface: '#0f172a',
  },
  // Dark Theme (Deep Onyx)
  dark: {
    primary: '#60a5fa',       // Blue 400 (Brighter for OLED)
    background: '#000000',    // Pure Black for OLED
    surface: '#141414',       // Lifted for visible layering
    surfaceLight: '#1f1f1f',  // Lifted for visible layering
    text: '#f8fafc',          // Slate 50
    textMuted: '#cbd5e1',     // Slate 300
    textDim: '#8b98a9',       // WCAG AA compliant on surface
    accent: '#3b82f6',        // Blue 500
    danger: '#f87171',        // Red 400
    success: '#4ade80',       // Green 400
    info: '#38bdf8',          // Sky 400
    warning: '#fbbf24',       // Amber 400
    dangerText: '#f87171',    // Matches danger on dark surfaces
    successText: '#4ade80',   // Matches success on dark surfaces
    warningText: '#fbbf24',   // Matches warning on dark surfaces
    onPrimary: '#000000',
    onDanger: '#000000',
    onSurface: '#f8fafc',
  },
};

export type ThemeColors = typeof COLORS.light;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const RADII = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  pill: 999,
} as const;

export const TEXT = {
  tabLabel: { fontSize: 11, lineHeight: '14px', letterSpacing: 0.2, fontWeight: 500 },
  caption: { fontSize: 12, lineHeight: '16px', fontWeight: 400 },
  label: { fontSize: 13, lineHeight: '18px', fontWeight: 500 },
  body: { fontSize: 15, lineHeight: '22px', fontWeight: 400 },
  rowTitle: { fontSize: 15, lineHeight: '20px', fontWeight: 500 },
  subheading: { fontSize: 17, lineHeight: '24px', fontWeight: 600 },
  title: { fontSize: 20, lineHeight: '26px', fontWeight: 600 },
  heading: { fontSize: 24, lineHeight: '30px', fontWeight: 700, letterSpacing: -0.4 },
  display: { fontSize: 28, lineHeight: '34px', fontWeight: 700, letterSpacing: -0.6 },
  hero: { fontSize: 32, lineHeight: '38px', fontWeight: 800, letterSpacing: -0.8 },
  moneyCaption: { fontSize: 12, lineHeight: '16px', fontWeight: 600, fontVariantNumeric: 'tabular-nums' },
  moneyLabel: { fontSize: 13, lineHeight: '18px', fontWeight: 600, fontVariantNumeric: 'tabular-nums' },
  moneyBody: { fontSize: 15, lineHeight: '20px', fontWeight: 600, fontVariantNumeric: 'tabular-nums' },
  moneyTitle: { fontSize: 20, lineHeight: '26px', fontWeight: 700, fontVariantNumeric: 'tabular-nums' },
  moneyDisplay: { fontSize: 28, lineHeight: '34px', fontWeight: 800, letterSpacing: -0.5, fontVariantNumeric: 'tabular-nums' },
  moneyHero: { fontSize: 32, lineHeight: '38px', fontWeight: 800, letterSpacing: -0.8, fontVariantNumeric: 'tabular-nums' },
} as const;

export const GLASS = {
  light: {
    card: 'rgba(255, 255, 255, 0.96)',
    border: 'rgba(15, 23, 42, 0.08)',
    floating: 'rgba(255, 255, 255, 0.84)',
    toast: 'rgba(255, 255, 255, 0.94)',
    shine: 'inset 0 1px 0 rgba(255, 255, 255, 0.85)',
    heroGradient: 'linear-gradient(180deg, rgba(255,255,255,1) 0%, rgba(244,248,255,0.96) 100%)',
    primaryGradient: 'linear-gradient(180deg, #3b82f6 0%, #2563eb 100%)',
    shadow: '2px 3px 10px rgba(15, 23, 42, 0.06)',
    shadowMd: '3px 5px 16px rgba(15, 23, 42, 0.09)',
    shadowLg: '0 8px 24px rgba(15, 23, 42, 0.14)',
  },
  dark: {
    card: 'rgba(255, 255, 255, 0.055)',
    border: 'rgba(255, 255, 255, 0.11)',
    floating: 'rgba(20, 20, 28, 0.82)',
    toast: 'rgba(20, 20, 28, 0.92)',
    shine: 'inset 0 1px 0 rgba(255, 255, 255, 0.08)',
    heroGradient: 'linear-gradient(180deg, rgba(32, 38, 52, 0.65) 0%, rgba(20, 20, 26, 0.92) 100%)',
    primaryGradient: 'linear-gradient(180deg, #74b2ff 0%, #4e93f6 100%)',
    shadow: 'inset 0 1px 0 rgba(255,255,255,0.07), 2px 3px 12px rgba(0, 0, 0, 0.45)',
    shadowMd: 'inset 0 1px 0 rgba(255,255,255,0.09), 3px 5px 18px rgba(0, 0, 0, 0.58)',
    shadowLg: 'inset 0 1px 0 rgba(255,255,255,0.12), 4px 8px 28px rgba(0, 0, 0, 0.72), 0 0 18px rgba(96, 165, 250, 0.16)',
  },
};

export const ELEVATION = {
  light: {
    sm: GLASS.light.shadow,
    md: GLASS.light.shadowMd,
    lg: GLASS.light.shadowLg,
  },
  dark: {
    sm: GLASS.dark.shadow,
    md: GLASS.dark.shadowMd,
    lg: GLASS.dark.shadowLg,
  },
} as const;

export const SCRIM_COLOR = 'rgba(0, 0, 0, 0.5)';
export const SCRIM_COLOR_OPAQUE = 'rgba(0, 0, 0, 0.94)';

export function getBudgetTone(spent: number, budget: number, colors: ThemeColors): string {
  if (budget <= 0) return colors.textDim;
  const ratio = spent / budget;
  if (ratio > 1) return colors.danger;
  if (ratio >= 0.9) return colors.warning;
  return colors.primary;
}

export function getBudgetTextTone(spent: number, budget: number, colors: ThemeColors): string {
  if (budget <= 0) return colors.textDim;
  const ratio = spent / budget;
  if (ratio > 1) return colors.dangerText;
  if (ratio >= 0.9) return colors.warningText;
  return colors.primary;
}

export function tint(color: string, alpha = '1A'): string {
  return color.length === 7 ? `${color}${alpha}` : color;
}

export function calloutTint(color: string, isDark: boolean): string {
  return tint(color, isDark ? '2E' : '14');
}

export function calloutBorder(color: string, isDark: boolean): string {
  return tint(color, isDark ? '52' : '33');
}

export const CATEGORY_COLORS: Record<string, string> = {
  Food: '#f87171',
  Transport: '#60a5fa',
  Shopping: '#fbbf24',
  Bills: '#c084fc',
  Entertainment: '#4ade80',
  Health: '#fb7185',
  Other: '#94a3b8',
};

const PALETTE = Object.values(CATEGORY_COLORS);

export function getCategoryColor(name: string, fallback?: string): string {
  if (CATEGORY_COLORS[name]) return CATEGORY_COLORS[name];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return fallback ?? PALETTE[hash % PALETTE.length];
}
