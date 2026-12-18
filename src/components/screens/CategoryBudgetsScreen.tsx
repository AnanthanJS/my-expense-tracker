import React, { useMemo } from 'react';
import { IconChevronLeft, IconChevronRight, IconPlus } from '@tabler/icons-react';
import { getBudgetTone, getBudgetTextTone } from '../../constants/theme';
import {
  GROUP_ORDER,
  GROUP_TINTS,
  UNGROUPED_LABEL,
  getCategoryIcon,
  resolveGroup,
} from '../../constants/categories';
import { useAppTheme } from '../../hooks/useAppTheme';
import { formatCurrencyCompact } from '../../utils/formatCurrency';

interface CategoryBudgetsScreenProps {
  categories: string[];
  limits: Record<string, number>;
  groups: Record<string, string>;
  currency: string;
  budget: number;
  onBack: () => void;
  onSelect: (category: string) => void;
  onAdd: () => void;
}

const CategoryBudgetsScreen: React.FC<CategoryBudgetsScreenProps> = ({
  categories,
  limits,
  groups,
  currency,
  budget,
  onBack,
  onSelect,
  onAdd,
}) => {
  const { colors, glass } = useAppTheme();

  const assigned = useMemo(
    () => categories.reduce((sum, c) => sum + (limits[c] > 0 ? limits[c] : 0), 0),
    [categories, limits],
  );
  const unlimited = useMemo(
    () => categories.filter((c) => !(limits[c] > 0)).length,
    [categories, limits],
  );
  const remaining = Math.max(budget - assigned, 0);
  const overAssigned = assigned > budget;
  const tone = getBudgetTone(assigned, budget, colors);
  const textTone = getBudgetTextTone(assigned, budget, colors);
  const fill = budget > 0 ? Math.min((assigned / budget) * 100, 100) : 0;

  const sections = useMemo(() => {
    const buckets = new Map<string, string[]>();
    categories.forEach((c) => {
      const g = resolveGroup(c, groups);
      const list = buckets.get(g);
      if (list) list.push(c);
      else buckets.set(g, [c]);
    });
    return GROUP_ORDER.filter((g) => buckets.has(g)).map((g) => ({
      group: g,
      items: buckets.get(g) as string[],
    }));
  }, [categories, groups]);

  return (
    <div className="w-full max-w-[640px] mx-auto px-5 pt-3 pb-32 animate-fade-up">
      <div className="flex items-center gap-2 pb-4">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to settings"
          className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center cursor-pointer pressable-scale"
        >
          <IconChevronLeft size={26} color={colors.text} stroke={2.2} />
        </button>
        <h1 className="font-display text-[20px] leading-[26px] font-bold truncate m-0" style={{ color: colors.text }}>
          Categories &amp; budgets
        </h1>
      </div>

      {/* Assignment summary */}
      <div
        className="rounded-[20px] border p-4 mb-6"
        style={{
          backgroundColor: glass.card,
          borderColor: glass.border,
          boxShadow: glass.shadow,
        }}
      >
        <div className="flex items-baseline justify-between gap-2 mb-3">
          <span className="text-[15px] font-bold tabular-nums" style={{ color: textTone }}>
            {formatCurrencyCompact(assigned, currency)} assigned
          </span>
          <span className="text-[12px] tabular-nums" style={{ color: colors.textDim }}>
            of {formatCurrencyCompact(budget, currency)} budget
          </span>
        </div>
        <div className="h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: colors.surfaceLight }}>
          <div className="h-full rounded-full anim-bar" style={{ width: `${fill}%`, backgroundColor: tone }} />
        </div>
        <p className="text-[12px] mt-3 m-0" style={{ color: colors.textDim }}>
          {overAssigned
            ? `${formatCurrencyCompact(assigned - budget, currency)} over your budget`
            : `${formatCurrencyCompact(remaining, currency)} left to assign`}
          {unlimited > 0 && ` · ${unlimited} categor${unlimited === 1 ? 'y has' : 'ies have'} no limit`}
        </p>
      </div>

      {/* Grouped category cards */}
      {sections.map(({ group, items }) => {
        const tint = GROUP_TINTS[group] ?? GROUP_TINTS[UNGROUPED_LABEL];
        return (
          <div key={group} className="mb-6">
            <h2 className="text-[12px] font-medium mb-2 ml-1 m-0" style={{ color: colors.textDim }}>
              {group}
            </h2>
            <div
              className="rounded-[20px] border overflow-hidden"
              style={{
                backgroundColor: glass.card,
                borderColor: glass.border,
                boxShadow: glass.shadow,
              }}
            >
              {items.map((name, index) => {
                const Icon = getCategoryIcon(name);
                const limit = limits[name];
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => onSelect(name)}
                    className="w-full flex items-center gap-3 px-4 min-h-[64px] text-left cursor-pointer pressable-scale"
                    style={
                      index > 0 ? { borderTop: `1px solid ${colors.surfaceLight}` } : undefined
                    }
                  >
                    <div
                      className="w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0"
                      style={{ backgroundColor: tint.bg }}
                    >
                      <Icon size={20} color={tint.fg} stroke={2} />
                    </div>
                    <span className="flex-1 text-[15px] truncate" style={{ color: colors.text }}>
                      {name}
                    </span>
                    <span
                      className={`tabular-nums ${limit > 0 ? 'text-[15px] font-semibold' : 'text-[13px]'}`}
                      style={{ color: limit > 0 ? colors.text : colors.textDim }}
                    >
                      {limit > 0 ? formatCurrencyCompact(limit, currency) : 'No limit'}
                    </span>
                    <IconChevronRight size={18} color={colors.textDim} stroke={2} />
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      <button
        type="button"
        onClick={onAdd}
        className="w-full flex items-center justify-center gap-2 min-h-[56px] rounded-[20px] border-[1.5px] border-dashed text-[15px] font-semibold cursor-pointer pressable-scale"
        style={{ borderColor: colors.primary, color: colors.primary }}
      >
        <IconPlus size={20} color={colors.primary} stroke={2.5} />
        <span>Add a category</span>
      </button>
    </div>
  );
};

export default CategoryBudgetsScreen;
