import assert from 'node:assert/strict';
import { COLORS, tint } from '../src/constants/theme';

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  assert.equal(clean.length, 6, `Expected 6-char hex color, got: ${hex}`);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [r, g, b];
}

function relativeLuminance(rgb) {
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fgHex, bgHex) {
  const l1 = relativeLuminance(hexToRgb(fgHex));
  const l2 = relativeLuminance(hexToRgb(bgHex));
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function compositeOver(fgRgbaHex, bgHex) {
  const clean = fgRgbaHex.replace('#', '');
  if (clean.length === 6) return `#${clean}`;
  assert.equal(clean.length, 8, `Expected 6 or 8-char hex, got: ${fgRgbaHex}`);
  const [fr, fg, fb] = hexToRgb(`#${clean.slice(0, 6)}`);
  const alpha = parseInt(clean.slice(6, 8), 16) / 255;
  const [br, bg, bb] = hexToRgb(bgHex);
  const r = Math.round(fr * alpha + br * (1 - alpha));
  const g = Math.round(fg * alpha + bg * (1 - alpha));
  const b = Math.round(fb * alpha + bb * (1 - alpha));
  return `#${[r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}

const checks = [];

for (const mode of ['light', 'dark']) {
  const c = COLORS[mode];
  const surfaces = [
    ['background', c.background],
    ['surface', c.surface],
    ['surfaceLight', c.surfaceLight],
  ];
  const textTokens = [
    ['text', c.text],
    ['textMuted', c.textMuted],
    ['textDim', c.textDim],
    ['primary', c.primary],
    ['dangerText', c.dangerText],
    ['successText', c.successText],
    ['warningText', c.warningText],
  ];

  for (const [tName, tColor] of textTokens) {
    for (const [sName, sColor] of surfaces) {
      checks.push({
        label: `${mode}: ${tName} (${tColor}) on ${sName} (${sColor})`,
        fg: tColor,
        bg: sColor,
      });
    }
  }

  checks.push(
    {
      label: `${mode}: onPrimary (${c.onPrimary}) on primary (${c.primary})`,
      fg: c.onPrimary,
      bg: c.primary,
    },
    {
      label: `${mode}: onDanger (${c.onDanger}) on dangerButton (${mode === 'light' ? c.dangerText : c.danger})`,
      fg: c.onDanger,
      bg: mode === 'light' ? c.dangerText : c.danger,
    },
    {
      label: `${mode}: successText (${c.successText}) on tinted success pill over surface`,
      fg: c.successText,
      bg: compositeOver(tint(c.success, '1A'), c.surface),
    },
    {
      label: `${mode}: dangerText (${c.dangerText}) on tinted danger pill over surface`,
      fg: c.dangerText,
      bg: compositeOver(tint(c.danger, '1A'), c.surface),
    },
    {
      label: `${mode}: warningText (${c.warningText}) on tinted warning pill over surface`,
      fg: c.warningText,
      bg: compositeOver(tint(c.warning, '1A'), c.surface),
    },
  );
}

let failures = 0;
for (const check of checks) {
  const min = check.minRatio ?? 4.5;
  const ratio = contrastRatio(check.fg, check.bg);
  const pass = ratio >= min;
  if (!pass) {
    failures++;
    console.error(`FAIL [${ratio.toFixed(2)}:1 < ${min}:1] ${check.label}`);
  } else {
    console.log(`PASS [${ratio.toFixed(2)}:1] ${check.label}`);
  }
}

if (failures > 0) {
  console.error(`\n${failures} contrast check(s) failed WCAG AA (4.5:1).`);
  process.exit(1);
}

console.log(`\nAll ${checks.length} WCAG AA contrast checks passed.`);
