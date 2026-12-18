import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { IconX, IconTrash } from '@tabler/icons-react';
import { SCRIM_COLOR } from '../constants/theme';
import {
  CATEGORY_GROUPS,
  GROUP_TINTS,
  UNGROUPED_LABEL,
  getCategoryIcon,
  resolveGroup,
} from '../constants/categories';
import { useAppTheme } from '../hooks/useAppTheme';
import { useSheetDrag, triggerHaptic } from '../hooks/useMotion';
import { formatCurrencyCompact } from '../utils/formatCurrency';
import ModalPortal from './ModalPortal';

export interface CategoryDraft {
  originalName: string | null;
  name: string;
  limit: number | null;
  group: string;
}

interface CategoryEditSheetProps {
  visible: boolean;
  category: string | null;
  currency: string;
  limits: Record<string, number>;
  groups: Record<string, string>;
  assigned: number;
  budget: number;
  takenNames: string[];
  affectedCount?: number;
  onClose: () => void;
  onSave: (draft: CategoryDraft) => void;
  onDelete?: (name: string, reassignTo: string) => void;
}

const cleanAmount = (raw: string) => raw.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');

const CategoryEditSheet: React.FC<CategoryEditSheetProps> = ({
  visible,
  category,
  currency,
  limits,
  groups,
  assigned,
  budget,
  takenNames,
  affectedCount = 0,
  onClose,
  onSave,
  onDelete,
}) => {
  const { colors, glass, isDark } = useAppTheme();
  const { dragHandlers, sheetDragStyle } = useSheetDrag(onClose);
  const isEditing = category !== null;

  const [name, setName] = useState('');
  const [limit, setLimit] = useState('');
  const [group, setGroup] = useState<string>(CATEGORY_GROUPS[0]);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const defaultTarget = useMemo(
    () => takenNames.find((c) => c.toLowerCase() === 'other') ?? takenNames[0] ?? 'Other',
    [takenNames],
  );
  const [reassignTo, setReassignTo] = useState(defaultTarget);

  useEffect(() => {
    setReassignTo(defaultTarget);
  }, [defaultTarget, visible]);

  useEffect(() => {
    if (!visible) return;
    if (category) {
      setName(category);
      const existing = limits[category];
      setLimit(existing > 0 ? String(existing) : '');
      const resolved = resolveGroup(category, groups);
      setGroup(resolved === UNGROUPED_LABEL ? CATEGORY_GROUPS[0] : resolved);
    } else {
      setName('');
      setLimit('');
      setGroup(CATEGORY_GROUPS[0]);
    }
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, category]);

  const Icon = useMemo(() => getCategoryIcon(name || category || ''), [name, category]);
  const tint = GROUP_TINTS[group] ?? GROUP_TINTS[UNGROUPED_LABEL];

  const suggestions = useMemo(() => {
    const current = parseFloat(limit);
    const base =
      !Number.isNaN(current) && current > 0
        ? current
        : Math.round(budget / 8 / 500) * 500 || 1000;
    const unique = Array.from(
      new Set([
        Math.max(500, Math.round((base * 0.8) / 500) * 500),
        Math.round(base / 500) * 500,
        Math.round((base * 1.25) / 500) * 500,
      ]),
    );
    return unique.sort((a, b) => a - b);
  }, [limit, budget]);

  const handleSave = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = name.trim();
      if (!trimmed) {
        setError('Give the category a name.');
        return;
      }
      if (takenNames.some((n) => n.toLowerCase() === trimmed.toLowerCase())) {
        setError('A category with that name already exists.');
        return;
      }
      const parsed = parseFloat(limit);
      onSave({
        originalName: category,
        name: trimmed,
        limit: !Number.isNaN(parsed) && parsed > 0 ? parsed : null,
        group,
      });
    },
    [name, limit, group, category, takenNames, onSave],
  );

  if (!visible) return null;

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-6 animate-scrim-in"
        style={{ backgroundColor: SCRIM_COLOR }}
        onClick={onClose}
      >
        <div
          className="w-full max-w-[520px] max-h-[92vh] flex flex-col rounded-t-[32px] sm:rounded-[28px] border overflow-hidden animate-sheet-up"
          style={{
            backgroundColor: colors.surface,
            borderColor: glass.border,
            boxShadow: glass.shadowLg,
            ...sheetDragStyle,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div
            {...dragHandlers}
            className="flex flex-col pt-3 pb-4 px-6 border-b shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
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

            <div className="flex items-center gap-3">
              <div
                className="w-11 h-11 rounded-[16px] flex items-center justify-center shrink-0"
                style={{ backgroundColor: tint.bg }}
              >
                <Icon size={22} color={tint.fg} stroke={2} />
              </div>
              <h2 className="font-display text-[20px] font-semibold flex-1 truncate m-0" style={{ color: colors.text }}>
                {isEditing ? 'Edit category' : 'New category'}
              </h2>
              <button
                type="button"
                onClick={onClose}
                onPointerDown={(e) => e.stopPropagation()}
                aria-label="Close"
                className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center cursor-pointer pressable-scale"
              >
                <IconX size={22} color={colors.textDim} />
              </button>
            </div>
          </div>

          <form onSubmit={handleSave} className="flex-1 overflow-y-auto px-6 pt-3 pb-8">
            <label className="block text-[12px] font-medium mb-2 mt-2" style={{ color: colors.textMuted }}>
              Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              placeholder="e.g. Groceries"
              className="w-full border rounded-[16px] px-4 min-h-[54px] text-[15px] outline-none"
              style={{ borderColor: colors.surfaceLight, color: colors.text, backgroundColor: 'transparent' }}
            />

            <label className="block text-[12px] font-medium mb-2 mt-4" style={{ color: colors.textMuted }}>
              Monthly limit
            </label>
            <div
              className="flex items-center border rounded-[16px] px-4 min-h-[54px] gap-2"
              style={{ borderColor: colors.surfaceLight }}
            >
              <span className="text-[15px] font-bold" style={{ color: colors.textDim }}>
                {currency}
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={limit}
                onChange={(e) => setLimit(cleanAmount(e.target.value))}
                placeholder="No limit"
                className="flex-1 bg-transparent text-[15px] font-bold tabular-nums outline-none"
                style={{ color: colors.text }}
              />
            </div>

            <div className="flex flex-wrap gap-2 mt-3">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setLimit('');
                }}
                className="border-[1.5px] rounded-[12px] px-4 min-h-[44px] text-[13px] font-medium cursor-pointer pressable-scale transition-colors"
                style={{
                  borderColor: limit === '' ? colors.primary : colors.surfaceLight,
                  backgroundColor: limit === '' ? `${colors.primary}1A` : 'transparent',
                  color: limit === '' ? colors.primary : colors.textMuted,
                }}
              >
                No limit
              </button>
              {suggestions.map((amount) => {
                const active = parseFloat(limit) === amount;
                return (
                  <button
                    key={amount}
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setLimit(String(amount));
                    }}
                    className="border-[1.5px] rounded-[12px] px-4 min-h-[44px] text-[13px] font-medium tabular-nums cursor-pointer pressable-scale transition-colors"
                    style={{
                      borderColor: active ? colors.primary : colors.surfaceLight,
                      backgroundColor: active ? `${colors.primary}1A` : 'transparent',
                      color: active ? colors.primary : colors.textMuted,
                    }}
                  >
                    {formatCurrencyCompact(amount, currency)}
                  </button>
                );
              })}
            </div>

            <p className="text-[12px] mt-3 m-0" style={{ color: colors.textDim }}>
              {formatCurrencyCompact(assigned, currency)} of your{' '}
              {formatCurrencyCompact(budget, currency)} budget is assigned.
            </p>

            <label className="block text-[12px] font-medium mb-2 mt-4" style={{ color: colors.textMuted }}>
              Group
            </label>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_GROUPS.map((g) => {
                const active = group === g;
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setGroup(g);
                    }}
                    className="border-[1.5px] rounded-[12px] px-4 min-h-[44px] text-[13px] font-medium cursor-pointer pressable-scale transition-colors"
                    style={{
                      borderColor: active ? colors.primary : colors.surfaceLight,
                      backgroundColor: active ? `${colors.primary}1A` : 'transparent',
                      color: active ? colors.primary : colors.textMuted,
                    }}
                  >
                    {g}
                  </button>
                );
              })}
            </div>

            {error && (
              <p className="text-[12px] mt-3 m-0" style={{ color: colors.dangerText }}>
                {error}
              </p>
            )}

            {isEditing && onDelete && category && takenNames.length > 0 && (
              <>
                <div className="h-[1px] mt-5" style={{ backgroundColor: colors.surfaceLight }} />
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="flex items-center gap-3 min-h-[48px] mt-4 cursor-pointer"
                >
                  <IconTrash size={20} color={colors.danger} stroke={2} />
                  <span className="text-[15px] font-semibold" style={{ color: colors.dangerText }}>
                    Delete category
                  </span>
                </button>
                <p className="text-[12px] mt-1 m-0" style={{ color: colors.textDim }}>
                  {affectedCount > 0
                    ? `${affectedCount} existing item${affectedCount === 1 ? '' : 's'} will be reassigned when you confirm.`
                    : "You'll be asked to confirm."}
                </p>
              </>
            )}

            <button
              type="submit"
              className="w-full min-h-[56px] rounded-[16px] text-[17px] font-semibold mt-6 cursor-pointer pressable-scale"
              style={{
                background: glass.primaryGradient,
                color: colors.onPrimary,
                boxShadow: glass.shadowMd,
              }}
            >
              Save
            </button>
          </form>
        </div>
      </div>

      {category && onDelete && confirmDeleteOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-6 animate-scrim-in"
          style={{ backgroundColor: SCRIM_COLOR }}
          onClick={() => setConfirmDeleteOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Delete ${category}`}
            className="w-full max-w-[400px] rounded-[24px] border p-6 animate-fade-up"
            style={{
              backgroundColor: colors.surface,
              borderColor: glass.border,
              boxShadow: glass.shadowLg,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-[20px] font-semibold text-center mb-2" style={{ color: colors.text }}>
              Delete category
            </h3>
            <p className="text-[15px] leading-[22px] text-center mb-4" style={{ color: colors.textMuted }}>
              {affectedCount > 0
                ? `Choose where to move ${affectedCount} item${affectedCount === 1 ? '' : 's'} currently in "${category}".`
                : `Delete "${category}"?`}
            </p>

            {affectedCount > 0 && takenNames.length > 0 && (
              <div className="mb-5">
                <label
                  htmlFor="reassign-category-select"
                  className="block text-[12px] font-medium mb-2"
                  style={{ color: colors.textDim }}
                >
                  Reassign existing items to
                </label>
                <select
                  id="reassign-category-select"
                  value={reassignTo}
                  onChange={(e) => setReassignTo(e.target.value)}
                  className="w-full min-h-[44px] rounded-[12px] border px-3 text-[15px] font-medium outline-none cursor-pointer"
                  style={{
                    backgroundColor: colors.surfaceLight,
                    borderColor: glass.border,
                    color: colors.text,
                  }}
                >
                  {takenNames.map((target) => (
                    <option key={target} value={target}>
                      {target}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="flex-1 min-h-[46px] px-4 rounded-[12px] text-[15px] font-semibold cursor-pointer pressable-scale"
                style={{ backgroundColor: colors.surfaceLight, color: colors.textMuted }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteOpen(false);
                  onDelete(category, reassignTo);
                }}
                className="flex-1 min-h-[46px] px-4 rounded-[12px] text-[15px] font-semibold cursor-pointer pressable-scale"
                style={{
                  backgroundColor: isDark ? colors.danger : colors.dangerText,
                  color: colors.onDanger,
                  boxShadow: glass.shadowMd,
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </ModalPortal>
  );
};

export default CategoryEditSheet;
