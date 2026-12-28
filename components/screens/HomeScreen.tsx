import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NavigationProp, ParamListBase, RouteProp } from '@react-navigation/native';
import { IconPlus, IconReceipt2 } from '@tabler/icons-react-native';
import { SPACING, GUTTER, GLASS, TEXT, RADII, getElevation } from '../../constants/theme';
import { rowEntering } from '../../constants/motion';
import { useApp } from '../../context/AppContext';
import type { RecurrenceInput } from '../../context/AppContext';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useNavbarHeight } from '../../hooks/useNavbarHeight';
import { useMonthlyStats } from '../../hooks/useMonthlyStats';
import { useExpenseToast } from '../../hooks/useExpenseToast';
import {
  getSpendDriver,
  getUpcomingBillsStatus,
  selectHomeAttentionCards,
} from '../../utils/insights';
import { parseExpenseDate, toLocalISODate } from '../../utils/formatDate';
import { loansNeedingAttention, loanState } from '../../utils/loans';
import { getMonthName } from '../../utils/storage';
import type { Expense } from '../../utils/storage';
import type { WidgetAddPrefill } from '../../utils/widgetSnapshot';

import CashflowCard from '../CashflowCard';
import CategoryBreakdown from '../CategoryBreakdown';
import ExpenseForm from '../ExpenseForm';
import type { ExpenseDraft } from '../ExpenseForm';
import LoansDue from '../LoansDue';
import MonthPill from '../MonthPill';
import MonthTransition from '../MonthTransition';
import OnboardingModal from '../OnboardingModal';
import PressableScale from '../PressableScale';
import RecentActivity from '../RecentActivity';
import SpendInsight from '../SpendInsight';
import SummaryCard from '../SummaryCard';
import UpcomingBills from '../UpcomingBills';

