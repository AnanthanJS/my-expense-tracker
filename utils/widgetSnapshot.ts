import { getCategoryColor } from '../constants/colors';
import type { Expense, RecurringExpense, Settings } from './defaults';
import { formatCurrencyCompact } from './formatCurrency';
import { formatDate, parseExpenseDate, toLocalISODate } from './formatDate';
import { parseNonNegativeMoney, roundCurrency } from './expenseRules';
import { getUpcomingBillsStatus } from './insights';
import {
  countsAsSpend,
  daysUntil,
  dueLabel,
  loansNeedingAttention,
  loanState,
  summarizeLoans,
  type LoanState,
} from './loans';
import type { Frequency } from './recurrence';

const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];
const MONTHS_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const WEEKDAYS_TWO = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const WIDGET_SCHEME = 'expensetracker';
export const WIDGET_QUICK_ADD_SCHEME = 'expensetracker-quickadd';

export const WIDGET_URIS = {
  home: `${WIDGET_SCHEME}://home`,
  addExpense: `${WIDGET_SCHEME}://add-expense`,
  addLent: `${WIDGET_SCHEME}://add-expense?loanMode=lent`,
  addBorrowed: `${WIDGET_SCHEME}://add-expense?loanMode=borrowed`,
  quickAdd: `${WIDGET_QUICK_ADD_SCHEME}://open`,
  expenses: `${WIDGET_SCHEME}://expenses`,
  loans: `${WIDGET_SCHEME}://loans`,
  recurring: `${WIDGET_SCHEME}://recurring`,
  analytics: `${WIDGET_SCHEME}://analytics`,
} as const;

export const WIDGET_CLICK_ACTIONS = {
  logPreset: 'LOG_PRESET',
  markBillPaid: 'MARK_BILL_PAID',
  switchLoansTab: 'SWITCH_LOANS_TAB',
} as const;

export type WidgetName =
  | 'MonthlySpendWidget'
  | 'QuickLogWidget'
  | 'LoansBillsWidget'
  | 'BudgetGaugeWidget'
  | 'RecentExpensesWidget'
  | 'WeeklyChartWidget';

export type LoansWidgetTab = 'all' | 'bills' | 'loans';

export interface WidgetAddPrefill {
  amount?: string;
  description?: string;
  category?: string;
  date?: string;
  loanMode?: 'lent' | 'borrowed';
}

export interface WidgetCategoryItem {
  name: string;
  amount: number;
  share: number;
  color: string;
}

export interface WidgetDayPoint {
  iso: string;
  label: string;
  shortName: string;
  amount: number;
  isToday: boolean;
}

export interface WidgetRecentExpense {
  id: string;
  description: string;
  amount: number;
  category: string;
  date: string;
  dateLabel: string;
  color: string;
  isLoan: boolean;
  loanDirection?: 'lent' | 'borrowed';
}

export interface WidgetQuickPreset {
  key: string;
  description: string;
  amount: number;
  category: string;
  count: number;
  color: string;
}

export interface WidgetBillItem {
  id: string;
  description: string;
  amount: number;
  category: string;
  frequency: Frequency;
  nextDueDate: string;
  dueLabel: string;
  isOverdue: boolean;
  isDueToday: boolean;
}

export interface WidgetLoanItem {
  id: string;
  contactName: string;
  description: string;
  amount: number;
  direction: 'lent' | 'borrowed';
  dueLabel: string;
  state: LoanState;
}

