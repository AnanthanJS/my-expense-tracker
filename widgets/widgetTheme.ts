import type { HexColor } from 'react-native-android-widget';
import { COLORS, tint } from '../constants/colors';

export const WIDGET_FONTS = {
  displayBold: 'Sora_700Bold',
  displaySemiBold: 'Sora_600SemiBold',
  textRegular: 'Inter_400Regular',
  textMedium: 'Inter_500Medium',
  textSemiBold: 'Inter_600SemiBold',
} as const;

export interface WidgetPalette {
  surface: HexColor;
  surfaceMuted: HexColor;
  border: HexColor;
  text: HexColor;
  textMuted: HexColor;
  textDim: HexColor;
  primary: HexColor;
  onPrimary: HexColor;
  danger: HexColor;
  dangerText: HexColor;
  success: HexColor;
  successText: HexColor;
  warning: HexColor;
  warningText: HexColor;
}

export function getWidgetPalette(isDark: boolean): WidgetPalette {
  const c = isDark ? COLORS.dark : COLORS.light;
  return {
    surface: (isDark ? '#141414' : '#ffffff') as HexColor,
    surfaceMuted: c.surfaceLight as HexColor,
    border: (isDark ? '#262626' : '#e2e8f0') as HexColor,
    text: c.text as HexColor,
    textMuted: c.textMuted as HexColor,
    textDim: c.textDim as HexColor,
    primary: c.primary as HexColor,
    onPrimary: c.onPrimary as HexColor,
    danger: c.danger as HexColor,
    dangerText: c.dangerText as HexColor,
    success: c.success as HexColor,
    successText: c.successText as HexColor,
    warning: c.warning as HexColor,
    warningText: c.warningText as HexColor,
  };
}

export function widgetTint(hex: string, alphaHex: string): HexColor {
  return tint(hex, alphaHex) as HexColor;
}

export function buildProgressBarSvg(
  ratio: number,
  fillColor: string,
  trackColor: string,
  width = 240,
  height = 8,
): string {
  const clamped = Math.max(0, Math.min(1, ratio));
  const rx = height / 2;
  const fillWidth = clamped > 0 ? Math.max(height, Math.round(width * clamped)) : 0;

  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="0" width="${width}" height="${height}" rx="${rx}" fill="${trackColor}" />
  ${fillWidth > 0 ? `<rect x="0" y="0" width="${fillWidth}" height="${height}" rx="${rx}" fill="${fillColor}" />` : ''}
</svg>`;
}

export function buildPlusSvg(color: string, size = 14): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M12 5v14M5 12h14" stroke="${color}" stroke-width="2.8" stroke-linecap="round" />
</svg>`;
}
