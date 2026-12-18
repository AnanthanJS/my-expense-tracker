import React, { useMemo } from 'react';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useMotion } from '../../hooks/useMotion';
import { staggerDelay } from '../../constants/motion';
import { formatCurrencyCompact } from '../../utils/formatCurrency';
import type { CashflowPoint } from '../../utils/insights';

interface CashflowChartProps {
  points: CashflowPoint[];
  currency: string;
}

const CHART_HEIGHT = 136;

const CashflowChart: React.FC<CashflowChartProps> = ({ points, currency }) => {
  const { colors } = useAppTheme();
  const { reducedMotion } = useMotion();

  const maxValue = useMemo(() => {
    const peak = Math.max(1, ...points.flatMap((p) => [p.income, p.spent]));
    return peak * 1.08;
  }, [points]);

  return (
    <div className="mt-4">
      <div className="flex items-center gap-4 mb-3">
        <div className="flex items-center gap-1.5 text-[12px]" style={{ color: colors.textMuted }}>
          <span className="w-2.5 h-2.5 rounded-[3px]" style={{ backgroundColor: colors.success }} />
          <span>Income</span>
        </div>
        <div className="flex items-center gap-1.5 text-[12px]" style={{ color: colors.textMuted }}>
          <span className="w-2.5 h-2.5 rounded-[3px]" style={{ backgroundColor: colors.primary }} />
          <span>Spend</span>
        </div>
      </div>

      <div className="grid grid-cols-6 gap-2 items-end">
        {points.map((pt, idx) => {
          const incomeHeight = pt.income > 0 ? Math.max(4, Math.round((pt.income / maxValue) * CHART_HEIGHT)) : 0;
          const spentHeight = pt.spent > 0 ? Math.max(4, Math.round((pt.spent / maxValue) * CHART_HEIGHT)) : 0;
          const overspent = pt.spent > pt.income && pt.income > 0;
          const netTone = pt.net >= 0 ? colors.successText : colors.dangerText;
          const delay = staggerDelay(idx, reducedMotion);

          return (
            <div key={pt.label} className="flex flex-col items-center gap-1.5 min-w-0">
              <div
                className="w-full flex items-end justify-center gap-1 px-0.5 border-b"
                style={{
                  height: CHART_HEIGHT,
                  borderBottomColor: colors.surfaceLight,
                }}
              >
                <div
                  title={`Income: ${formatCurrencyCompact(pt.income, currency)}`}
                  className="w-3 sm:w-3.5 rounded-t-[4px] anim-col animate-col-grow"
                  style={{
                    height: incomeHeight,
                    backgroundColor: colors.success,
                    opacity: pt.isCurrent ? 0.95 : 0.65,
                    animationDelay: delay,
                  }}
                />
                <div
                  title={`Spent: ${formatCurrencyCompact(pt.spent, currency)}`}
                  className="w-3 sm:w-3.5 rounded-t-[4px] anim-col animate-col-grow"
                  style={{
                    height: spentHeight,
                    backgroundColor: overspent ? colors.danger : colors.primary,
                    opacity: pt.isCurrent ? 1 : 0.72,
                    animationDelay: delay,
                  }}
                />
              </div>

              <span
                className="text-[12px] leading-[16px] font-semibold truncate max-w-full"
                style={{ color: pt.isCurrent ? colors.text : colors.textDim }}
              >
                {pt.label}
              </span>
              <span
                className="text-[12px] leading-[16px] font-medium tabular-nums truncate max-w-full"
                style={{ color: netTone }}
              >
                {pt.net >= 0 ? '+' : '-'}
                {formatCurrencyCompact(Math.abs(pt.net), currency)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default React.memo(CashflowChart);