export interface WidgetSnapshot {
  monthLabel: string;
  monthName: string;
  currency: string;
  monthSpent: number;
  monthCount: number;
  todaySpent: number;
  income: number;
  netSaved: number;
  savingsGoal: number;
  savingsProgressRatio: number;
  budget: number;
  remaining: number;
  budgetRatio: number;
  overBudget: boolean;
  daysRemainingInMonth: number;
  dailyAllowance: number;
  todayVsAllowance: 'under' | 'near' | 'over' | 'none';
  topCategory: { name: string; amount: number } | null;
  topCategories: WidgetCategoryItem[];
  last7Days: WidgetDayPoint[];
  weeklyTotal: number;
  weeklyAverage: number;
  weeklyMaxDayLabel: string | null;
  recentExpenses: WidgetRecentExpense[];
  quickPresets: WidgetQuickPreset[];
  totalLent: number;
  totalBorrowed: number;
  overdueLoansCount: number;
  dueSoonLoansCount: number;
  topLoanSummary: string | null;
  openLoans: WidgetLoanItem[];
  upcomingBillsCount: number;
  overdueBillsCount: number;
  topBillSummary: string | null;
  upcomingBills: WidgetBillItem[];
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
      if (params.loanMode === 'lent' || params.loanMode === 'borrowed') {
        prefill.loanMode = params.loanMode;
      }
      const hasPrefill = Object.keys(prefill).length > 0;
      return hasPrefill
        ? { tab: 'Home', openAddExpense: true, prefill }
        : { tab: 'Home', openAddExpense: true };
    }
    case 'expenses':
      return { tab: 'Expenses', initialTab: 'expenses' };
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

function relativeDateLabel(isoDate: string, todayISO: string, yesterdayISO: string): string {
  const clean = isoDate.split('T')[0];
  if (clean === todayISO) return 'Today';
  if (clean === yesterdayISO) return 'Yesterday';
  const diff = daysUntil(clean, todayISO);
  if (diff >= -6 && diff < -1) {
    const d = parseExpenseDate(clean);
    if (!Number.isNaN(d.getTime())) return WEEKDAYS_SHORT[d.getDay()];
  }
  return formatDate(clean);
}

function billDueLabel(nextDueDate: string, todayISO: string): {
  label: string;
  isOverdue: boolean;
  isDueToday: boolean;
} {
  const diff = daysUntil(nextDueDate, todayISO);
  if (diff < -1) return { label: `${Math.abs(diff)}d overdue`, isOverdue: true, isDueToday: false };
  if (diff === -1) return { label: '1d overdue', isOverdue: true, isDueToday: false };
  if (diff === 0) return { label: 'Due today', isOverdue: false, isDueToday: true };
  if (diff === 1) return { label: 'Due tomorrow', isOverdue: false, isDueToday: false };
  if (diff <= 7) return { label: `Due in ${diff} days`, isOverdue: false, isDueToday: false };
  return { label: `Due ${formatDate(nextDueDate)}`, isOverdue: false, isDueToday: false };
}

