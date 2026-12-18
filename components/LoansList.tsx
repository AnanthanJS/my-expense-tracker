import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import {
  IconArrowsLeftRight,
  IconCheck,
  IconChevronDown,
  IconChevronUp,
  IconRotateClockwise,
  IconUser,
} from '@tabler/icons-react-native';
import { ELEVATION, GLASS, RADII, SPACING, TEXT, tint } from '../constants/theme';
import { listEntering, listLayout, revealEntering } from '../constants/motion';
import { useAppTheme } from '../hooks/useAppTheme';
import { useNavbarHeight } from '../hooks/useNavbarHeight';
import { formatCurrency, formatCurrencyCompact } from '../utils/formatCurrency';
import { formatDate, toLocalISODate } from '../utils/formatDate';
import { dueLabel, loanState, summarizeLoans } from '../utils/loans';
import type { Expense } from '../utils/storage';
import PressableScale from './PressableScale';

interface LoansListProps {
  expenses: Expense[];
  currency: string;
  onEdit: (expense: Expense) => void;
  onSettle: (id: string) => void;
  onReopen: (id: string) => void;
}

const LoansList: React.FC<LoansListProps> = ({
  expenses,
  currency,
  onEdit,
  onSettle,
  onReopen,
}) => {
  const { colors, isDark } = useAppTheme();
  const glass = isDark ? GLASS.dark : GLASS.light;
  const navbarHeight = useNavbarHeight();
  const [settledExpanded, setSettledExpanded] = useState(false);

  const today = toLocalISODate(new Date());
  const summary = useMemo(() => summarizeLoans(expenses, today), [expenses, today]);

  const settledLoans = useMemo(
    () =>
      expenses
        .filter((e) => e.loan && e.contact && e.loan.settledOn)
        .sort((a, b) => (b.loan!.settledOn ?? '').localeCompare(a.loan!.settledOn ?? '')),
    [expenses],
  );

  const hasAnyLoans = summary.groups.length > 0 || settledLoans.length > 0;

  if (!hasAnyLoans) {
    return (
      <View style={styles.emptyWrap}>
        <View style={[styles.emptyIcon, { backgroundColor: tint(colors.primary, '18') }]}>
          <IconArrowsLeftRight size={32} color={colors.primary} strokeWidth={1.6} />
        </View>
        <Text style={[styles.emptyTitle, { color: colors.textMuted }]}>No loans tracked yet</Text>
        <Text style={[styles.emptyBody, { color: colors.textDim }]}>
          Tag a contact when adding an entry and choose “I lent” or “I borrowed” to track balances here.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={[styles.scrollContent, { paddingBottom: navbarHeight + SPACING.xl }]}
      showsVerticalScrollIndicator={false}
    >
      {/* Summary Card */}
      <Animated.View
        entering={listEntering(0)}
        style={[
          styles.card,
          { backgroundColor: glass.card, borderColor: glass.border, shadowColor: glass.shadow },
        ]}
      >
        <View style={styles.summaryRow}>
          <View style={styles.summaryCol}>
            <Text style={[styles.summaryLabel, { color: colors.textDim }]}>Owed to you</Text>
            <Text
              style={[
                styles.summaryValue,
                { color: summary.totalLent > 0 ? colors.successText : colors.text },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {formatCurrencyCompact(summary.totalLent, currency)}
            </Text>
          </View>
          <View style={[styles.summaryDivider, { backgroundColor: colors.surfaceLight }]} />
          <View style={styles.summaryCol}>
            <Text style={[styles.summaryLabel, { color: colors.textDim }]}>You owe</Text>
            <Text
              style={[
                styles.summaryValue,
                { color: summary.totalBorrowed > 0 ? colors.dangerText : colors.text },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {formatCurrencyCompact(summary.totalBorrowed, currency)}
            </Text>
          </View>
        </View>

        {(summary.overdueCount > 0 || summary.dueSoonCount > 0) && (
          <View style={[styles.alertStrip, { borderTopColor: colors.surfaceLight }]}>
            {summary.overdueCount > 0 && (
              <Text style={[styles.alertText, { color: colors.dangerText }]}>
                {summary.overdueCount} overdue
              </Text>
            )}
            {summary.overdueCount > 0 && summary.dueSoonCount > 0 && (
              <Text style={[styles.alertDot, { color: colors.textDim }]}>·</Text>
            )}
            {summary.dueSoonCount > 0 && (
              <Text style={[styles.alertText, { color: colors.warningText }]}>
                {summary.dueSoonCount} due within 7 days
              </Text>
            )}
          </View>
        )}
      </Animated.View>

      {/* Open Loans Grouped by Contact */}
      {summary.groups.map((group, gIdx) => {
        const netLabel =
          group.net > 0
            ? `Owes you ${formatCurrencyCompact(group.net, currency)}`
            : group.net < 0
              ? `You owe ${formatCurrencyCompact(Math.abs(group.net), currency)}`
              : 'Even';
        const netColor =
          group.net > 0
            ? colors.successText
            : group.net < 0
              ? colors.dangerText
              : colors.textMuted;

        return (
          <Animated.View
            key={group.key}
            entering={listEntering(gIdx + 1)}
            layout={listLayout()}
            style={[
              styles.card,
              { backgroundColor: glass.card, borderColor: glass.border, shadowColor: glass.shadow },
            ]}
          >
            <View style={styles.groupHeader}>
              <View style={styles.groupTitleWrap}>
                <View style={[styles.avatar, { backgroundColor: tint(colors.primary, '18') }]}>
                  <IconUser size={18} color={colors.primary} strokeWidth={2} />
                </View>
                <Text style={[styles.groupName, { color: colors.text }]} numberOfLines={1}>
                  {group.contactName}
                </Text>
              </View>
              <Text style={[styles.netLabel, { color: netColor }]}>{netLabel}</Text>
            </View>

            <View style={styles.loanRows}>
              {group.loans.map((item, idx) => {
                const loan = item.loan!;
                const state = loanState(loan, today);
                const dueText = dueLabel(loan, today);
                const dueTone =
                  state === 'overdue'
                    ? colors.dangerText
                    : state === 'due-soon'
                      ? colors.warningText
                      : colors.textDim;
                const actionLabel = loan.direction === 'lent' ? 'Got it back' : 'Paid back';

                return (
                  <View
                    key={item.id}
                    style={[
                      styles.loanRow,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: colors.surfaceLight },
                    ]}
                  >
                    <PressableScale
                      style={styles.loanInfo}
                      onPress={() => onEdit(item)}
                      accessibilityRole="button"
                      accessibilityLabel={`${item.description}, ${formatCurrency(item.amount, currency)}, ${dueText}`}
                      accessibilityHint="Opens loan for editing"
                    >
                      <Text style={[styles.loanDesc, { color: colors.text }]} numberOfLines={1}>
                        {item.description}
                      </Text>
                      <Text style={[styles.loanMeta, { color: colors.textDim }]} numberOfLines={1}>
                        {loan.direction === 'lent' ? 'You lent' : 'You borrowed'} ·{' '}
                        {formatDate(item.date)}
                      </Text>
                      <Text style={[styles.loanDue, { color: dueTone }]}>{dueText}</Text>
                    </PressableScale>

                    <View style={styles.loanActions}>
                      <Text style={[styles.loanAmount, { color: colors.text }]} numberOfLines={1}>
                        {formatCurrency(item.amount, currency)}
                      </Text>
                      <PressableScale
                        style={[
                          styles.settleBtn,
                          { backgroundColor: tint(colors.success, '1A') },
                        ]}
                        onPress={() => onSettle(item.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`${actionLabel} for ${item.description}`}
                      >
                        <IconCheck size={14} color={colors.successText} strokeWidth={2.6} />
                        <Text style={[styles.settleText, { color: colors.successText }]}>
                          {actionLabel}
                        </Text>
                      </PressableScale>
                    </View>
                  </View>
                );
              })}
            </View>
          </Animated.View>
        );
      })}

      {/* Collapsible Settled Loans */}
      {settledLoans.length > 0 && (
        <Animated.View
          layout={listLayout()}
          style={[
            styles.card,
            styles.settledCard,
            { backgroundColor: glass.card, borderColor: glass.border, shadowColor: glass.shadow },
          ]}
        >
          <PressableScale
            style={styles.settledHeader}
            onPress={() => setSettledExpanded((v) => !v)}
            accessibilityRole="button"
            accessibilityState={{ expanded: settledExpanded }}
            accessibilityLabel={`Settled loans, ${settledLoans.length}`}
          >
            <Text style={[styles.settledTitle, { color: colors.textMuted }]}>
              Settled ({settledLoans.length})
            </Text>
            {settledExpanded ? (
              <IconChevronUp size={18} color={colors.textDim} />
            ) : (
              <IconChevronDown size={18} color={colors.textDim} />
            )}
          </PressableScale>

          {settledExpanded && (
            <Animated.View entering={revealEntering()} style={styles.settledBody}>
              {settledLoans.map((item, idx) => (
                <View
                  key={item.id}
                  style={[
                    styles.loanRow,
                    idx > 0 && { borderTopWidth: 1, borderTopColor: colors.surfaceLight },
                  ]}
                >
                  <PressableScale
                    style={styles.loanInfo}
                    onPress={() => onEdit(item)}
                    accessibilityRole="button"
                    accessibilityLabel={`${item.description}, settled`}
                  >
                    <Text style={[styles.loanDesc, { color: colors.textMuted }]} numberOfLines={1}>
                      {item.description}
                    </Text>
                    <Text style={[styles.loanMeta, { color: colors.textDim }]} numberOfLines={1}>
                      {item.loan?.direction === 'lent' ? 'Lent to' : 'Borrowed from'}{' '}
                      {item.contact?.name} · Settled {formatDate(item.loan!.settledOn!)}
                    </Text>
                  </PressableScale>

                  <Text style={[styles.settledAmount, { color: colors.textMuted }]} numberOfLines={1}>
                    {formatCurrency(item.amount, currency)}
                  </Text>

                  <PressableScale
                    style={[styles.reopenBtn, { backgroundColor: colors.surfaceLight }]}
                    onPress={() => onReopen(item.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Reopen ${item.description}`}
                  >
                    <IconRotateClockwise size={14} color={colors.textMuted} strokeWidth={2.2} />
                    <Text style={[styles.reopenText, { color: colors.textMuted }]}>Reopen</Text>
                  </PressableScale>
                </View>
              ))}
            </Animated.View>
          )}
        </Animated.View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.xxl * 2,
    paddingHorizontal: SPACING.xl,
    gap: SPACING.md,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { ...TEXT.subheading, textAlign: 'center' },
  emptyBody: { ...TEXT.prose, textAlign: 'center', maxWidth: 300 },
  scrollContent: {
    paddingHorizontal: 20,
    gap: SPACING.lg,
  },
  card: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.md,
    ...ELEVATION.sm,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  summaryCol: {
    flex: 1,
    gap: 2,
  },
  summaryDivider: {
    width: 1,
    marginHorizontal: SPACING.md,
  },
  summaryLabel: { ...TEXT.caption },
  summaryValue: { ...TEXT.moneyTitle },
  alertStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
  },
  alertText: { ...TEXT.labelSm },
  alertDot: { ...TEXT.labelSm },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  groupTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    flex: 1,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupName: { ...TEXT.subheading, flex: 1 },
  netLabel: { ...TEXT.moneySm, flexShrink: 0 },
  loanRows: {},
  loanRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.md,
  },
  loanInfo: {
    flex: 1,
    minHeight: 44,
    justifyContent: 'center',
    gap: 2,
  },
  loanDesc: { ...TEXT.rowTitle },
  loanMeta: { ...TEXT.caption },
  loanDue: { ...TEXT.labelSm, marginTop: 2 },
  loanActions: {
    alignItems: 'flex-end',
    gap: SPACING.sm,
    flexShrink: 0,
  },
  loanAmount: { ...TEXT.money },
  settleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    minHeight: 44,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.xs,
  },
  settleText: { ...TEXT.labelSm },
  settledCard: {
    paddingVertical: SPACING.sm,
    gap: 0,
  },
  settledHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
  },
  settledTitle: { ...TEXT.button },
  settledBody: {
    paddingBottom: SPACING.xs,
  },
  settledAmount: { ...TEXT.money, flexShrink: 0 },
  reopenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    minHeight: 44,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.xs,
    flexShrink: 0,
  },
  reopenText: { ...TEXT.labelSm },
});

export default React.memo(LoansList);
