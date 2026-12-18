import React, { useState, useMemo, useCallback } from 'react';
import { IconPlus, IconReceipt2 } from '@tabler/icons-react';
import { useApp } from '../../context/AppContext';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useMonthlyStats } from '../../hooks/useMonthlyStats';
import { useExpenseToast } from '../../hooks/useExpenseToast';
import {
  getSpendDriver,
  getUpcomingBillsStatus,
  selectHomeAttentionCards,
} from '../../utils/insights';
import { getMonthName } from '../../utils/storage';
import { parseExpenseDate, toLocalISODate } from '../../utils/formatDate';
import { loanState, loansNeedingAttention } from '../../utils/loans';
import type { Expense } from '../../utils/storage';
import type { TabName } from '../BottomNavBar';
import type { TabRouteParams } from '../../App';

import MonthPill from '../MonthPill';
import SummaryCard from '../SummaryCard';
import SpendInsight from '../SpendInsight';
import LoansDue from '../LoansDue';
import CashflowCard from '../CashflowCard';
import ExpenseForm from '../ExpenseForm';
import type { ExpenseDraft } from '../ExpenseForm';
import type { RecurrenceInput } from '../../context/AppContext';
import CategoryBreakdown from '../CategoryBreakdown';
import RecentActivity from '../RecentActivity';
import UpcomingBills from '../UpcomingBills';
import OnboardingModal from '../OnboardingModal';

interface HomeScreenProps {
  onNavigate: (tab: TabName, params?: TabRouteParams) => void;
}

