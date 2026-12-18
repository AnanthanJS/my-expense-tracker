import React, { useMemo } from 'react';
import { tint } from '../../constants/theme';
import { staggerDelay } from '../../constants/motion';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useMotion } from '../../hooks/useMotion';
import { formatCurrencyCompact } from '../../utils/formatCurrency';
import type { MonthPoint } from '../../utils/insights';

interface MonthlyTrendChartProps {
  points: MonthPoint[];
  budget: number;
  currency: string;
}

const PLOT_HEIGHT = 130;

const MonthlyTrendChart: React.FC<MonthlyTrendChartProps> = ({ points, budget, currency }) => {
  const { colors } = useAppTheme();
  const { reducedMotion } = useMotion();

  const max = useMemo(() => {
    const highest = Math.max(...points.map((p) => p.total), budget);
    return highest > 0 ? highest * 1.15 : 1;
  }, [points, budget]);

  const budgetY = budget > 0 ? PLOT_HEIGHT * (1 - budget / max) : -1;

  return (
    <div className="mt-4">
      <div className="relative flex flex-col justify-end" style={{ height: PLOT_HEIGHT }}>
        {budgetY >= 0 && (
          <div className="absolute left-0 right-0 pointer-events-none" style={{ top: budgetY }}>
            <div className="border-t-[1.5px] border-dashed" style={{ borderColor: colors.textDim }} />
          </div>
        )}

        <div className="flex items-end h-full gap-2">
          {points.map((point, idx) => {
            const height = max > 0 ? (point.total / max) * PLOT_HEIGHT : 0;
            const over = budget > 0 && point.total > budget;
            const color = point.isCurrent
              ? over
                ? colors.danger
                : colors.primary
              : tint(colors.primary, '33');

            return (
              <div
                key={`${point.year}-${point.month}`}
                className="flex-1 flex flex-col justify-end h-full"
                title={`${point.label}: ${formatCurrencyCompact(point.total, currency)}`}
              >
                <div
                  className="w-full rounded-[8px] anim-col animate-col-grow"
                  style={{
                    height: Math.max(height, point.total > 0 ? 4 : 0),
                    backgroundColor: color,
                    animationDelay: staggerDelay(idx, reducedMotion),
                  }}
                />
              </div>
            );
          })}
        </div>

        {budgetY >= 0 && (
          <div className="absolute left-0 right-0 pointer-events-none" style={{ top: budgetY }}>
            <p className="text-[12px] leading-[16px] text-left mt-0.5 m-0 truncate" style={{ color: colors.textDim }}>
              budget {formatCurrencyCompact(budget, currency)}
            </p>
          </div>
        )}
      </div>

      <div className="flex gap-2 border-t pt-2 mt-1" style={{ borderColor: colors.surfaceLight }}>
        {points.map((point) => (
          <div key={`${point.year}-${point.month}`} className="flex-1 flex flex-col items-center min-w-0">
            <span
              className="text-[12px] leading-[16px] truncate max-w-full"
              style={{
                color: point.isCurrent ? colors.text : colors.textDim,
                fontWeight: point.isCurrent ? 600 : 400,
              }}
            >
              {point.label}
            </span>
            {point.isCurrent && point.partial && (
              <span className="text-[12px] leading-[16px] mt-0.5 truncate max-w-full" style={{ color: colors.textDim }}>
                so far
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default React.memo(MonthlyTrendChart);
