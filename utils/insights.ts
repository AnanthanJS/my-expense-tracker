import type { Expense, RecurringExpense } from './storage';
import type { CategorySlice } from '../hooks/useMonthlyStats';
import { parseExpenseDate } from './formatDate';
import { countsAsSpend } from './loans';
import { roundCurrency } from './expenseRules';

export interface SpendDriver {
  category: string;
  amount: number;
  share: number;
}

export function getSpendDriver(
  byCategory: CategorySlice[],
  threshold = 0.35,
): SpendDriver | null {
  const top = byCategory[0];
  if (!top || top.share < threshold) return null;
  return { category: top.category, amount: top.amount, share: top.share };
}

export interface UpcomingBillsStatus {
  upcoming: RecurringExpense[];
  hasOverdueBills: boolean;
  hasDueBills: boolean;
}

export function getUpcomingBillsStatus(
  recurringExpenses: RecurringExpense[],
  referenceDate: Date = new Date(),
  windowDays = 14,
): UpcomingBillsStatus {
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
  );
  const windowEnd = new Date(today);
  windowEnd.setDate(windowEnd.getDate() + windowDays);

  const upcoming = recurringExpenses
    .filter((bill) => {
      const dueDate = parseExpenseDate(bill.nextDueDate);
      return dueDate <= windowEnd;
    })
    .sort(
      (a, b) =>
        parseExpenseDate(a.nextDueDate).getTime() - parseExpenseDate(b.nextDueDate).getTime(),
    );

  const hasOverdueBills = upcoming.some((bill) => parseExpenseDate(bill.nextDueDate) < today);
  return {
    upcoming,
    hasOverdueBills,
    hasDueBills: upcoming.length > 0 && !hasOverdueBills,
  };
}

export interface HomeAttentionInput {
  hasOverdueBills: boolean;
  hasDueBills: boolean;
  hasOverdueLoans: boolean;
  hasDueLoans: boolean;
  hasSpendDriver: boolean;
}

export interface HomeAttentionVisibility {
  showBills: boolean;
  showLoansDue: boolean;
  showSpendInsight: boolean;
}

export function selectHomeAttentionCards(input: HomeAttentionInput): HomeAttentionVisibility {
  const candidates: { key: keyof HomeAttentionVisibility; priority: number }[] = [];
  if (input.hasOverdueBills || input.hasDueBills) {
    candidates.push({ key: 'showBills', priority: input.hasOverdueBills ? 1 : 3 });
  }
  if (input.hasOverdueLoans || input.hasDueLoans) {
    candidates.push({ key: 'showLoansDue', priority: input.hasOverdueLoans ? 2 : 4 });
  }
  if (input.hasSpendDriver) {
    candidates.push({ key: 'showSpendInsight', priority: 5 });
  }
  candidates.sort((a, b) => a.priority - b.priority);
  const chosen = new Set(candidates.slice(0, 2).map((c) => c.key));
  return {
    showBills: chosen.has('showBills'),
    showLoansDue: chosen.has('showLoansDue'),
    showSpendInsight: chosen.has('showSpendInsight'),
  };
}

export interface WeekBucket {
  label: string;
  start: number;
  end: number;
  amount: number;
  elapsed: boolean;
}

export interface WeeklyPace {
  buckets: WeekBucket[];
  pace: number;
  daysIn: number;
  daysInMonth: number;
  headline: string | null;
}

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const spell = (n: number) => (n <= 10 ? WORDS[n] : String(n));

export function getWeeklyPace(
  expenses: Expense[],
  date: Date,
  budget: number,
): WeeklyPace {
  const year = date.getFullYear();
  const month = date.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const today = new Date();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;
  const daysIn = isCurrentMonth ? today.getDate() : daysInMonth;

  const buckets: WeekBucket[] = [];
  for (let start = 1; start <= daysInMonth; start += 7) {
    const end = Math.min(start + 6, daysInMonth);
    buckets.push({
      label: `${start}–${end}`,
      start,
      end,
      amount: 0,
      elapsed: daysIn >= start,
    });
  }

  expenses.forEach((e) => {
    if (!countsAsSpend(e)) return;
    const d = parseExpenseDate(e.date);
    if (d.getFullYear() !== year || d.getMonth() !== month) return;
    const day = d.getDate();
    const bucket = buckets.find((b) => day >= b.start && day <= b.end);
    if (bucket) bucket.amount = roundCurrency(bucket.amount + e.amount);
  });

  const pace = budget > 0 ? roundCurrency((budget / daysInMonth) * 7) : 0;

  let headline: string | null = null;
  const worst = buckets.filter((b) => b.elapsed).sort((a, b) => b.amount - a.amount)[0];
  if (worst && pace > 0 && worst.amount > pace) {
    const weeksWorth = Math.round(worst.amount / pace);
    const index = buckets.indexOf(worst) + 1;
    if (weeksWorth >= 2) {
      headline = `You spent ${spell(weeksWorth)} weeks' worth of budget in week ${spell(index)}.`;
    }
  }

  return { buckets, pace, daysIn, daysInMonth, headline };
}

export interface MonthPoint {
  label: string;
  total: number;
  year: number;
  month: number;
  isCurrent: boolean;
  partial: boolean;
}

export interface CashflowPoint {
  label: string;
  income: number;
  spent: number;
  net: number;
  isCurrent: boolean;
}

const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function getSixMonthSeries(expenses: Expense[], date: Date, months = 6): MonthPoint[] {
  const today = new Date();
  const points: MonthPoint[] = [];

  for (let back = months - 1; back >= 0; back--) {
    const d = new Date(date.getFullYear(), date.getMonth() - back, 1);
    const year = d.getFullYear();
    const month = d.getMonth();
    const total = roundCurrency(
      expenses
        .filter((e) => {
          if (!countsAsSpend(e)) return false;
          const ed = parseExpenseDate(e.date);
          return ed.getFullYear() === year && ed.getMonth() === month;
        })
        .reduce((sum, e) => sum + e.amount, 0),
    );

    points.push({
      label: SHORT[month],
      total,
      year,
      month,
      isCurrent: back === 0,
      partial: year === today.getFullYear() && month === today.getMonth(),
    });
  }

  return points;
}

export function getSixMonthCashflow(
  expenses: Expense[],
  date: Date,
  monthlyIncome: number,
  months = 6,
): CashflowPoint[] {
  const income = roundCurrency(Math.max(0, Number.isFinite(monthlyIncome) ? monthlyIncome : 0));
  return getSixMonthSeries(expenses, date, months).map((pt) => ({
    label: pt.label,
    income,
    spent: pt.total,
    net: roundCurrency(income - pt.total),
    isCurrent: pt.isCurrent,
  }));
}