const HomeScreen: React.FC<HomeScreenProps> = ({ onNavigate }) => {
  const {
    expenses,
    recurringExpenses,
    settings,
    selectedDate,
    setSelectedDate,
    saveExpenseWithRecurrence,
    deleteExpense,
    completeOnboarding,
  } = useApp();
  const { colors, glass } = useAppTheme();
  const { announceSaved, announceFailed } = useExpenseToast();

  const [isFormVisible, setIsFormVisible] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);

  const stats = useMonthlyStats(expenses, selectedDate);
  const budget = useMemo(() => parseFloat(settings.budget) || 0, [settings.budget]);
  const income = useMemo(() => parseFloat(settings.income) || 0, [settings.income]);
  const savingsGoal = useMemo(() => parseFloat(settings.savingsGoal ?? '') || 0, [settings.savingsGoal]);
  const driver = useMemo(() => getSpendDriver(stats.byCategory), [stats.byCategory]);
  const attentionVisibility = useMemo(() => {
    const today = toLocalISODate(new Date());
    const billsStatus = getUpcomingBillsStatus(recurringExpenses);
    const loansAttention = loansNeedingAttention(expenses, today);
    const hasOverdueLoans = loansAttention.some((e) => loanState(e.loan!, today) === 'overdue');
    const hasDueLoans = loansAttention.length > 0 && !hasOverdueLoans;
    return selectHomeAttentionCards({
      hasOverdueBills: billsStatus.hasOverdueBills,
      hasDueBills: billsStatus.hasDueBills,
      hasOverdueLoans,
      hasDueLoans,
      hasSpendDriver: Boolean(driver),
    });
  }, [recurringExpenses, expenses, driver]);

  const recent = useMemo(
    () =>
      [...stats.expenses].sort(
        (a, b) => parseExpenseDate(b.date).getTime() - parseExpenseDate(a.date).getTime(),
      ),
    [stats.expenses],
  );

  const monthName = useMemo(() => getMonthName(selectedDate), [selectedDate]);
  const isEmptyMonth = stats.count === 0;

  const closeForm = useCallback(() => {
    setIsFormVisible(false);
    setEditing(null);
  }, []);

  const handleAdd = useCallback(
    async (draft: ExpenseDraft) => {
      const { recurrence, ...expense } = draft;
      try {
        await saveExpenseWithRecurrence(expense, recurrence ?? null);
        announceSaved(expense, recurrence?.frequency);
      } catch {
        announceFailed(() => {
          void handleAdd(draft);
        });
      }
    },
    [saveExpenseWithRecurrence, announceSaved, announceFailed],
  );

  const handleSave = useCallback(
    async (updated: Expense & { recurrence?: RecurrenceInput | null }) => {
      const { recurrence, ...expense } = updated;
      try {
        await saveExpenseWithRecurrence(expense, recurrence ?? null);
        announceSaved(expense, recurrence?.frequency, { isEdit: true });
        closeForm();
      } catch {
        announceFailed(() => {
          void handleSave(updated);
        });
      }
    },
    [saveExpenseWithRecurrence, announceSaved, announceFailed, closeForm],
  );

  return (
    <div className="w-full max-w-[640px] mx-auto px-5 pt-2 pb-40">
      <MonthPill selectedDate={selectedDate} onDateChange={setSelectedDate} />

      <div key={selectedDate.getFullYear() * 12 + selectedDate.getMonth()} className="animate-fade-up">
        <SummaryCard
          total={stats.total}
          budget={budget}
          count={stats.count}
          average={stats.average}
          topCategory={stats.topCategory}
          trendPct={stats.trendPct}
          currency={settings.currency}
        />

        {attentionVisibility.showSpendInsight && driver && (
          <SpendInsight
            driver={driver}
            currency={settings.currency}
            onView={() => onNavigate('Analytics')}
          />
        )}

        {attentionVisibility.showLoansDue && (
          <LoansDue
            expenses={expenses}
            currency={settings.currency}
            onSeeAll={() => onNavigate('Expenses', { tab: 'loans', at: Date.now() })}
          />
        )}

        <CashflowCard
          income={income}
          spent={stats.total}
          budget={budget}
          savingsGoal={savingsGoal}
          currency={settings.currency}
          onOpenAnalytics={() => onNavigate('Analytics')}
          onOpenSettings={() => onNavigate('Settings')}
        />

        {attentionVisibility.showBills && <UpcomingBills />}

        {isEmptyMonth ? (
          <div
            className="flex flex-col items-center p-6 rounded-[20px] border mb-4 gap-3 animate-fade-up"
            style={{
              backgroundColor: glass.card,
              borderColor: glass.border,
              boxShadow: glass.shadow,
            }}
          >
            <div
              className="w-14 h-14 rounded-full flex items-center justify-center animate-float"
              style={{ backgroundColor: `${colors.primary}1A` }}
            >
              <IconReceipt2 size={28} color={colors.primary} stroke={1.8} />
            </div>
            <h2 className="font-display text-[17px] leading-[22px] font-semibold text-center m-0" style={{ color: colors.text }}>
              {expenses.length === 0 ? 'Track your first expense' : `Nothing logged in ${monthName}`}
            </h2>
            <p className="text-[15px] leading-[22px] text-center m-0" style={{ color: colors.textMuted }}>
              {expenses.length === 0
                ? 'Tap Add expense below. Your budget, categories and charts fill in from there.'
                : 'Add one below, or use the month picker above to look at another month.'}
            </p>
          </div>
        ) : (
          <>
            <CategoryBreakdown
              byCategory={stats.byCategory}
              currency={settings.currency}
              onSeeAll={() => onNavigate('Analytics')}
            />

            <RecentActivity
              expenses={recent}
              totalCount={stats.count}
              currency={settings.currency}
              groups={settings.categoryGroups || {}}
              onSeeAll={() => onNavigate('Expenses')}
              onSelect={(expense) => {
                setEditing(expense);
                setIsFormVisible(true);
              }}
            />
          </>
        )}
      </div>

      {/* Floating Add Expense button anchored above bottom nav */}
      <div className="fixed bottom-[84px] left-0 right-0 pointer-events-none z-20">
        <div className="max-w-[640px] mx-auto px-5 flex justify-end">
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setIsFormVisible(true);
            }}
            aria-label="Add expense"
            className="pointer-events-auto flex items-center justify-center gap-2 min-h-[56px] px-6 rounded-[16px] text-[17px] font-semibold cursor-pointer pressable-scale"
            style={{
              background: glass.primaryGradient,
              color: colors.onPrimary,
              boxShadow: glass.shadowLg,
            }}
          >
            <IconPlus size={22} color={colors.onPrimary} stroke={2.6} />
            <span>Add expense</span>
          </button>
        </div>
      </div>

      <ExpenseForm
        visible={isFormVisible}
        editing={editing}
        onClose={closeForm}
        onAdd={handleAdd}
        onSave={handleSave}
        onDelete={(id) => void deleteExpense(id)}
      />

      <OnboardingModal
        visible={!settings.hasSeenOnboarding}
        onComplete={completeOnboarding}
      />
    </div>
  );
};

export default React.memo(HomeScreen);
