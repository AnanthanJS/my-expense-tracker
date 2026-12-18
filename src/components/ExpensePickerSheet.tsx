import React, { useMemo, useState } from 'react';
import { IconSearch, IconX, IconPencilPlus } from '@tabler/icons-react';
import { SCRIM_COLOR, getCategoryColor } from '../constants/theme';
import { GROUP_TINTS, UNGROUPED_LABEL, getCategoryIcon, resolveGroup } from '../constants/categories';
import { formatCurrency } from '../utils/formatCurrency';
import { billKey } from '../utils/recurrence';
import { formatDate, parseExpenseDate } from '../utils/formatDate';
import type { Expense, RecurringExpense } from '../utils/storage';
import { useAppTheme } from '../hooks/useAppTheme';
import { useSheetDrag } from '../hooks/useMotion';
import ModalPortal from './ModalPortal';

interface ExpensePickerSheetProps {
  visible: boolean;
  expenses: Expense[];
  recurringExpenses: RecurringExpense[];
  currency: string;
  groups: Record<string, string>;
  onSelect: (expense: Expense) => void;
  onSkip: () => void;
  onClose: () => void;
}

const ExpensePickerSheet: React.FC<ExpensePickerSheetProps> = ({
  visible,
  expenses,
  recurringExpenses,
  currency,
  groups,
  onSelect,
  onSkip,
  onClose,
}) => {
  const { colors, glass } = useAppTheme();
  const { dragHandlers, sheetDragStyle } = useSheetDrag(onClose);
  const [query, setQuery] = useState('');

  const existingBills = useMemo(
    () => new Set(recurringExpenses.map((r) => billKey(r.description, r.category, r.amount))),
    [recurringExpenses],
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = q
      ? expenses.filter(
          (e) =>
            e.description.toLowerCase().includes(q) || e.category.toLowerCase().includes(q),
        )
      : expenses;
    return [...matched].sort(
      (a, b) => parseExpenseDate(b.date).getTime() - parseExpenseDate(a.date).getTime(),
    );
  }, [expenses, query]);

  if (!visible) return null;

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-6 animate-scrim-in"
      style={{ backgroundColor: SCRIM_COLOR }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-[540px] max-h-[85vh] flex flex-col rounded-t-[24px] sm:rounded-[24px] overflow-hidden pb-5 animate-sheet-up"
        style={{
          backgroundColor: colors.surface,
          boxShadow: glass.shadowLg,
          ...sheetDragStyle,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          {...dragHandlers}
          className="flex flex-col pt-3 pb-3 px-5 border-b shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
          style={{
            backgroundColor: glass.floating,
            borderColor: glass.border,
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
          }}
        >
          <div
            className="w-11 h-[5px] rounded-full self-center mb-3"
            style={{ backgroundColor: colors.surfaceLight }}
          />
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[20px] font-semibold m-0" style={{ color: colors.text }}>
              Use an existing expense
            </h2>
            <button
              type="button"
              onClick={onClose}
              onPointerDown={(e) => e.stopPropagation()}
              aria-label="Close expense picker"
              className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center cursor-pointer pressable-scale"
            >
              <IconX size={24} color={colors.textDim} />
            </button>
          </div>
        </div>

        <div className="px-5 pt-3">
          <div
            className="flex items-center gap-2 rounded-[12px] px-4 min-h-[48px] mb-2"
            style={{ backgroundColor: colors.surfaceLight }}
          >
            <IconSearch size={18} color={colors.textDim} stroke={2} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search description or category"
              className="flex-1 bg-transparent text-[15px] outline-none"
              style={{ color: colors.text }}
            />
            {query.length > 0 && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center cursor-pointer pressable-scale"
              >
                <IconX size={18} color={colors.textDim} />
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-2">
          {rows.length === 0 ? (
            <p className="text-[15px] text-center py-8 m-0" style={{ color: colors.textDim }}>
              Nothing matches that search.
            </p>
          ) : (
            rows.map((item) => {
              const Icon = getCategoryIcon(item.category);
              const tone =
                GROUP_TINTS[resolveGroup(item.category, groups)] ?? GROUP_TINTS[UNGROUPED_LABEL];
              const alreadyRecurring = existingBills.has(
                billKey(item.description, item.category, item.amount),
              );
              const money = formatCurrency(item.amount, currency);
              const when = formatDate(item.date);

              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={alreadyRecurring}
                  onClick={() => onSelect(item)}
                  className={`w-full flex items-center gap-3 py-3 border-b text-left ${
                    alreadyRecurring ? 'cursor-not-allowed' : 'cursor-pointer pressable-scale'
                  }`}
                  style={{ borderColor: colors.surfaceLight }}
                >
                  <div
                    className="w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0"
                    style={{ backgroundColor: tone.bg, opacity: alreadyRecurring ? 0.45 : 1 }}
                  >
                    <Icon size={20} color={tone.fg} stroke={2} />
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col gap-1">
                    <span
                      className="text-[15px] font-medium truncate"
                      style={{ color: alreadyRecurring ? colors.textDim : colors.text }}
                    >
                      {item.description}
                    </span>
                    <div className="flex items-center gap-2">
                      <span
                        className="px-2 py-0.5 rounded-full text-[12px] truncate"
                        style={{
                          backgroundColor: `${getCategoryColor(item.category)}22`,
                          color: colors.textMuted,
                        }}
                      >
                        {item.category}
                      </span>
                      <span className="text-[12px] shrink-0" style={{ color: colors.textDim }}>
                        {when}
                      </span>
                    </div>
                  </div>

                  {alreadyRecurring ? (
                    <span className="text-[12px] italic shrink-0" style={{ color: colors.textDim }}>
                      Already recurring
                    </span>
                  ) : (
                    <span className="text-[15px] font-semibold tabular-nums shrink-0" style={{ color: colors.text }}>
                      {money}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        <div className="px-5 pt-2 shrink-0">
          <button
            type="button"
            onClick={onSkip}
            className="w-full flex items-center justify-center gap-2 min-h-[52px] rounded-[16px] border text-[15px] font-semibold cursor-pointer pressable-scale"
            style={{ borderColor: colors.surfaceLight, color: colors.primary }}
          >
            <IconPencilPlus size={18} color={colors.primary} stroke={2.2} />
            <span>Skip — enter manually</span>
          </button>
        </div>
      </div>
      </div>
    </ModalPortal>
  );
};

export default React.memo(ExpensePickerSheet);
