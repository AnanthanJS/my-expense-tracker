import type { Expense } from './storage';
import { parseExpenseDate, toLocalISODate } from './formatDate';

let idSequence = 0;

export function createUniqueId(prefix = ''): string {
  idSequence = (idSequence + 1) % 100000;
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 8);
  const core = `${Date.now()}-${idSequence}-${rand}`;
  return prefix ? `${prefix}-${core}` : core;
}

export const MAX_EXPENSE_AMOUNT = 1_000_000_000;

export function roundCurrency(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

const STRICT_MONEY_RE = /^(?:\d+(?:\.\d+)?|\.\d+)$/;

export function parsePositiveMoney(raw: string | number, max = MAX_EXPENSE_AMOUNT): number | null {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0 || raw > max) return null;
    return roundCurrency(raw);
  }
  const cleaned = raw.replace(/[,\s]/g, '').trim();
  if (!cleaned || !STRICT_MONEY_RE.test(cleaned)) return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n <= 0 || n > max) return null;
  return roundCurrency(n);
}

export function cleanNumericInput(raw: string): string {
  const stripped = raw.replace(/[^0-9.]/g, '');
  const firstDot = stripped.indexOf('.');
  if (firstDot === -1) return stripped;
  const before = stripped.slice(0, firstDot + 1);
  const after = stripped.slice(firstDot + 1).replace(/\./g, '').slice(0, 2);
  return before + after;
}

export function parseNonNegativeMoney(raw: string, max = MAX_EXPENSE_AMOUNT): number | null {
  const cleaned = raw.replace(/[,\s]/g, '').trim();
  if (!cleaned) return 0;
  if (!STRICT_MONEY_RE.test(cleaned)) return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n < 0 || n > max) return null;
  return roundCurrency(n);
}

export function normalizeExpenseDateString(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const ymdOnly = trimmed.split('T')[0];
  if (/^\d{4}-\d{2}-\d{2}$/.test(ymdOnly)) {
    const parsed = parseExpenseDate(ymdOnly);
    if (Number.isNaN(parsed.getTime())) return null;
    const [y, m, d] = ymdOnly.split('-').map(Number);
    if (parsed.getFullYear() !== y || parsed.getMonth() !== m - 1 || parsed.getDate() !== d) {
      return null;
    }
    return ymdOnly;
  }
  const parsed = parseExpenseDate(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return toLocalISODate(parsed);
}

export function normalizeExpenseRecord(value: unknown): Expense | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Partial<Expense>;
  if (
    typeof candidate.description !== 'string' ||
    typeof candidate.category !== 'string' ||
    typeof candidate.date !== 'string'
  ) {
    return null;
  }
  const amount = Number(candidate.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_EXPENSE_AMOUNT) {
    return null;
  }
  const normalizedDate = normalizeExpenseDateString(candidate.date);
  if (!normalizedDate) return null;

  let contact: Expense['contact'];
  if (candidate.contact && typeof candidate.contact === 'object') {
    const rawName = typeof candidate.contact.name === 'string' ? candidate.contact.name.trim() : '';
    if (rawName) {
      const rawId = typeof candidate.contact.id === 'string' ? candidate.contact.id.trim() : '';
      contact = rawId ? { id: rawId, name: rawName } : { name: rawName };
    }
  }

  let loan: Expense['loan'];
  if (contact && candidate.loan && typeof candidate.loan === 'object') {
    const dir = candidate.loan.direction;
    if (dir === 'lent' || dir === 'borrowed') {
      const dueDate =
        typeof candidate.loan.dueDate === 'string'
          ? normalizeExpenseDateString(candidate.loan.dueDate) ?? undefined
          : undefined;
      const settledOn =
        typeof candidate.loan.settledOn === 'string'
          ? normalizeExpenseDateString(candidate.loan.settledOn) ?? undefined
          : undefined;
      loan = {
        direction: dir,
        ...(dueDate ? { dueDate } : {}),
        ...(settledOn ? { settledOn } : {}),
      };
    }
  }

  return {
    id: typeof candidate.id === 'string' && candidate.id.trim() ? candidate.id.trim() : createUniqueId(),
    description: candidate.description.trim() || 'Imported expense',
    amount: Math.round(amount * 100) / 100,
    category: candidate.category.trim() || 'Other',
    date: normalizedDate,
    ...(typeof candidate.receiptUri === 'string' && candidate.receiptUri ? { receiptUri: candidate.receiptUri } : {}),
    ...(typeof candidate.recurringId === 'string' && candidate.recurringId && !loan
      ? { recurringId: candidate.recurringId }
      : {}),
    ...(contact ? { contact } : {}),
    ...(loan ? { loan } : {}),
  };
}

export function expenseContentKey(
  expense: Pick<Expense, 'date' | 'amount' | 'description' | 'category' | 'contact' | 'loan'>,
): string {
  const datePart = expense.date.split('T')[0];
  const amountPart = Number(expense.amount).toFixed(2);
  const descPart = expense.description.trim().toLowerCase().replace(/\s+/g, ' ');
  const catPart = expense.category.trim().toLowerCase();
  const contactPart = expense.contact?.name.trim().toLowerCase() ?? '';
  const loanPart = expense.loan?.direction ?? '';
  return `${datePart}|${amountPart}|${descPart}|${catPart}|${contactPart}|${loanPart}`;
}

export interface DedupeImportResult {
  expenses: Expense[];
  addedCount: number;
  skippedCount: number;
}

