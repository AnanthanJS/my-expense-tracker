import type { Expense, RecurringExpense, Settings } from './defaults';
import { formatCurrencyCompact } from './formatCurrency';
import { formatDate, parseExpenseDate, toLocalISODate } from './formatDate';
import { parseNonNegativeMoney, roundCurrency } from './expenseRules';
import { getUpcomingBillsStatus } from './insights';
import { countsAsSpend, dueLabel, loansNeedingAttention, summarizeLoans } from './loans';

const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export const WIDGET_SCHEME = 'expensetracker';
export const WIDGET_QUICK_ADD_SCHEME = 'expensetracker-quickadd';

export const WIDGET_URIS = {
  home: `${WIDGET_SCHEME}://home`,
  addExpense: `${WIDGET_SCHEME}://add-expense`,
  quickAdd: `${WIDGET_QUICK_ADD_SCHEME}://open`,
  loans: `${WIDGET_SCHEME}://loans`,
  recurring: `${WIDGET_SCHEME}://recurring`,
  analytics: `${WIDGET_SCHEME}://analytics`,
} as const;

export type WidgetName = 'MonthlySpendWidget' | 'QuickLogWidget' | 'LoansBillsWidget';

export interface WidgetAddPrefill {
  amount?: string;
  description?: string;
  category?: string;
  date?: string;
}

export interface WidgetSnapshot {
  monthLabel: string;
  currency: string;
  monthSpent: number;
  monthCount: number;
  todaySpent: number;
  budget: number;
  remaining: number;
  budgetRatio: number;
  overBudget: boolean;
  topCategory: { name: string; amount: number } | null;
  totalLent: number;
  totalBorrowed: number;
  overdueLoansCount: number;
  dueSoonLoansCount: number;
  topLoanSummary: string | null;
  upcomingBillsCount: number;
  overdueBillsCount: number;
  topBillSummary: string | null;
}

export type WidgetRouteTarget =
  | { tab: 'Home'; openAddExpense?: boolean; prefill?: WidgetAddPrefill }
  | { tab: 'Expenses'; initialTab: 'expenses' | 'recurring' | 'loans' }
  | { tab: 'Analytics' };

function parseQueryParams(rawQuery: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!rawQuery) return out;
  for (const pair of rawQuery.split('&')) {
    if (!pair) continue;
    const eq = pair.indexOf('=');
    const rawKey = eq === -1 ? pair : pair.slice(0, eq);
    const rawVal = eq === -1 ? '' : pair.slice(eq + 1);
    try {
      const key = decodeURIComponent(rawKey.replace(/\+/g, ' ')).trim();
      const val = decodeURIComponent(rawVal.replace(/\+/g, ' ')).trim();
      if (key && val) out[key] = val;
    } catch {
      // Skip malformed query parameter
    }
  }
  return out;
}

export function parseWidgetDeepLink(rawUrl: string | null | undefined): WidgetRouteTarget | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  const prefix = `${WIDGET_SCHEME}://`;
  if (!trimmed.toLowerCase().startsWith(prefix)) return null;

  const withoutScheme = trimmed.slice(prefix.length).split('#')[0];
  const qIdx = withoutScheme.indexOf('?');
  const pathPart = qIdx === -1 ? withoutScheme : withoutScheme.slice(0, qIdx);
  const queryPart = qIdx === -1 ? '' : withoutScheme.slice(qIdx + 1);

  const path = pathPart.replace(/^\/+|\/+$/g, '').toLowerCase();

  switch (path) {
    case 'add-expense': {
      const params = parseQueryParams(queryPart);
      const prefill: WidgetAddPrefill = {};
      if (params.amount) prefill.amount = params.amount;
      if (params.description) prefill.description = params.description;
      if (params.category) prefill.category = params.category;
      if (params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)) prefill.date = params.date;
      const hasPrefill = Object.keys(prefill).length > 0;
      return hasPrefill
        ? { tab: 'Home', openAddExpense: true, prefill }
        : { tab: 'Home', openAddExpense: true };
    }
    case 'loans':
      return { tab: 'Expenses', initialTab: 'loans' };
    case 'recurring':
    case 'bills':
      return { tab: 'Expenses', initialTab: 'recurring' };
    case 'analytics':
      return { tab: 'Analytics' };
    case 'home':
    case '':
      return { tab: 'Home' };
    default:
      return null;
  }
}

