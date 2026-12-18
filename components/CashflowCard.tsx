import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import {
  IconAlertCircle,
  IconChevronRight,
  IconTargetArrow,
  IconTrendingUp,
} from '@tabler/icons-react-native';
import { ELEVATION, GLASS, RADII, SPACING, TEXT, tint } from '../constants/theme';
import { listEntering } from '../constants/motion';
import { useAppTheme } from '../hooks/useAppTheme';
import { computeCashflowSummary, parseNonNegativeMoney } from '../utils/expenseRules';
import { formatCurrencyCompact } from '../utils/formatCurrency';
import AnimatedBar from './AnimatedBar';
import AnimatedNumber from './AnimatedNumber';
import PressableScale from './PressableScale';

interface CashflowCardProps {
  incomeStr: string;
  savingsGoalStr?: string;
  spent: number;
  budget?: number;
  currency: string;
  onOpenAnalytics: () => void;
  onOpenSettings: () => void;
}

const CashflowCard: React.FC<CashflowCardProps> = ({
  incomeStr,
  savingsGoalStr,
  spent,
  budget = 0,
  currency,
  onOpenAnalytics,
  onOpenSettings,
}) => {
  const { colors, isDark } = useAppTheme();
  const glass = isDark ? GLASS.dark : GLASS.light;

  const summary = useMemo(
    () =>
      computeCashflowSummary({
        income: parseNonNegativeMoney(incomeStr) ?? 0,
        spent,
        budget,
        savingsGoal: parseNonNegativeMoney(savingsGoalStr ?? '') ?? 0,
      }),
    [incomeStr, spent, budget, savingsGoalStr],
  );

  if (summary.income <= 0 && summary.savingsGoal <= 0) {
    return null;
  }

  const positive = summary.netSavings >= 0;
  const netTone =
    summary.status === 'deficit'
      ? colors.danger
      : summary.status === 'on-track'
        ? colors.success
        : colors.primary;
  const netTextTone =
    summary.status === 'deficit'
      ? colors.dangerText
      : summary.status === 'on-track'
        ? colors.successText
        : colors.primary;

  const spentRatio =
    summary.income > 0 ? Math.min(100, Math.round((summary.spent / summary.income) * 100)) : 0;

  return (
    <Animated.View
      entering={listEntering(1)}
      style={[
        styles.container,
        { backgroundColor: glass.card, borderColor: glass.border, shadowColor: glass.shadow },
      ]}
      accessible
      accessibilityLabel="Monthly cashflow and savings"
    >
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={[styles.iconWrap, { backgroundColor: tint(netTone, '1A') }]}>
            {summary.status === 'deficit' ? (
              <IconAlertCircle size={18} color={netTone} strokeWidth={2.2} />
            ) : (
              <IconTrendingUp size={18} color={netTone} strokeWidth={2.2} />
            )}
          </View>
          <Text style={[styles.title, { color: colors.textDim }]} numberOfLines={1}>
            Cashflow &amp; savings
          </Text>
        </View>

        <PressableScale
          onPress={summary.income > 0 ? onOpenAnalytics : onOpenSettings}
          style={styles.actionBtn}
          accessibilityRole="button"
          accessibilityLabel={summary.income > 0 ? 'View 6-month cashflow in Analytics' : 'Set income in Settings'}
        >
          <Text style={[styles.actionText, { color: colors.primary }]}>
            {summary.income > 0 ? '6-mo view' : 'Set income'}
          </Text>
          <IconChevronRight size={15} color={colors.primary} strokeWidth={2.4} />
        </PressableScale>
      </View>

      {summary.income > 0 ? (
        <>
          <View style={styles.tiles}>
            <View style={[styles.tile, { backgroundColor: colors.surfaceLight }]}>
              <Text style={[styles.tileLabel, { color: colors.textDim }]}>Income</Text>
              <Text
                style={[styles.tileValue, { color: colors.text }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {formatCurrencyCompact(summary.income, currency)}
              </Text>
            </View>

            <View style={[styles.tile, { backgroundColor: colors.surfaceLight }]}>
              <Text style={[styles.tileLabel, { color: colors.textDim }]}>Spend</Text>
              <Text
                style={[styles.tileValue, { color: colors.text }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {formatCurrencyCompact(summary.spent, currency)}
              </Text>
            </View>

            <View style={[styles.tile, { backgroundColor: tint(netTone, '14') }]}>
              <Text style={[styles.tileLabel, { color: colors.textDim }]}>
                {positive ? 'Saved' : 'Deficit'}
              </Text>
              <AnimatedNumber
                value={Math.abs(summary.netSavings)}
                prefix={currency}
                negative={!positive}
                style={[styles.tileValue, { color: netTextTone, minHeight: TEXT.money.lineHeight }]}
              />
            </View>
          </View>

          <View style={[styles.track, { backgroundColor: colors.surfaceLight }]}>
            <AnimatedBar
              percent={spentRatio}
              color={summary.spent > summary.income ? colors.danger : colors.primary}
              style={styles.fill}
            />
          </View>

          <View style={styles.footRow}>
            <Text style={[styles.footLabel, { color: colors.textDim }]}>
              {spentRatio}% of income spent
            </Text>
            {summary.savingsRatePct !== null && (
              <Text style={[styles.footRate, { color: netTextTone }]}>
                {summary.savingsRatePct >= 0
                  ? `${summary.savingsRatePct}% savings rate`
                  : `${Math.abs(summary.savingsRatePct)}% over income`}
              </Text>
            )}
          </View>
        </>
      ) : (
        <Text style={[styles.emptyHint, { color: colors.textMuted }]}>
          Add your monthly income in Settings to track cashflow against your{' '}
          {formatCurrencyCompact(summary.savingsGoal, currency)} savings goal.
        </Text>
      )}

      {summary.savingsGoal > 0 && summary.goalProgressPct !== null && (
        <View style={[styles.goalSection, { borderTopColor: colors.surfaceLight }]}>
          <View style={styles.goalHeader}>
            <View style={styles.goalTitleWrap}>
              <IconTargetArrow size={16} color={colors.success} strokeWidth={2.2} />
              <Text style={[styles.goalTitle, { color: colors.text }]}>
                Savings goal ({formatCurrencyCompact(summary.savingsGoal, currency)})
              </Text>
            </View>
            <Text
              style={[
                styles.goalPct,
                { color: summary.goalProgressPct >= 100 ? colors.successText : colors.textMuted },
              ]}
            >
              {summary.goalProgressPct}% reached
            </Text>
          </View>
          <View style={[styles.track, { backgroundColor: colors.surfaceLight }]}>
            <AnimatedBar
              percent={summary.goalProgressPct}
              color={summary.goalProgressPct >= 100 ? colors.success : colors.accent}
              style={styles.fill}
            />
          </View>
        </View>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: SPACING.lg,
    marginBottom: SPACING.lg,
    ...ELEVATION.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    flex: 1,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: RADII.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { ...TEXT.labelSm, flexShrink: 1 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 44,
    paddingHorizontal: SPACING.xs,
    marginRight: -SPACING.xs,
  },
  actionText: { ...TEXT.buttonSm },
  tiles: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  tile: {
    flex: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    gap: 2,
  },
  tileLabel: { ...TEXT.caption },
  tileValue: { ...TEXT.money },
  track: {
    height: 8,
    borderRadius: RADII.pill,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: RADII.pill,
  },
  footRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SPACING.sm,
    gap: SPACING.sm,
  },
  footLabel: { ...TEXT.caption, fontVariant: ['tabular-nums'] },
  footRate: { ...TEXT.moneySm },
  emptyHint: { ...TEXT.bodySm, marginBottom: SPACING.sm },
  goalSection: {
    marginTop: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    gap: SPACING.sm,
  },
  goalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  goalTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    flex: 1,
  },
  goalTitle: { ...TEXT.labelSm, flexShrink: 1 },
  goalPct: { ...TEXT.moneySm },
});

export default React.memo(CashflowCard);
