import React from 'react';
import { IconChevronRight } from '@tabler/icons-react';
import { getCategoryColor, getBudgetTone } from '../constants/theme';
import { GROUP_TINTS, UNGROUPED_LABEL, getCategoryIcon, resolveGroup } from '../constants/categories';
import { useAppTheme } from '../hooks/useAppTheme';
import { useApp } from '../context/AppContext';
import { formatCurrencyCompact } from '../utils/formatCurrency';
import { staggerDelay } from '../constants/motion';
import { useMotion } from '../hooks/useMotion';
import type { CategorySlice } from '../hooks/useMonthlyStats';

interface CategoryBreakdownProps {
  byCategory: CategorySlice[];
  currency: string;
  onSeeAll: () => void;
  limit?: number;
}

const CategoryBreakdown: React.FC<CategoryBreakdownProps> = ({
  byCategory,
  currency,
  onSeeAll,
  limit = 6,
}) => {
  const { colors, glass } = useAppTheme();
  const { reducedMotion } = useMotion();
  const { settings } = useApp();

  if (byCategory.length === 0) return null;

  const rows = byCategory.slice(0, limit);
  const groups = settings.categoryGroups || {};
  const largest = byCategory[0]?.amount ?? 0;

  return (
    <section
      className="rounded-[20px] border p-4 mb-4 animate-fade-up"
      style={{
        backgroundColor: glass.card,
        borderColor: glass.border,
        boxShadow: glass.shadow,
      }}
    >
      <div className="flex items-baseline justify-between gap-2 mb-4">
        <h2 className="font-display text-[17px] leading-[22px] font-semibold m-0" style={{ color: colors.text }}>
          By category
        </h2>
        <span className="text-[12px] leading-[16px]" style={{ color: colors.textDim }}>
          Share of spend
        </span>
      </div>

      <div className="flex flex-col gap-4">
        {rows.map(({ category, amount }, idx) => {
          const Icon = getCategoryIcon(category);
          const group = resolveGroup(category, groups);
          const tone = GROUP_TINTS[group] ?? GROUP_TINTS[UNGROUPED_LABEL];

          const limitAmount = settings.categoryBudgets?.[category];
          const hasLimit = Boolean(limitAmount && limitAmount > 0);

          const width = hasLimit
            ? Math.min((amount / (limitAmount as number)) * 100, 100)
            : largest > 0
            ? (amount / largest) * 100
            : 0;
          const barColor = hasLimit
            ? getBudgetTone(amount, limitAmount as number, colors)
            : getCategoryColor(category);

          return (
            <div
              key={category}
              className="flex flex-col gap-2 animate-fade-up"
              style={{ animationDelay: staggerDelay(idx, reducedMotion) }}
            >
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0"
                  style={{ backgroundColor: tone.bg }}
                >
                  <Icon size={20} color={tone.fg} stroke={2} />
                </div>
                <span className="flex-1 text-[15px] leading-[22px] font-medium truncate" style={{ color: colors.text }}>
                  {category}
                </span>
                <span className="text-[15px] leading-[22px] font-semibold tabular-nums shrink-0" style={{ color: colors.text }}>
                  {formatCurrencyCompact(amount, currency)}
                </span>
              </div>
              <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: colors.surfaceLight }}>
                <div
                  className="h-full rounded-full anim-bar"
                  style={{ width: `${width}%`, backgroundColor: barColor }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {byCategory.length > limit && (
        <button
          type="button"
          onClick={onSeeAll}
          aria-label={`See all ${byCategory.length} categories`}
          className="w-full flex items-center justify-center gap-1 min-h-[52px] rounded-[16px] mt-4 cursor-pointer pressable-scale"
          style={{ backgroundColor: colors.surfaceLight, color: colors.primary }}
        >
          <span className="text-[15px] font-semibold">All {byCategory.length} categories</span>
          <IconChevronRight size={18} color={colors.primary} stroke={2.4} />
        </button>
      )}
    </section>
  );
};

export default React.memo(CategoryBreakdown);
