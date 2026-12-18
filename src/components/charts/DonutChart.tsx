import React from 'react';
import { useAppTheme } from '../../hooks/useAppTheme';
import { formatCurrencyCompact } from '../../utils/formatCurrency';

export interface DonutSlice {
  value: number;
  color: string;
  text: string;
  focused: boolean;
}

interface DonutChartProps {
  data: DonutSlice[];
  total: number;
  currency: string;
  categoryCount: number;
  onSelect: (category: string) => void;
}

const SIZE = 240;
const CENTER = SIZE / 2;
const OUTER_R = 104;
const INNER_R = 68;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function donutArcPath(
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  startAngle: number,
  endAngle: number,
): string {
  const sweep = endAngle - startAngle;
  if (sweep >= 359.99) {
    // Full circle as two semicircles
    return [
      donutArcPath(cx, cy, rOuter, rInner, 0, 180),
      donutArcPath(cx, cy, rOuter, rInner, 180, 359.99),
    ].join(' ');
  }
  const largeArc = sweep > 180 ? 1 : 0;
  const oStart = polarToCartesian(cx, cy, rOuter, startAngle);
  const oEnd = polarToCartesian(cx, cy, rOuter, endAngle);
  const iEnd = polarToCartesian(cx, cy, rInner, endAngle);
  const iStart = polarToCartesian(cx, cy, rInner, startAngle);

  return [
    `M ${oStart.x} ${oStart.y}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${oEnd.x} ${oEnd.y}`,
    `L ${iEnd.x} ${iEnd.y}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${iStart.x} ${iStart.y}`,
    'Z',
  ].join(' ');
}

const DonutChart: React.FC<DonutChartProps> = ({
  data,
  total,
  currency,
  categoryCount,
  onSelect,
}) => {
  const { colors } = useAppTheme();
  const active = data.find((d) => d.focused);
  const sum = data.reduce((s, d) => s + d.value, 0);

  let currentAngle = 0;
  const slices = data.map((item) => {
    const fraction = sum > 0 ? item.value / sum : 0;
    const sweep = fraction * 360;
    const startAngle = currentAngle;
    const endAngle = currentAngle + sweep;
    currentAngle = endAngle;
    const midAngle = startAngle + sweep / 2;
    return { ...item, startAngle, endAngle, midAngle };
  });

  return (
    <div className="relative flex items-center justify-center my-4">
      <svg
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="overflow-visible"
        role="img"
        aria-label="Category spending distribution"
      >
        {slices.map((slice) => {
          const offset = slice.focused ? 6 : 0;
          const rad = ((slice.midAngle - 90) * Math.PI) / 180;
          const dx = offset * Math.cos(rad);
          const dy = offset * Math.sin(rad);
          const rOuter = slice.focused ? OUTER_R + 4 : OUTER_R;
          const path = donutArcPath(
            CENTER + dx,
            CENTER + dy,
            rOuter,
            INNER_R,
            slice.startAngle,
            slice.endAngle,
          );
          return (
            <path
              key={slice.text}
              d={path}
              fill={slice.color}
              stroke={colors.surface}
              strokeWidth={data.length > 1 ? 2 : 0}
              className="cursor-pointer transition-all duration-200 hover:opacity-90"
              onClick={() => onSelect(slice.text)}
            >
              <title>
                {slice.text}: {formatCurrencyCompact(slice.value, currency)}
              </title>
            </path>
          );
        })}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-12 text-center">
        <span
          className="font-display text-[20px] leading-[26px] font-bold tracking-[-0.4px] tabular-nums truncate max-w-[124px]"
          style={{ color: colors.text }}
        >
          {formatCurrencyCompact(active ? active.value : total, currency)}
        </span>
        <span
          className="text-[12px] leading-[16px] mt-0.5 truncate max-w-[124px]"
          style={{ color: colors.textDim }}
        >
          {active ? active.text : `across ${categoryCount} categories`}
        </span>
      </div>
    </div>
  );
};

export default React.memo(DonutChart);