export function buildWidgetSnapshot(
  expenses: Expense[],
  recurringExpenses: RecurringExpense[],
  settings: Settings,
  now: Date = new Date(),
): WidgetSnapshot {
  const year = now.getFullYear();
  const month = now.getMonth();
  const todayDate = now.getDate();
  const todayISO = toLocalISODate(now);
  const yesterday = new Date(year, month, todayDate - 1);
  const yesterdayISO = toLocalISODate(yesterday);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysRemainingInMonth = Math.max(1, daysInMonth - todayDate + 1);
  const currency = settings.currency || '₹';

  // Rolling 7-day map ending today
  const dayPoints: WidgetDayPoint[] = [];
  const dayIndexByIso = new Map<string, number>();
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(year, month, todayDate - offset);
    const iso = toLocalISODate(d);
    const dow = d.getDay();
    dayIndexByIso.set(iso, dayPoints.length);
    dayPoints.push({
      iso,
      label: WEEKDAYS_TWO[dow],
      shortName: WEEKDAYS_SHORT[dow],
      amount: 0,
      isToday: offset === 0,
    });
  }

  let monthSpent = 0;
  let monthCount = 0;
  let todaySpent = 0;
  const byCategory = new Map<string, number>();

  // Smart quick presets from last 60 days
  const sixtyDaysAgoMs = new Date(year, month, todayDate - 60).getTime();
  const presetBuckets = new Map<
    string,
    { description: string; amount: number; category: string; count: number; lastDateMs: number }
  >();

  for (const e of expenses) {
    if (!countsAsSpend(e)) continue;
    const d = parseExpenseDate(e.date);
    if (Number.isNaN(d.getTime())) continue;
    const iso = toLocalISODate(d);

    if (iso === todayISO) {
      todaySpent = roundCurrency(todaySpent + e.amount);
    }

    const dayIdx = dayIndexByIso.get(iso);
    if (dayIdx !== undefined) {
      dayPoints[dayIdx].amount = roundCurrency(dayPoints[dayIdx].amount + e.amount);
    }

    if (d.getFullYear() === year && d.getMonth() === month) {
      monthSpent = roundCurrency(monthSpent + e.amount);
      monthCount++;
      byCategory.set(e.category, roundCurrency((byCategory.get(e.category) ?? 0) + e.amount));
    }

    if (d.getTime() >= sixtyDaysAgoMs && e.description.trim() && e.amount > 0) {
      const desc = e.description.trim();
      const cat = e.category.trim() || 'Other';
      const amt = roundCurrency(e.amount);
      const key = `${desc.toLowerCase()}|${cat.toLowerCase()}|${amt}`;
      const existing = presetBuckets.get(key);
      if (existing) {
        existing.count += 1;
        if (d.getTime() > existing.lastDateMs) existing.lastDateMs = d.getTime();
      } else {
        presetBuckets.set(key, {
          description: desc,
          amount: amt,
          category: cat,
          count: 1,
          lastDateMs: d.getTime(),
        });
      }
    }
  }

  const topCategories: WidgetCategoryItem[] = Array.from(byCategory.entries())
    .map(([name, amount]) => ({
      name,
      amount,
      share: monthSpent > 0 ? amount / monthSpent : 0,
      color: getCategoryColor(name),
    }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 4);

  const topCategory = topCategories[0]
    ? { name: topCategories[0].name, amount: topCategories[0].amount }
    : null;

  const weeklyTotal = roundCurrency(dayPoints.reduce((sum, p) => sum + p.amount, 0));
  const weeklyAverage = roundCurrency(weeklyTotal / 7);
  let maxDay: WidgetDayPoint | null = null;
  for (const pt of dayPoints) {
    if (pt.amount > 0 && (!maxDay || pt.amount > maxDay.amount)) {
      maxDay = pt;
    }
  }
  const weeklyMaxDayLabel = maxDay
    ? `${maxDay.shortName} (${formatCurrencyCompact(maxDay.amount, currency)})`
    : null;

  const quickPresets: WidgetQuickPreset[] = Array.from(presetBuckets.entries())
    .sort((a, b) => {
      if (b[1].count !== a[1].count) return b[1].count - a[1].count;
      return b[1].lastDateMs - a[1].lastDateMs;
    })
    .slice(0, 3)
    .map(([key, item]) => ({
      key,
      description: item.description,
      amount: item.amount,
      category: item.category,
      count: item.count,
      color: getCategoryColor(item.category),
    }));

  const recentExpenses: WidgetRecentExpense[] = [...expenses]
    .sort((a, b) => parseExpenseDate(b.date).getTime() - parseExpenseDate(a.date).getTime())
    .slice(0, 6)
    .map((e) => ({
      id: e.id,
      description: e.description,
      amount: roundCurrency(e.amount),
      category: e.category,
      date: e.date.split('T')[0],
      dateLabel: relativeDateLabel(e.date, todayISO, yesterdayISO),
      color: getCategoryColor(e.category),
      isLoan: Boolean(e.loan),
      ...(e.loan ? { loanDirection: e.loan.direction } : {}),
    }));

  const income = parseNonNegativeMoney(settings.income) ?? 0;
  const netSaved = roundCurrency(income - monthSpent);
  const savingsGoal = parseNonNegativeMoney(settings.savingsGoal ?? '') ?? 0;
  const savingsProgressRatio =
    savingsGoal > 0 ? Math.min(1, Math.max(0, netSaved / savingsGoal)) : 0;

  const budget = parseNonNegativeMoney(settings.budget) ?? 0;
  const remaining = roundCurrency(budget - monthSpent);
  const overBudget = budget > 0 && monthSpent > budget;
  const budgetRatio = budget > 0 ? Math.min(1, Math.max(0, monthSpent / budget)) : 0;
  const dailyAllowance =
    budget > 0 && remaining > 0 ? roundCurrency(remaining / daysRemainingInMonth) : 0;

  let todayVsAllowance: WidgetSnapshot['todayVsAllowance'] = 'none';
  if (budget > 0) {
    if (overBudget || (dailyAllowance > 0 && todaySpent > dailyAllowance)) {
      todayVsAllowance = 'over';
    } else if (dailyAllowance > 0 && todaySpent >= dailyAllowance * 0.8) {
      todayVsAllowance = 'near';
    } else {
      todayVsAllowance = 'under';
    }
  }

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

  const openLoans: WidgetLoanItem[] = loanSummary.groups
    .flatMap((g) => g.loans)
    .slice(0, 4)
    .map((item) => ({
      id: item.id,
      contactName: item.contact?.name ?? 'Contact',
      description: item.description,
      amount: roundCurrency(item.amount),
      direction: item.loan!.direction,
      dueLabel: dueLabel(item.loan!, todayISO),
      state: loanState(item.loan!, todayISO),
    }));

  const billsStatus = getUpcomingBillsStatus(recurringExpenses, now);
  const upcomingBills: WidgetBillItem[] = billsStatus.upcoming.slice(0, 4).map((bill) => {
    const due = billDueLabel(bill.nextDueDate, todayISO);
    return {
      id: bill.id,
      description: bill.description,
      amount: roundCurrency(bill.amount),
      category: bill.category,
      frequency: bill.frequency,
      nextDueDate: bill.nextDueDate,
      dueLabel: due.label,
      isOverdue: due.isOverdue,
      isDueToday: due.isDueToday,
    };
  });

  const overdueBillsCount = billsStatus.upcoming.filter(
    (b) => parseExpenseDate(b.nextDueDate) < new Date(year, month, todayDate),
  ).length;
  const topBill = billsStatus.upcoming[0];
  let topBillSummary: string | null = null;
  if (topBill) {
    const dueStr = topBill.nextDueDate === todayISO ? 'Today' : formatDate(topBill.nextDueDate);
    topBillSummary = `${topBill.description} · ${formatCurrencyCompact(topBill.amount, currency)} · ${dueStr}`;
  }

  return {
    monthLabel: `${MONTHS_SHORT[month]} ${year}`,
    monthName: MONTHS_FULL[month],
    currency,
    monthSpent,
    monthCount,
    todaySpent,
    income,
    netSaved,
    savingsGoal,
    savingsProgressRatio,
    budget,
    remaining,
    budgetRatio,
    overBudget,
    daysRemainingInMonth,
    dailyAllowance,
    todayVsAllowance,
    topCategory,
    topCategories,
    last7Days: dayPoints,
    weeklyTotal,
    weeklyAverage,
    weeklyMaxDayLabel,
    recentExpenses,
    quickPresets,
    totalLent: loanSummary.totalLent,
    totalBorrowed: loanSummary.totalBorrowed,
    overdueLoansCount: loanSummary.overdueCount,
    dueSoonLoansCount: loanSummary.dueSoonCount,
    topLoanSummary,
    openLoans,
    upcomingBillsCount: billsStatus.upcoming.length,
    overdueBillsCount,
    topBillSummary,
    upcomingBills,
  };
}

export function buildWidgetStatusSummary(snapshot: WidgetSnapshot): string {
  if (snapshot.budget > 0) {
    const amt = formatCurrencyCompact(Math.abs(snapshot.remaining), snapshot.currency);
    return snapshot.overBudget
      ? `${amt} over budget`
      : `${amt} left of ${formatCurrencyCompact(snapshot.budget, snapshot.currency)}`;
  }
  return `${snapshot.monthCount} expense${snapshot.monthCount === 1 ? '' : 's'} this month`;
}
