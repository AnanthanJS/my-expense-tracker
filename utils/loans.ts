import type { Expense } from './storage';
import { toLocalISODate } from './formatDate';

export type LoanDirection = 'lent' | 'borrowed';
export type LoanState = 'settled' | 'overdue' | 'due-soon' | 'open';

export interface ExpenseContact {
  id?: string;
  name: string;
}

export interface ExpenseLoan {
  direction: LoanDirection;
  dueDate?: string;
  settledOn?: string;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseYmdParts(ymd: string): [number, number, number] | null {
  if (!ISO_DATE_RE.test(ymd)) return null;
  const [y, m, d] = ymd.split('-').map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    return null;
  }
  return [y, m, d];
}

export function isLoan(expense: Pick<Expense, 'loan'>): boolean {
  return Boolean(expense.loan);
}

export function countsAsSpend(expense: Pick<Expense, 'loan'>): boolean {
  return !isLoan(expense);
}

/**
 * DST-safe whole-day difference between two YYYY-MM-DD strings (target - from).
 * Compares UTC midnight timestamps constructed strictly from calendar parts.
 */
export function daysUntil(targetYmd: string, fromYmd: string = toLocalISODate(new Date())): number {
  const t = parseYmdParts(targetYmd);
  const f = parseYmdParts(fromYmd);
  if (!t || !f) return 0;
  const targetMs = Date.UTC(t[0], t[1] - 1, t[2]);
  const fromMs = Date.UTC(f[0], f[1] - 1, f[2]);
  return Math.round((targetMs - fromMs) / 86_400_000);
}

export function addDaysISO(baseYmd: string, days: number): string {
  const parts = parseYmdParts(baseYmd);
  if (!parts) return baseYmd;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + days));
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addMonthsISO(baseYmd: string, months: number): string {
  const parts = parseYmdParts(baseYmd);
  if (!parts) return baseYmd;
  const [y, m, day] = parts;
  const targetMonthIndex = (m - 1) + months;
  const targetYear = y + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const daysInTargetMonth = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, daysInTargetMonth);
  return `${targetYear}-${String(normalizedMonth + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

export function loanState(
  loan: ExpenseLoan,
  todayYmd: string = toLocalISODate(new Date()),
): LoanState {
  if (loan.settledOn) return 'settled';
  if (!loan.dueDate) return 'open';
  const diff = daysUntil(loan.dueDate, todayYmd);
  if (diff < 0) return 'overdue';
  if (diff <= 7) return 'due-soon';
  return 'open';
}

export function dueLabel(
  loan: ExpenseLoan,
  todayYmd: string = toLocalISODate(new Date()),
): string {
  if (loan.settledOn) return `Settled ${loan.settledOn}`;
  if (!loan.dueDate) return 'No due date';
  const diff = daysUntil(loan.dueDate, todayYmd);
  if (diff < -1) return `${Math.abs(diff)}d overdue`;
  if (diff === -1) return '1d overdue';
  if (diff === 0) return 'Due today';
  if (diff === 1) return 'Due tomorrow';
  if (diff <= 7) return `Due in ${diff}d`;
  return `Due ${loan.dueDate}`;
}

export interface ContactLoanGroup {
  key: string;
  contactName: string;
  contactId?: string;
  lent: number;
  borrowed: number;
  /** Positive = owed to you; negative = you owe */
  net: number;
  loans: Expense[];
}

export interface LoanSummary {
  totalLent: number;
  totalBorrowed: number;
  overdueCount: number;
  dueSoonCount: number;
  groups: ContactLoanGroup[];
}

function sortLoansByDueDate(a: Expense, b: Expense): number {
  const aDue = a.loan?.dueDate;
  const bDue = b.loan?.dueDate;
  if (aDue && bDue) return aDue.localeCompare(bDue);
  if (aDue && !bDue) return -1;
  if (!aDue && bDue) return 1;
  return b.date.localeCompare(a.date);
}

export function summarizeLoans(
  expenses: Expense[],
  todayYmd: string = toLocalISODate(new Date()),
): LoanSummary {
  const openLoans = expenses.filter((e) => e.loan && e.contact && !e.loan.settledOn);
  const byContact = new Map<string, ContactLoanGroup>();
  let totalLent = 0;
  let totalBorrowed = 0;
  let overdueCount = 0;
  let dueSoonCount = 0;

  for (const item of openLoans) {
    const loan = item.loan!;
    const contact = item.contact!;
    const state = loanState(loan, todayYmd);
    if (state === 'overdue') overdueCount++;
    else if (state === 'due-soon') dueSoonCount++;

    if (loan.direction === 'lent') totalLent += item.amount;
    else totalBorrowed += item.amount;

    const key = contact.id?.trim()
      ? `id:${contact.id.trim()}`
      : `name:${contact.name.trim().toLowerCase()}`;

    let group = byContact.get(key);
    if (!group) {
      group = {
        key,
        contactName: contact.name,
        contactId: contact.id,
        lent: 0,
        borrowed: 0,
        net: 0,
        loans: [],
      };
      byContact.set(key, group);
    }

    if (loan.direction === 'lent') group.lent += item.amount;
    else group.borrowed += item.amount;
    group.net = group.lent - group.borrowed;
    group.loans.push(item);
  }

  const groups = Array.from(byContact.values()).map((g) => ({
    ...g,
    loans: [...g.loans].sort(sortLoansByDueDate),
  }));

  groups.sort((a, b) => {
    const aFirstDue = a.loans[0]?.loan?.dueDate;
    const bFirstDue = b.loans[0]?.loan?.dueDate;
    if (aFirstDue && bFirstDue) return aFirstDue.localeCompare(bFirstDue);
    if (aFirstDue && !bFirstDue) return -1;
    if (!aFirstDue && bFirstDue) return 1;
    return Math.abs(b.net) - Math.abs(a.net);
  });

  return {
    totalLent,
    totalBorrowed,
    overdueCount,
    dueSoonCount,
    groups,
  };
}

export function loansNeedingAttention(
  expenses: Expense[],
  todayYmd: string = toLocalISODate(new Date()),
): Expense[] {
  return expenses
    .filter((e) => {
      if (!e.loan || !e.contact || e.loan.settledOn) return false;
      const st = loanState(e.loan, todayYmd);
      return st === 'overdue' || st === 'due-soon';
    })
    .sort(sortLoansByDueDate);
}
