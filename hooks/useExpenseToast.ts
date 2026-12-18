import { useCallback } from 'react';
import { useToast } from '../providers/ToastProvider';
import { useApp } from '../context/AppContext';
import { formatCurrency } from '../utils/formatCurrency';
import { parseExpenseDate } from '../utils/formatDate';
import { getMonthName } from '../utils/storage';
import { countsAsSpend } from '../utils/loans';
import type { Expense } from '../utils/storage';
import type { Frequency } from '../utils/recurrence';

/**
 * Toast announcements for saving an expense.
 *
 * Kept out of AppContext deliberately: the toast provider needs the theme,
 * which comes from AppContext, so the context cannot depend on the toast in
 * turn. Deciding what to announce is a UI concern anyway.
 */
export function useExpenseToast() {
  const toast = useToast();
  const { expenses, settings, selectedDate, setSelectedDate } = useApp();

  /**
   * Confirms a saved expense, warning instead when that save is what pushed
   * the category past its limit, or confirming loan / other-month saves clearly.
   */
  const announceSaved = useCallback(
    (
      expense: Omit<Expense, 'id'> | Expense,
      frequency?: Frequency | null,
      options?: { isEdit?: boolean },
    ) => {
      const expenseDate = parseExpenseDate(expense.date);
      const outsideViewedMonth =
        !Number.isNaN(expenseDate.getTime()) &&
        (expenseDate.getMonth() !== selectedDate.getMonth() ||
          expenseDate.getFullYear() !== selectedDate.getFullYear());

      const jumpToExpenseMonth = () => {
        setSelectedDate(new Date(expenseDate.getFullYear(), expenseDate.getMonth(), 1));
      };

      if (expense.loan && expense.contact) {
        const prefix =
          expense.loan.direction === 'lent'
            ? `Lent to ${expense.contact.name}`
            : `Borrowed from ${expense.contact.name}`;
        const amountStr = formatCurrency(expense.amount, settings.currency);
        const dueStr = expense.loan.dueDate ? ` · due ${expense.loan.dueDate}` : '';
        toast.show({
          variant: 'success',
          title: prefix,
          meta: `${amountStr}${dueStr}`,
        });
        return;
      }

      const meta = `${formatCurrency(expense.amount, settings.currency)} · ${expense.category}`;
      const limit = settings.categoryBudgets?.[expense.category];
      const editingId = 'id' in expense ? expense.id : undefined;

      if (limit && limit > 0) {
        const spent = expenses
          .filter((e) => {
            if (editingId && e.id === editingId) return false;
            if (!countsAsSpend(e) || e.category !== expense.category) return false;
            const d = parseExpenseDate(e.date);
            return (
              d.getMonth() === expenseDate.getMonth() &&
              d.getFullYear() === expenseDate.getFullYear()
            );
          })
          .reduce((sum, e) => sum + e.amount, expense.amount);

        if (spent > limit) {
          toast.show({
            variant: 'warning',
            title: `${expense.category} is over its limit`,
            meta: formatCurrency(spent, settings.currency),
            action: outsideViewedMonth
              ? {
                  label: `View ${getMonthName(expenseDate).split(' ')[0]}`,
                  onPress: jumpToExpenseMonth,
                }
              : undefined,
          });
          return;
        }
      }

      if (outsideViewedMonth) {
        const monthLabel = getMonthName(expenseDate);
        toast.show({
          variant: 'success',
          title: options?.isEdit ? `Moved to ${monthLabel}` : `Added to ${monthLabel}`,
          meta,
          action: {
            label: 'View',
            onPress: jumpToExpenseMonth,
          },
        });
        return;
      }

      toast.show({
        variant: 'success',
        title: options?.isEdit
          ? 'Expense updated'
          : frequency
            ? `Expense added · repeats ${frequency}`
            : 'Expense added',
        meta,
      });
    },
    [toast, expenses, settings.currency, settings.categoryBudgets, selectedDate, setSelectedDate],
  );

  const announceFailed = useCallback(
    (onRetry: () => void) => {
      toast.show({
        variant: 'error',
        title: "Couldn't save that",
        action: { label: 'Retry', onPress: onRetry },
      });
    },
    [toast],
  );

  return { announceSaved, announceFailed };
}
