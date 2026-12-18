export const COLORS = {
  // Light Theme (Clean Professional)
  light: {
    primary: '#2563eb',       // Blue 600
    background: '#f8fafc',    // Slate 50
    surface: '#ffffff',       // White
    surfaceLight: '#f1f5f9',  // Slate 100
    text: '#0f172a',          // Slate 900
    textMuted: '#475569',     // Slate 600
    textDim: '#5b6b80',       // WCAG AA >= 4.5:1 on both surface (#ffffff) & surfaceLight (#f1f5f9)
    accent: '#3b82f6',        // Blue 500
    danger: '#ef4444',        // Red 500 (fills/icons/dots/bars only)
    success: '#22c55e',       // Green 500 (fills/icons/dots/bars only)
    info: '#0ea5e9',          // Sky 500
    warning: '#f59e0b',       // Amber 500 (fills/icons/dots/bars only)
    // Text-safe semantic variants (WCAG AA >= 4.5:1 on light surfaces)
    dangerText: '#b91c1c',    // Red 700
    successText: '#15803d',   // Green 700
    warningText: '#b45309',   // Amber 700
    // Foreground-on-filled tokens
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
    textDim: '#8b98a9',       // WCAG AA compliant on surface & surfaceLight
    accent: '#3b82f6',        // Blue 500
    danger: '#f87171',        // Red 400
    success: '#4ade80',       // Green 400
    info: '#38bdf8',          // Sky 400
    warning: '#fbbf24',       // Amber 400
    // Text-safe semantic variants
    dangerText: '#f87171',
    successText: '#4ade80',
    warningText: '#fbbf24',
    // Foreground-on-filled tokens
    onPrimary: '#000000',
    onDanger: '#000000',
    onSurface: '#f8fafc',
  },
};

export type ThemeColors = typeof COLORS.light;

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

/** Low-alpha version of a tone, for tinted pills and tracks. */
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
  Food:          '#f87171',
  Transport:     '#60a5fa',
  Shopping:      '#fbbf24',
  Bills:         '#c084fc',
  Entertainment: '#4ade80',
  Health:        '#fb7185',
  Other:         '#94a3b8',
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
