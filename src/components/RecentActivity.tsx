import React from 'react';
import { GROUP_TINTS, UNGROUPED_LABEL, getCategoryIcon, resolveGroup } from '../constants/categories';
import { useAppTheme } from '../hooks/useAppTheme';
import { formatCurrency } from '../utils/formatCurrency';
import { formatDate } from '../utils/formatDate';
import { staggerDelay } from '../constants/motion';
import { useMotion } from '../hooks/useMotion';
import type { Expense } from '../utils/storage';

interface RecentActivityProps {
  expenses: Expense[];
  totalCount: number;
  currency: string;
  groups: Record<string, string>;
  onSeeAll: () => void;
  onSelect: (expense: Expense) => void;
  limit?: number;
}

const RecentActivity: React.FC<RecentActivityProps> = ({
  expenses,
  totalCount,
  currency,
  groups,
  onSeeAll,
  onSelect,
  limit = 3,
}) => {
  const { colors, glass } = useAppTheme();
  const { reducedMotion } = useMotion();

  if (expenses.length === 0) return null;

  const rows = expenses.slice(0, limit);

  return (
    <section
      className="rounded-[20px] border px-4 pb-2 mb-4 animate-fade-up"
      style={{
        backgroundColor: glass.card,
        borderColor: glass.border,
        boxShadow: glass.shadow,
      }}
    >
      <div className="flex items-center justify-between gap-2 pt-3 pb-1">
        <h2 className="font-display text-[17px] leading-[22px] font-semibold m-0" style={{ color: colors.text }}>
          Recent
        </h2>
        <button
          type="button"
          onClick={onSeeAll}
          aria-label={`See all ${totalCount} expenses`}
          className="text-[13px] leading-[18px] font-medium shrink-0 min-h-[44px] flex items-center px-2 -mr-2 cursor-pointer pressable-scale"
          style={{ color: colors.primary }}
        >
          See all {totalCount}
        </button>
      </div>

      <div>
        {rows.map((expense, index) => {
          const Icon = getCategoryIcon(expense.category);
          const group = resolveGroup(expense.category, groups);
          const tone = GROUP_TINTS[group] ?? GROUP_TINTS[UNGROUPED_LABEL];
          return (
            <button
              key={expense.id}
              type="button"
              onClick={() => onSelect(expense)}
              aria-label={`${expense.description}, ${formatCurrency(expense.amount, currency)}, ${expense.category}`}
              className="w-full flex items-center gap-3 min-h-[64px] text-left cursor-pointer pressable-scale animate-fade-up"
              style={{
                animationDelay: staggerDelay(index, reducedMotion),
                ...(index > 0 ? { borderTop: `1px solid ${colors.surfaceLight}` } : {}),
              }}
            >
              <div
                className="w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0"
                style={{ backgroundColor: tone.bg }}
              >
                <Icon size={20} color={tone.fg} stroke={2} />
              </div>
              <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                <span className="text-[15px] leading-[22px] font-medium truncate" style={{ color: colors.text }}>
                  {expense.description}
                </span>
                <span className="text-[12px] leading-[16px] truncate" style={{ color: colors.textDim }}>
                  {expense.category} · {formatDate(expense.date)}
                  {expense.contact ? ` · With ${expense.contact.name}` : ''}
                </span>
              </div>
              <span className="text-[15px] leading-[22px] font-semibold tabular-nums shrink-0" style={{ color: colors.text }}>
                {formatCurrency(expense.amount, currency)}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};

export default React.memo(RecentActivity);