const HomeScreen: React.FC = () => {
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
  const { colors, isDark } = useAppTheme();
  const glass = isDark ? GLASS.dark : GLASS.light;
  const cardElevation = getElevation('sm', isDark);
  const fabElevation = getElevation('lg', isDark);
  const navbarHeight = useNavbarHeight();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const route = useRoute<RouteProp<ParamListBase, 'Home'>>();
  const { announceSaved, announceFailed } = useExpenseToast();

  const [isFormVisible, setIsFormVisible] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [formPrefill, setFormPrefill] = useState<WidgetAddPrefill | null>(null);
  const handledAddTokenRef = useRef<number | null>(null);

  useEffect(() => {
    const params = route.params as
      | { openAddAt?: number; prefill?: WidgetAddPrefill }
      | undefined;
    const token = params?.openAddAt;
    if (typeof token === 'number' && token > 0 && handledAddTokenRef.current !== token) {
      handledAddTokenRef.current = token;
      setEditing(null);
      setFormPrefill(params?.prefill ?? null);
      setIsFormVisible(true);
    }
  }, [route.params]);

  const stats = useMonthlyStats(expenses, selectedDate);
  const budget = useMemo(() => parseFloat(settings.budget) || 0, [settings.budget]);
  const driver = useMemo(() => getSpendDriver(stats.byCategory), [stats.byCategory]);

  const todayYmd = toLocalISODate(new Date());
  const billsStatus = useMemo(
    () => getUpcomingBillsStatus(recurringExpenses),
    [recurringExpenses],
  );
  const loansAttention = useMemo(
    () => loansNeedingAttention(expenses, todayYmd),
    [expenses, todayYmd],
  );
  const hasOverdueLoans = useMemo(
    () => loansAttention.some((e) => e.loan && loanState(e.loan, todayYmd) === 'overdue'),
    [loansAttention, todayYmd],
  );
  const attention = useMemo(
    () =>
      selectHomeAttentionCards({
        hasOverdueBills: billsStatus.hasOverdueBills,
        hasDueBills: billsStatus.hasDueBills,
        hasOverdueLoans,
        hasDueLoans: loansAttention.length > 0 && !hasOverdueLoans,
        hasSpendDriver: Boolean(driver),
      }),
    [billsStatus, hasOverdueLoans, loansAttention.length, driver],
  );

  const recent = useMemo(
    () =>
      [...stats.expenses].sort(
        (a, b) => parseExpenseDate(b.date).getTime() - parseExpenseDate(a.date).getTime(),
      ),
    [stats.expenses],
  );

  const monthName = useMemo(() => getMonthName(selectedDate), [selectedDate]);
  const isEmptyMonth = stats.count === 0;

  const goTo = useCallback(
    (tab: string, params?: Record<string, unknown>) => navigation.navigate(tab, params),
    [navigation],
  );

  const closeForm = useCallback(() => {
    setIsFormVisible(false);
    setEditing(null);
    setFormPrefill(null);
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
        closeForm();
      } catch {
        announceFailed(() => {
          void handleSave(updated);
        });
      }
    },
    [saveExpenseWithRecurrence, announceFailed, closeForm],
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        style={[styles.scroll, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.maxWidthWrapper}>
          <MonthPill selectedDate={selectedDate} onDateChange={setSelectedDate} />

          <MonthTransition monthKey={selectedDate.getFullYear() * 12 + selectedDate.getMonth()}>
            <SummaryCard
              total={stats.total}
              budget={budget}
              count={stats.count}
              average={stats.average}
              topCategory={stats.topCategory}
              trendPct={stats.trendPct}
              currency={settings.currency}
            />

            <CashflowCard
              incomeStr={settings.income}
              savingsGoalStr={settings.savingsGoal}
              spent={stats.total}
              budget={budget}
              currency={settings.currency}
              onOpenAnalytics={() => goTo('Analytics')}
              onOpenSettings={() => goTo('Settings')}
            />

            {attention.showLoansDue && (
              <LoansDue
                expenses={expenses}
                currency={settings.currency}
                onSeeAll={() => goTo('Expenses', { initialTab: 'loans' })}
              />
            )}

            {attention.showBills && <UpcomingBills />}

            {attention.showSpendInsight && driver && (
              <SpendInsight
                driver={driver}
                currency={settings.currency}
                onView={() => goTo('Analytics')}
              />
            )}

            {isEmptyMonth ? (
              <Animated.View
                entering={rowEntering()}
                style={[
                  styles.emptyCard,
                  cardElevation,
                  { backgroundColor: glass.card, borderColor: glass.border },
                ]}
              >
                <View style={[styles.emptyIcon, { backgroundColor: colors.primary + '1A' }]}>
                  <IconReceipt2 size={28} color={colors.primary} strokeWidth={1.8} />
                </View>
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  {expenses.length === 0 ? 'Track your first expense' : `Nothing logged in ${monthName}`}
                </Text>
                <Text style={[styles.emptyBody, { color: colors.textMuted }]}>
                  {expenses.length === 0
                    ? 'Tap Add expense below. Your budget, categories and charts fill in from there.'
                    : 'Add one below, or use the month picker above to look at another month.'}
                </Text>
              </Animated.View>
            ) : (
              <>
                <CategoryBreakdown
                  byCategory={stats.byCategory}
                  currency={settings.currency}
                  onSeeAll={() => goTo('Analytics')}
                />

                <RecentActivity
                  expenses={recent}
                  totalCount={stats.count}
                  currency={settings.currency}
                  groups={settings.categoryGroups || {}}
                  onSeeAll={() => goTo('Expenses')}
                  onSelect={(expense) => {
                    setEditing(expense);
                    setIsFormVisible(true);
                  }}
                />
              </>
            )}
          </MonthTransition>

          <View style={{ height: navbarHeight + 72 }} />
        </View>
      </ScrollView>

      <PressableScale
        style={[
          styles.addButton,
          fabElevation,
          { backgroundColor: colors.primary, bottom: navbarHeight + SPACING.md },
        ]}
        onPress={() => {
          setEditing(null);
          setFormPrefill(null);
          setIsFormVisible(true);
        }}
        accessibilityLabel="Add expense"
        accessibilityRole="button"
      >
        <IconPlus size={22} color={colors.onPrimary} strokeWidth={2.6} />
        <Text style={[styles.addLabel, { color: colors.onPrimary }]}>Add expense</Text>
      </PressableScale>

      <ExpenseForm
        visible={isFormVisible}
        editing={editing}
        prefill={formPrefill}
        onClose={closeForm}
        onAdd={handleAdd}
        onSave={handleSave}
        onDelete={(id) => void deleteExpense(id)}
      />

      <OnboardingModal
        visible={!settings.hasSeenOnboarding}
        onComplete={completeOnboarding}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, position: 'relative' },
  scroll: { flex: 1 },
  content: { padding: GUTTER, alignItems: 'stretch' },
  maxWidthWrapper: {
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
    flex: 1,
  },

  emptyCard: {
    alignItems: 'center',
    padding: SPACING.xl,
    borderRadius: RADII.lg,
    borderWidth: 1,
    marginBottom: SPACING.lg,
    gap: SPACING.md,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { ...TEXT.subheading, textAlign: 'center' },
  emptyBody: { ...TEXT.prose, textAlign: 'center' },

  addButton: {
    position: 'absolute',
    right: GUTTER,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    minHeight: 56,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADII.md,
    zIndex: 10,
  },
  addLabel: { ...TEXT.button },
});

export default React.memo(HomeScreen);
