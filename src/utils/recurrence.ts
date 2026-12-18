import { parseExpenseDate, toLocalISODate } from './formatDate';

export const FREQUENCIES = ['monthly', 'weekly', 'yearly'] as const;

export type Frequency = (typeof FREQUENCIES)[number];

export function frequencyLabel(frequency: Frequency): string {
  return frequency.charAt(0).toUpperCase() + frequency.slice(1);
}

export function advance(date: Date, frequency: Frequency): Date {
  const next = new Date(date);
  if (frequency === 'monthly') next.setMonth(next.getMonth() + 1);
  else if (frequency === 'weekly') next.setDate(next.getDate() + 7);
  else next.setFullYear(next.getFullYear() + 1);
  return next;
}

export function nextDueAfter(from: string, frequency: Frequency): string {
  const start = parseExpenseDate(from);
  if (Number.isNaN(start.getTime())) return toLocalISODate(advance(new Date(), frequency));

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let next = advance(start, frequency);
  for (let i = 0; i < 600 && next <= today; i += 1) {
    next = advance(next, frequency);
  }
  return toLocalISODate(next);
}

export function billKey(description: string, category: string, amount: number): string {
  return `${description.trim().toLowerCase()}|${category.toLowerCase()}|${amount}`;
}