export function buildWidgetSnapshot(
  expenses: Expense[],
  recurringExpenses: RecurringExpense[],
  settings: Settings,
  now: Date = new Date(),
): WidgetSnapshot {
  const year = now.getFullYear();
  const month = now.getMonth();
  const todayISO = toLocalISODate(now);
  const currency = settings.currency || '₹';

  let monthSpent = 0;
  let monthCount = 0;
  let todaySpent = 0;
  const byCategory = new Map<string, number>();

  for (const e of expenses) {
    if (!countsAsSpend(e)) continue;
    const d = parseExpenseDate(e.date);
    if (Number.isNaN(d.getTime())) continue;

    if (e.date === todayISO) {
      todaySpent = roundCurrency(todaySpent + e.amount);
    }

    if (d.getFullYear() === year && d.getMonth() === month) {
      monthSpent = roundCurrency(monthSpent + e.amount);
      monthCount++;
      byCategory.set(e.category, roundCurrency((byCategory.get(e.category) ?? 0) + e.amount));
    }
  }

  let topCategory: { name: string; amount: number } | null = null;
  byCategory.forEach((amount, name) => {
    if (!topCategory || amount > topCategory.amount) {
      topCategory = { name, amount };
    }
  });

  const budget = parseNonNegativeMoney(settings.budget) ?? 0;
  const remaining = roundCurrency(budget - monthSpent);
  const overBudget = budget > 0 && monthSpent > budget;
  const budgetRatio = budget > 0 ? Math.min(1, Math.max(0, monthSpent / budget)) : 0;

  const loanSummary = summarizeLoans(expenses, todayISO);
  const attentionLoans = loansNeedingAttention(expenses, todayISO);
  const topAttentionLoan = attentionLoans[0];
  let topLoanSummary: string | null = null;

  if (topAttentionLoan && topAttentionLoan.loan) {
    const dir = topAttentionLoan.loan.direction === 'lent' ? 'owed by' : 'you owe';
    const who = topAttentionLoan.contact?.name ?? 'contact';
    topLoanSummary = `${formatCurrencyCompact(topAttentionLoan.amount, currency)} ${dir} ${who} · ${dueLabel(topAttentionLoan.loan, todayISO)}`;
  } else if (loanSummary.groups.length > 0) {
    const firstGroup = loanSummary.groups[0];
    if (firstGroup.net > 0) {
      topLoanSummary = `${firstGroup.contactName} owes you ${formatCurrencyCompact(firstGroup.net, currency)}`;
    } else if (firstGroup.net < 0) {
      topLoanSummary = `You owe ${firstGroup.contactName} ${formatCurrencyCompact(Math.abs(firstGroup.net), currency)}`;
    } else {
      topLoanSummary = `${firstGroup.loans.length} open loan${firstGroup.loans.length === 1 ? '' : 's'} with ${firstGroup.contactName}`;
    }
  }

  const billsStatus = getUpcomingBillsStatus(recurringExpenses, now);
  const overdueBillsCount = billsStatus.upcoming.filter(
    (b) => parseExpenseDate(b.nextDueDate) < new Date(year, month, now.getDate()),
  ).length;
  const topBill = billsStatus.upcoming[0];
  let topBillSummary: string | null = null;
  if (topBill) {
    const dueStr = topBill.nextDueDate === todayISO ? 'Today' : formatDate(topBill.nextDueDate);
    topBillSummary = `${topBill.description} · ${formatCurrencyCompact(topBill.amount, currency)} · ${dueStr}`;
  }

  return {
    monthLabel: `${MONTHS_SHORT[month]} ${year}`,
    currency,
    monthSpent,
    monthCount,
    todaySpent,
    budget,
    remaining,
    budgetRatio,
    overBudget,
    topCategory,
    totalLent: loanSummary.totalLent,
    totalBorrowed: loanSummary.totalBorrowed,
    overdueLoansCount: loanSummary.overdueCount,
    dueSoonLoansCount: loanSummary.dueSoonCount,
    topLoanSummary,
    upcomingBillsCount: billsStatus.upcoming.length,
    overdueBillsCount,
    topBillSummary,
  };
}

export function buildWidgetStatusSummary(snapshot: WidgetSnapshot): string {
  if (snapshot.budget > 0) {
    const amt = formatCurrencyCompact(Math.abs(snapshot.remaining), snapshot.currency);
    return snapshot.overBudget ? `${amt} over budget` : `${amt} left of ${formatCurrencyCompact(snapshot.budget, snapshot.currency)}`;
  }
  return `${snapshot.monthCount} expense${snapshot.monthCount === 1 ? '' : 's'} this month`;
}
