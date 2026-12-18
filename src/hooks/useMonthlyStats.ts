import { useMemo } from 'react';
import type { Expense } from '../utils/storage';
import { parseExpenseDate } from '../utils/formatDate';
import { countsAsSpend } from '../utils/loans';
import { roundCurrency } from '../utils/expenseRules';

export interface CategorySlice {
  category: string;
  amount: number;
  share: number;
}

export interface MonthlyStats {
  expenses: Expense[];
  total: number;
  count: number;
  average: number | null;
  byCategory: CategorySlice[];
  topCategory: CategorySlice | null;
  previousTotal: number;
  trendPct: number | null;
}

const inMonth = (dateStr: string, year: number, month: number) => {
  const d = parseExpenseDate(dateStr);
  return d.getFullYear() === year && d.getMonth() === month;
};

export function useMonthlyStats(expenses: Expense[], date: Date): MonthlyStats {
  return useMemo(() => {
    const year = date.getFullYear();
    const month = date.getMonth();

    const monthExpenses = expenses.filter(
      (e) => countsAsSpend(e) && inMonth(e.date, year, month),
    );
    const total = roundCurrency(monthExpenses.reduce((sum, e) => sum + e.amount, 0));

    const totals = new Map<string, number>();
    monthExpenses.forEach((e) => {
      totals.set(e.category, roundCurrency((totals.get(e.category) ?? 0) + e.amount));
    });

    const byCategory: CategorySlice[] = Array.from(totals.entries())
      .map(([category, amount]) => ({
        category,
        amount,
        share: total > 0 ? amount / total : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const prev = new Date(year, month - 1, 1);
    const previousTotal = roundCurrency(
      expenses
        .filter((e) => countsAsSpend(e) && inMonth(e.date, prev.getFullYear(), prev.getMonth()))
        .reduce((sum, e) => sum + e.amount, 0),
    );

    return {
      expenses: monthExpenses,
      total,
      count: monthExpenses.length,
      average: monthExpenses.length > 0 ? roundCurrency(total / monthExpenses.length) : null,
      byCategory,
      topCategory: byCategory[0] ?? null,
      previousTotal,
      trendPct: previousTotal > 0 ? ((total - previousTotal) / previousTotal) * 100 : null,
    };
  }, [expenses, date]);
}
