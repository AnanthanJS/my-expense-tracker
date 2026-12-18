export const DURATION = {
  instant: 100,
  quick: 180,
  standard: 260,
  emphasised: 380,
} as const;

export const EASING = {
  out: 'cubic-bezier(0.22, 1, 0.36, 1)',
  in: 'cubic-bezier(0.4, 0, 1, 1)',
  standard: 'cubic-bezier(0.16, 1, 0.3, 1)',
} as const;

export const SPRING = {
  snappy: 'cubic-bezier(0.2, 0.9, 0.3, 1.1)',
  gentle: 'cubic-bezier(0.22, 1, 0.36, 1)',
} as const;

export const STAGGER_MS = 36;
export const STAGGER_CAP = 6;

export function staggerDelay(index: number, reduced = false): string | undefined {
  if (reduced || index <= 0) return undefined;
  const clamped = Math.min(index, STAGGER_CAP);
  return `${clamped * STAGGER_MS}ms`;
}
