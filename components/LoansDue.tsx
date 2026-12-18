import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { IconChevronRight, IconClockExclamation } from '@tabler/icons-react-native';
import { calloutBorder, calloutTint, RADII, SPACING, TEXT, tint } from '../constants/theme';
import { listEntering } from '../constants/motion';
import { useAppTheme } from '../hooks/useAppTheme';
import { formatCurrencyCompact } from '../utils/formatCurrency';
import { toLocalISODate } from '../utils/formatDate';
import { dueLabel, loanState, loansNeedingAttention } from '../utils/loans';
import type { Expense } from '../utils/storage';
import PressableScale from './PressableScale';

interface LoansDueProps {
  expenses: Expense[];
  currency: string;
  onSeeAll: () => void;
}

const LoansDue: React.FC<LoansDueProps> = ({ expenses, currency, onSeeAll }) => {
  const { colors, isDark } = useAppTheme();
  const today = toLocalISODate(new Date());

  const attention = useMemo(() => loansNeedingAttention(expenses, today), [expenses, today]);
  if (attention.length === 0) return null;

  const overdueCount = attention.filter((e) => loanState(e.loan!, today) === 'overdue').length;
  const tone = overdueCount > 0 ? colors.danger : colors.warning;
  const topLoan = attention[0];
  const topAction = topLoan.loan!.direction === 'lent' ? 'owed by' : 'you owe';

  return (
    <Animated.View
      entering={listEntering(0)}
      style={[
        styles.container,
        {
          backgroundColor: calloutTint(tone, isDark),
          borderColor: calloutBorder(tone, isDark),
        },
      ]}
      accessible
      accessibilityLabel="Loans due soon"
    >
      <View style={[styles.iconWrap, { backgroundColor: tint(tone, '22') }]}>
        <IconClockExclamation size={20} color={tone} strokeWidth={2.2} />
      </View>

      <View style={styles.body}>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
          {overdueCount > 0
            ? `${overdueCount} overdue loan${overdueCount === 1 ? '' : 's'}`
            : `${attention.length} loan${attention.length === 1 ? '' : 's'} due soon`}
        </Text>
        <Text style={[styles.detail, { color: colors.textMuted }]} numberOfLines={2}>
          {formatCurrencyCompact(topLoan.amount, currency)} {topAction} {topLoan.contact?.name} ·{' '}
          {dueLabel(topLoan.loan!, today)}
          {attention.length > 1 ? ` (+${attention.length - 1} more)` : ''}
        </Text>
      </View>

      <PressableScale
        onPress={onSeeAll}
        style={styles.actionBtn}
        accessibilityRole="button"
        accessibilityLabel="See all loans"
      >
        <Text style={[styles.actionText, { color: colors.primary }]}>See all</Text>
        <IconChevronRight size={16} color={colors.primary} strokeWidth={2.4} />
      </PressableScale>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.lg,
    borderRadius: RADII.lg,
    borderWidth: 1,
    marginBottom: SPACING.lg,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  body: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...TEXT.rowTitle,
  },
  detail: {
    ...TEXT.caption,
    fontVariant: ['tabular-nums'],
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 44,
    paddingHorizontal: SPACING.xs,
    flexShrink: 0,
  },
  actionText: {
    ...TEXT.buttonSm,
  },
});

export default React.memo(LoansDue);
