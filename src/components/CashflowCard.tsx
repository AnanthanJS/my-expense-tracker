import React, { useMemo } from 'react';
import { IconTargetArrow, IconTrendingUp, IconAlertCircle, IconChevronRight } from '@tabler/icons-react';
import { tint } from '../constants/theme';
import { useAppTheme } from '../hooks/useAppTheme';
import { computeCashflowSummary } from '../utils/expenseRules';
import { formatCurrencyCompact } from '../utils/formatCurrency';
import AnimatedNumber from './AnimatedNumber';

interface CashflowCardProps {
  income: number;
  spent: number;
  budget: number;
  savingsGoal: number;
  currency: string;
  onOpenAnalytics: () => void;
  onOpenSettings: () => void;
}

const CashflowCard: React.FC<CashflowCardProps> = ({
  income,
  spent,
  budget,
  savingsGoal,
  currency,
  onOpenAnalytics,
  onOpenSettings,
}) => {
  const { colors, glass } = useAppTheme();

  const summary = useMemo(
    () => computeCashflowSummary({ income, spent, budget, savingsGoal }),
    [income, spent, budget, savingsGoal],
  );

  // Only show once user has set an income or a savings goal
  if (summary.income <= 0 && summary.savingsGoal <= 0) {
    return null;
  }

  const positive = summary.netSavings >= 0;
  const netTone =
    summary.status === 'deficit'
      ? colors.danger
      : summary.status === 'tight'
        ? colors.warning
        : colors.success;
  const netTextTone =
    summary.status === 'deficit'
      ? colors.dangerText
      : summary.status === 'tight'
        ? colors.warningText
        : colors.successText;

  const spentRatio = summary.income > 0 ? Math.min(100, Math.round((summary.spent / summary.income) * 100)) : 0;

  return (
    <section
      aria-label="Income versus spend and savings goal"
      className="rounded-[20px] border p-4 mb-4 animate-fade-up"
      style={{
        backgroundColor: glass.card,
        borderColor: glass.border,
        boxShadow: glass.shadow,
      }}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0"
            style={{ backgroundColor: tint(netTone, '1A') }}
          >
            {summary.status === 'deficit' ? (
              <IconAlertCircle size={17} color={netTone} stroke={2.2} />
            ) : (
              <IconTrendingUp size={17} color={netTone} stroke={2.2} />
            )}
          </div>
          <span className="text-[12px] font-medium truncate" style={{ color: colors.textDim }}>
            Cashflow &amp; savings
          </span>
        </div>

        <button
          type="button"
          onClick={summary.income > 0 ? onOpenAnalytics : onOpenSettings}
          className="flex items-center gap-1 text-[13px] font-semibold cursor-pointer pressable-scale min-h-[44px] px-2 -mr-2"
          style={{ color: colors.primary }}
        >
          <span>{summary.income > 0 ? '6-mo view' : 'Set income'}</span>
          <IconChevronRight size={15} stroke={2.4} />
        </button>
      </div>

      {summary.income > 0 ? (
        <>
          <div className="grid grid-cols-3 gap-2 mb-3">
            <div className="rounded-[12px] px-3 py-2" style={{ backgroundColor: colors.surfaceLight }}>
              <span className="block text-[12px]" style={{ color: colors.textDim }}>
                Income
              </span>
              <span className="block text-[15px] font-bold tabular-nums truncate mt-0.5" style={{ color: colors.text }}>
                {formatCurrencyCompact(summary.income, currency)}
              </span>
            </div>
            <div className="rounded-[12px] px-3 py-2" style={{ backgroundColor: colors.surfaceLight }}>
              <span className="block text-[12px]" style={{ color: colors.textDim }}>
                Spend
              </span>
              <span className="block text-[15px] font-bold tabular-nums truncate mt-0.5" style={{ color: colors.text }}>
                {formatCurrencyCompact(summary.spent, currency)}
              </span>
            </div>
            <div className="rounded-[12px] px-3 py-2" style={{ backgroundColor: tint(netTone, '14') }}>
              <span className="block text-[12px]" style={{ color: colors.textDim }}>
                {positive ? 'Saved' : 'Deficit'}
              </span>
              <AnimatedNumber
                value={Math.abs(summary.netSavings)}
                formatter={(n) => `${positive ? '' : '-'}${formatCurrencyCompact(n, currency)}`}
                className="block text-[15px] font-bold tabular-nums truncate mt-0.5"
                style={{ color: netTextTone }}
              />
            </div>
          </div>

          {/* Income vs Spend bar */}
          <div className="h-2 rounded-full overflow-hidden mb-1.5" style={{ backgroundColor: colors.surfaceLight }}>
            <div
              className="h-full rounded-full anim-bar"
              style={{
                width: `${spentRatio}%`,
                backgroundColor: summary.spent > summary.income ? colors.danger : colors.primary,
              }}
            />
          </div>
          <div className="flex items-center justify-between text-[12px] tabular-nums" style={{ color: colors.textDim }}>
            <span>{spentRatio}% of income spent</span>
            {summary.savingsRatePct !== null && (
              <span style={{ color: netTextTone, fontWeight: 600 }}>
                {summary.savingsRatePct >= 0
                  ? `${summary.savingsRatePct}% savings rate`
                  : `${Math.abs(summary.savingsRatePct)}% over income`}
              </span>
            )}
          </div>
        </>
      ) : (
        <p className="text-[13px] m-0 mb-2" style={{ color: colors.textMuted }}>
          Add your monthly income in Settings to track cashflow against your{' '}
          {formatCurrencyCompact(summary.savingsGoal, currency)} savings goal.
        </p>
      )}

      {summary.savingsGoal > 0 && summary.goalProgressPct !== null && (
        <div
          className="mt-3 pt-3 border-t"
          style={{ borderTopColor: colors.surfaceLight }}
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="flex items-center gap-1.5 text-[12px] font-medium" style={{ color: colors.text }}>
              <IconTargetArrow size={15} color={colors.success} stroke={2.2} />
              Savings goal ({formatCurrencyCompact(summary.savingsGoal, currency)})
            </span>
            <span
              className="text-[12px] font-semibold tabular-nums"
              style={{
                color: summary.goalProgressPct >= 100 ? colors.successText : colors.textMuted,
              }}
            >
              {summary.goalProgressPct}% reached
            </span>
          </div>
          <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: colors.surfaceLight }}>
            <div
              className="h-full rounded-full anim-bar"
              style={{
                width: `${summary.goalProgressPct}%`,
                backgroundColor: summary.goalProgressPct >= 100 ? colors.success : colors.accent,
              }}
            />
          </div>
        </div>
      )}
    </section>
  );
};

export default React.memo(CashflowCard);
