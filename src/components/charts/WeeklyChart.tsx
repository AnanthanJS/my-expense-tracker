import React, { useMemo } from 'react';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useMotion } from '../../hooks/useMotion';
import { staggerDelay } from '../../constants/motion';
import { formatCurrencyCompact } from '../../utils/formatCurrency';
import type { WeeklyPace } from '../../utils/insights';

interface WeeklyChartProps {
  pace: WeeklyPace;
  currency: string;
}

const PLOT_HEIGHT = 150;

const WeeklyChart: React.FC<WeeklyChartProps> = ({ pace, currency }) => {
  const { colors } = useAppTheme();
  const { reducedMotion } = useMotion();
  const { buckets, pace: weeklyPace } = pace;

  const max = useMemo(() => {
    const highest = Math.max(...buckets.map((b) => b.amount), weeklyPace);
    return highest > 0 ? highest * 1.18 : 1;
  }, [buckets, weeklyPace]);

  const paceY = weeklyPace > 0 ? PLOT_HEIGHT * (1 - weeklyPace / max) : -1;
  const spent = buckets.filter((b) => b.elapsed).map((b) => b.amount);
  const largest = Math.max(...spent, 1);
  const hasFuture = buckets.some((b) => !b.elapsed);

  return (
    <div className="mt-4">
      <div className="relative flex flex-col justify-end" style={{ height: PLOT_HEIGHT }}>
        {paceY >= 0 && (
          <div className="absolute left-0 right-0 pointer-events-none" style={{ top: paceY }}>
            <div className="border-t-[1.5px] border-dashed" style={{ borderColor: colors.danger }} />
          </div>
        )}

        <div className="flex items-end h-full gap-2">
          {buckets.map((bucket, idx) => {
            const height = max > 0 ? (bucket.amount / max) * PLOT_HEIGHT : 0;
            const weight = largest > 0 ? 0.45 + 0.55 * (bucket.amount / largest) : 1;
            const delay = staggerDelay(idx, reducedMotion);

            return (
              <div key={bucket.label} className="flex-1 flex flex-col items-center justify-end gap-1 h-full">
                {bucket.elapsed && bucket.amount > 0 && (
                  <span
                    className="text-[12px] leading-[16px] tabular-nums truncate max-w-full"
                    style={{ color: colors.text }}
                  >
                    {formatCurrencyCompact(bucket.amount, currency)}
                  </span>
                )}
                {bucket.elapsed ? (
                  <div
                    className="w-full rounded-[8px] anim-col animate-col-grow"
                    style={{
                      height: Math.max(height, bucket.amount > 0 ? 4 : 0),
                      backgroundColor: colors.primary,
                      opacity: weight,
                      animationDelay: delay,
                    }}
                  />
                ) : (
                  <div
                    className="w-full rounded-[8px] border-[1.5px] border-dashed"
                    style={{
                      height: PLOT_HEIGHT * 0.42,
                      borderColor: colors.surfaceLight,
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>

        {paceY >= 0 && (
          <div className="absolute left-0 right-0 pointer-events-none" style={{ top: paceY }}>
            <p className="text-[12px] leading-[16px] text-right mt-0.5 m-0 truncate" style={{ color: colors.dangerText }}>
              pace to stay in budget · {formatCurrencyCompact(weeklyPace, currency)}
            </p>
          </div>
        )}
      </div>

      <div className="flex gap-2 border-t pt-2 mt-1" style={{ borderColor: colors.surfaceLight }}>
        {buckets.map((bucket) => (
          <div key={bucket.label} className="flex-1 text-center min-w-0">
            <span
              className="text-[12px] leading-[16px] tabular-nums truncate block"
              style={{ color: bucket.elapsed ? colors.textMuted : colors.textDim }}
            >
              {bucket.label}
            </span>
          </div>
        ))}
      </div>

      {hasFuture && (
        <p className="text-[12px] leading-[16px] text-right mt-0.5 m-0" style={{ color: colors.textDim }}>
          still to come
        </p>
      )}
    </div>
  );
};

export default React.memo(WeeklyChart);
