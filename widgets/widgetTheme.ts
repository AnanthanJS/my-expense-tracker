import type { HexColor } from 'react-native-android-widget';
import { COLORS, tint } from '../constants/colors';
import type { WidgetCategoryItem, WidgetDayPoint } from '../utils/widgetSnapshot';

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

export function buildStackedCategoryBarSvg(
  categories: WidgetCategoryItem[],
  trackColor: string,
  width = 260,
  height = 8,
): string {
  const rx = height / 2;
  if (categories.length === 0) {
    return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="0" width="${width}" height="${height}" rx="${rx}" fill="${trackColor}" />
</svg>`;
  }

  const totalShare = categories.reduce((s, c) => s + Math.max(0, c.share), 0);
  const gap = categories.length > 1 ? 2 : 0;
  const usableWidth = Math.max(10, width - gap * (categories.length - 1));
  let cursorX = 0;

  const rects = categories.map((cat, idx) => {
    const proportion = totalShare > 0 ? Math.max(0, cat.share) / totalShare : 1 / categories.length;
    const isLast = idx === categories.length - 1;
    const segWidth = isLast
      ? Math.max(2, Math.round(width - cursorX))
      : Math.max(4, Math.round(usableWidth * proportion));
    const rect = `<rect x="${cursorX}" y="0" width="${segWidth}" height="${height}" rx="${rx}" fill="${cat.color}" />`;
    cursorX += segWidth + gap;
    return rect;
  });

  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="0" width="${width}" height="${height}" rx="${rx}" fill="${trackColor}" />
  ${rects.join('\n  ')}
</svg>`;
}

export function buildWeeklyBarChartSvg(
  days: WidgetDayPoint[],
  barColor: string,
  todayColor: string,
  avgLineColor: string,
  trackColor: string,
  averageValue: number,
  width = 260,
  height = 54,
): string {
  const maxAmount = Math.max(
    averageValue * 1.15,
    ...days.map((d) => d.amount),
    1,
  );
  const count = Math.max(1, days.length);
  const gap = 8;
  const barWidth = Math.floor((width - gap * (count - 1)) / count);
  const padTop = 4;
  const padBottom = 2;
  const plotHeight = height - padTop - padBottom;

  const bars = days.map((day, idx) => {
    const x = idx * (barWidth + gap);
    const ratio = day.amount > 0 ? Math.min(1, day.amount / maxAmount) : 0;
    const barH = ratio > 0 ? Math.max(5, Math.round(plotHeight * ratio)) : 3;
    const y = padTop + (plotHeight - barH);
    const fill = day.amount === 0 ? trackColor : day.isToday ? todayColor : barColor;
    return `<rect x="${x}" y="${y}" width="${barWidth}" height="${barH}" rx="4" fill="${fill}" />`;
  });

  const avgY =
    averageValue > 0
      ? Math.max(padTop, Math.min(height - padBottom, Math.round(padTop + plotHeight * (1 - averageValue / maxAmount))))
      : -1;
  const avgLine =
    avgY >= 0
      ? `<line x1="0" y1="${avgY}" x2="${width}" y2="${avgY}" stroke="${avgLineColor}" stroke-width="1.2" stroke-dasharray="4 3" />`
      : '';

  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
  ${avgLine}
  ${bars.join('\n  ')}
</svg>`;
}

export function buildBudgetRingSvg(
  ratio: number,
  strokeColor: string,
  trackColor: string,
  size = 86,
  strokeWidth = 9,
): string {
  const clamped = Math.max(0, Math.min(1, ratio));
  const half = size / 2;
  const r = half - strokeWidth / 2 - 2;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - clamped);

  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
  <circle cx="${half}" cy="${half}" r="${r}" fill="none" stroke="${trackColor}" stroke-width="${strokeWidth}" />
  ${
    clamped > 0
      ? `<circle cx="${half}" cy="${half}" r="${r}" fill="none" stroke="${strokeColor}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-dasharray="${circumference.toFixed(2)}" stroke-dashoffset="${dashOffset.toFixed(2)}" transform="rotate(-90 ${half} ${half})" />`
      : ''
  }
</svg>`;
}

export function buildPlusSvg(color: string, size = 14): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M12 5v14M5 12h14" stroke="${color}" stroke-width="2.8" stroke-linecap="round" />
</svg>`;
}

export function buildCheckSvg(color: string, size = 12): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M5 12.5l4.5 4.5L19 7.5" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
</svg>`;
}

export function buildDotSvg(color: string, size = 8): string {
  const half = size / 2;
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
  <circle cx="${half}" cy="${half}" r="${half}" fill="${color}" />
</svg>`;
}
