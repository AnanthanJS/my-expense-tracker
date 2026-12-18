import React, { useMemo } from 'react';
import { IconArrowUpRight, IconArrowDownRight } from '@tabler/icons-react';
import { tint } from '../constants/theme';
import { useAppTheme } from '../hooks/useAppTheme';
import { formatCurrency, formatCurrencyCompact } from '../utils/formatCurrency';
import type { CategorySlice } from '../hooks/useMonthlyStats';
import AnimatedNumber from './AnimatedNumber';

interface SummaryCardProps {
  total: number;
  budget: number;
  count: number;
  average: number | null;
  topCategory: CategorySlice | null;
  trendPct: number | null;
  currency: string;
}

const SummaryCard: React.FC<SummaryCardProps> = ({
  total,
  budget,
  count,
  average,
  topCategory,
  trendPct,
  currency,
}) => {
  const { colors, glass } = useAppTheme();

  const isOver = budget > 0 && total > budget;
  const over = isOver ? total - budget : 0;
  const remaining = budget > 0 ? Math.max(budget - total, 0) : 0;

  const segments = useMemo(() => {
    if (budget <= 0) return { budgetPct: 0, overPct: 0, fill: 0 };
    if (isOver) {
      return {
        budgetPct: (budget / total) * 100,
        overPct: (over / total) * 100,
        fill: 100,
      };
    }
    return { budgetPct: 100, overPct: 0, fill: (total / budget) * 100 };
  }, [budget, total, over, isOver]);

  const trendUp = trendPct !== null && trendPct > 0;
  const trendTone = trendUp ? colors.danger : colors.success;
  const trendTextTone = trendUp ? colors.dangerText : colors.successText;
  const TrendIcon = trendUp ? IconArrowUpRight : IconArrowDownRight;

  return (
    <section
      aria-label={`Spent ${formatCurrencyCompact(total, currency)} of ${formatCurrencyCompact(budget, currency)}`}
      className="rounded-[20px] border p-4 mb-4"
      style={{
        background: glass.heroGradient,
        borderColor: glass.border,
        boxShadow: glass.shadowMd,
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] leading-[16px] font-medium" style={{ color: colors.textDim }}>
          Spent this month
        </span>
        {trendPct !== null && Math.abs(trendPct) >= 1 && (
          <div
            className="flex items-center gap-1 px-3 py-1 rounded-full"
            style={{ backgroundColor: tint(trendTone, '1A') }}
          >
            <TrendIcon size={14} color={trendTextTone} stroke={2.6} />
            <span className="text-[13px] leading-[18px] font-semibold tabular-nums" style={{ color: trendTextTone }}>
              {Math.abs(Math.round(trendPct))}%
            </span>
          </div>
        )}
      </div>

      <div className="flex items-baseline gap-2 mt-2 mb-4 flex-wrap">
        <AnimatedNumber
          value={total}
          formatter={(n) => formatCurrency(n, currency)}
          className="font-display text-[32px] leading-[38px] font-extrabold tracking-[-0.8px] tabular-nums"
          style={{ color: colors.text }}
        />
        {budget > 0 && (
          <span className="text-[15px] leading-[22px] shrink-0" style={{ color: colors.textDim }}>
            of {formatCurrency(budget, currency)}
          </span>
        )}
      </div>

      {budget > 0 && (
        <>
          <div
            className="h-3 rounded-full overflow-hidden"
            style={{ backgroundColor: colors.surfaceLight }}
          >
            {isOver ? (
              <div className="flex h-full w-full">
                <div
                  className="h-full anim-bar"
                  style={{ width: `${segments.budgetPct}%`, backgroundColor: colors.primary }}
                />
                <div
                  className="h-full anim-bar"
                  style={{ width: `${segments.overPct}%`, backgroundColor: colors.danger }}
                />
              </div>
            ) : (
              <div
                className="h-full rounded-full anim-bar"
                style={{ width: `${segments.fill}%`, backgroundColor: colors.primary }}
              />
            )}
          </div>

          <div className="flex justify-between gap-2 mt-2">
            <span className="text-[13px] leading-[18px] font-semibold tabular-nums" style={{ color: colors.primary }}>
              {formatCurrencyCompact(budget, currency)} budget
            </span>
            <span
              className="text-[13px] leading-[18px] font-semibold tabular-nums"
              style={{ color: isOver ? colors.dangerText : colors.textDim }}
            >
              {isOver
                ? `${formatCurrencyCompact(over, currency)} over`
                : `${formatCurrencyCompact(remaining, currency)} left`}
            </span>
          </div>
        </>
      )}

      <div className="h-[1px] my-4" style={{ backgroundColor: colors.surfaceLight }} />

      <div className="flex items-stretch">
        <div className="flex-1 min-w-0 flex flex-col gap-0.5">
          <span className="text-[12px] leading-[16px] truncate" style={{ color: colors.textDim }}>
            Transactions
          </span>
          <span className="text-[15px] leading-[22px] font-bold tabular-nums truncate" style={{ color: colors.text }}>
            {count > 0 ? count : '—'}
          </span>
        </div>

        <div className="w-[1px] mx-2" style={{ backgroundColor: colors.surfaceLight }} />

        <div className="flex-1 min-w-0 flex flex-col gap-0.5">
          <span className="text-[12px] leading-[16px] truncate" style={{ color: colors.textDim }}>
            Avg / expense
          </span>
          <span className="text-[15px] leading-[22px] font-bold tabular-nums truncate" style={{ color: colors.text }}>
            {average !== null ? formatCurrencyCompact(average, currency) : '—'}
          </span>
        </div>

        <div className="w-[1px] mx-2" style={{ backgroundColor: colors.surfaceLight }} />

        <div className="flex-1 min-w-0 flex flex-col gap-0.5">
          <span className="text-[12px] leading-[16px] truncate" style={{ color: colors.textDim }}>
            Top category
          </span>
          <span className="text-[15px] leading-[22px] font-bold truncate" style={{ color: colors.text }}>
            {topCategory ? topCategory.category : '—'}
          </span>
        </div>
      </div>
    </section>
  );
};

export default React.memo(SummaryCard);