export function dedupeExpensesForImport(
  incoming: Expense[],
  existing: Expense[],
  mode: 'merge' | 'replace',
): DedupeImportResult {
  const seenKeys = new Set<string>();
  const seenIds = new Set<string>();

  const existingValid = mode === 'replace' ? [] : existing;
  for (const item of existingValid) {
    seenKeys.add(expenseContentKey(item));
    seenIds.add(item.id);
  }

  const accepted: Expense[] = [];
  let skippedCount = 0;

  for (const raw of incoming) {
    const normalized = normalizeExpenseRecord(raw);
    if (!normalized) {
      skippedCount++;
      continue;
    }
    const key = expenseContentKey(normalized);
    if (seenKeys.has(key)) {
      skippedCount++;
      continue;
    }
    seenKeys.add(key);

    const uniqueId =
      normalized.id && !seenIds.has(normalized.id) ? normalized.id : createUniqueId('imp');
    seenIds.add(uniqueId);
    accepted.push({ ...normalized, id: uniqueId });
  }

  const combined = [...accepted, ...existingValid].sort(
    (a, b) => parseExpenseDate(b.date).getTime() - parseExpenseDate(a.date).getTime(),
  );

  return {
    expenses: combined,
    addedCount: accepted.length,
    skippedCount,
  };
}

export function resolveCategoryByRules(
  description: string,
  rules: Record<string, string> | undefined,
  availableCategories: string[],
  fallback: string,
): string {
  const desc = description.trim().toLowerCase();
  if (!desc || !rules) return fallback;

  const isValidCat = (cat: string | undefined): cat is string =>
    Boolean(cat && availableCategories.includes(cat));

  // Exact keyword match first
  if (isValidCat(rules[desc])) {
    return rules[desc];
  }

  // Longest substring keyword match next
  const sortedEntries = Object.entries(rules)
    .filter(([kw, cat]) => kw.trim().length > 0 && isValidCat(cat))
    .sort((a, b) => b[0].trim().length - a[0].trim().length);

  for (const [keyword, category] of sortedEntries) {
    if (desc.includes(keyword.trim().toLowerCase())) {
      return category;
    }
  }

  return fallback;
}

export interface RecurringLike {
  id: string;
  description: string;
  amount: number;
  category: string;
  frequency: string;
  nextDueDate: string;
  isVariableAmount: boolean;
  sourceExpenseId?: string;
}

export function dedupeRecurringForImport<T extends RecurringLike>(
  incoming: T[],
  existing: T[],
  mode: 'merge' | 'replace',
): T[] {
  const seenKeys = new Set<string>();
  const seenIds = new Set<string>();
  const existingBase = mode === 'replace' ? [] : existing;

  const keyOf = (r: T) =>
    `${r.description.trim().toLowerCase()}|${r.category.trim().toLowerCase()}|${r.frequency}|${Number(r.amount).toFixed(2)}|${r.nextDueDate}`;

  for (const r of existingBase) {
    seenKeys.add(keyOf(r));
    seenIds.add(r.id);
  }

  const accepted: T[] = [];
  for (const r of incoming) {
    const key = keyOf(r);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    const nextId = r.id && !seenIds.has(r.id) ? r.id : createUniqueId('rec');
    seenIds.add(nextId);
    accepted.push({ ...r, id: nextId });
  }

  return [...accepted, ...existingBase];
}

export function remapRulesForCategory(
  rules: Record<string, string> | undefined,
  fromCategory: string,
  toCategory: string,
): Record<string, string> | undefined {
  if (!rules || fromCategory === toCategory) return rules;
  let changed = false;
  const next: Record<string, string> = {};
  for (const [kw, cat] of Object.entries(rules)) {
    if (cat === fromCategory) {
      next[kw] = toCategory;
      changed = true;
    } else {
      next[kw] = cat;
    }
  }
  return changed ? next : rules;
}

export type CashflowStatus = 'on-track' | 'tight' | 'deficit' | 'no-income';

export interface CashflowSummary {
  income: number;
  spent: number;
  budget: number;
  savingsGoal: number;
  netSavings: number;
  savingsRatePct: number | null;
  goalProgressPct: number | null;
  projectedSavings: number;
  status: CashflowStatus;
}

export function computeCashflowSummary(params: {
  income: number;
  spent: number;
  budget: number;
  savingsGoal: number;
}): CashflowSummary {
  const income = roundCurrency(Math.max(0, Number.isFinite(params.income) ? params.income : 0));
  const spent = roundCurrency(Math.max(0, Number.isFinite(params.spent) ? params.spent : 0));
  const budget = roundCurrency(Math.max(0, Number.isFinite(params.budget) ? params.budget : 0));
  const savingsGoal = roundCurrency(
    Math.max(0, Number.isFinite(params.savingsGoal) ? params.savingsGoal : 0),
  );

  const netSavings = roundCurrency(income - spent);
  const projectedSavings = roundCurrency(income - budget);
  const savingsRatePct = income > 0 ? Math.round((netSavings / income) * 100) : null;
  const goalProgressPct =
    savingsGoal > 0 ? Math.max(0, Math.min(100, Math.round((netSavings / savingsGoal) * 100))) : null;

  let status: CashflowStatus = 'on-track';
  if (income <= 0) {
    status = 'no-income';
  } else if (netSavings < 0) {
    status = 'deficit';
  } else if (savingsGoal > 0 && netSavings < savingsGoal) {
    status = 'tight';
  } else if (budget > 0 && spent > budget) {
    status = 'tight';
  }

  return {
    income,
    spent,
    budget,
    savingsGoal,
    netSavings,
    savingsRatePct,
    goalProgressPct,
    projectedSavings,
    status,
  };
}
