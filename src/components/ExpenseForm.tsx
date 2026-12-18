import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  IconPlus,
  IconX,
  IconPhoto,
  IconCheck,
  IconUser,
  IconCalendar,
  IconChevronDown,
  IconTrash,
} from '@tabler/icons-react';
import { SCRIM_COLOR, getCategoryColor, tint } from '../constants/theme';
import { DURATION, EASING } from '../constants/motion';
import { useAppTheme } from '../hooks/useAppTheme';
import { useMotion, useSheetDrag, triggerHaptic } from '../hooks/useMotion';
import { useApp } from '../context/AppContext';
import type { Expense } from '../utils/storage';
import type { RecurrenceInput } from '../context/AppContext';
import { parseExpenseDate, toLocalISODate } from '../utils/formatDate';
import { maskDate, validateDate, isCompleteDate } from '../utils/dateInput';
import { nextDueAfter } from '../utils/recurrence';
import type { Frequency } from '../utils/recurrence';
import { parsePositiveMoney, resolveCategoryByRules } from '../utils/expenseRules';
import { addDaysISO, addMonthsISO, daysUntil } from '../utils/loans';
import type { ExpenseContact, ExpenseLoan, LoanDirection } from '../utils/loans';
import RecurrenceFields from './RecurrenceFields';
import ConfirmDialog from './ConfirmDialog';
import ContactPickerSheet from './ContactPickerSheet';
import ModalPortal from './ModalPortal';

export interface ExpenseDraft {
  description: string;
  amount: number;
  category: string;
  date: string;
  receiptUri?: string;
  recurrence?: RecurrenceInput | null;
  contact: ExpenseContact | undefined;
  loan: ExpenseLoan | undefined;
}

interface ExpenseFormProps {
  visible: boolean;
  onClose: () => void;
  onAdd: (expense: ExpenseDraft) => void;
  editing?: Expense | null;
  onSave?: (expense: Expense & { recurrence?: RecurrenceInput | null }) => void;
  onDelete?: (id: string) => void;
}

const DATE_SHORTCUTS: { label: string; resolve: () => string }[] = [
  { label: 'Today', resolve: () => toLocalISODate(new Date()) },
  {
    label: 'Yesterday',
    resolve: () => {
      const d = new Date();
      d.setDate(d.getDate() - 1);
      return toLocalISODate(d);
    },
  },
];

const DUE_DATE_SHORTCUTS: { label: string; resolve: (baseDate: string) => string }[] = [
  { label: '1 week', resolve: (d) => addDaysISO(d, 7) },
  { label: '2 weeks', resolve: (d) => addDaysISO(d, 14) },
  { label: '1 month', resolve: (d) => addMonthsISO(d, 1) },
];

type LoanMode = 'none' | LoanDirection;

const CATEGORY_CHIP_LIMIT = 8;

function openNativeDatePicker(input: HTMLInputElement | null) {
  if (!input) return;
  const pickerInput = input as HTMLInputElement & { showPicker?: () => void };
  if (typeof pickerInput.showPicker === 'function') {
    try {
      pickerInput.showPicker();
      return;
    } catch {
      // Fallback for browsers that disallow showPicker outside certain contexts
    }
  }
  input.click();
  input.focus();
}

const ExpenseForm: React.FC<ExpenseFormProps> = ({
  visible,
  onClose,
  onAdd,
  editing = null,
  onSave,
  onDelete,
}) => {
  const isEditing = Boolean(editing);
  const { colors, glass, isDark } = useAppTheme();
  const { reducedMotion } = useMotion();
  const { showFeedback, settings, updateSettings, recurringExpenses, expenses } = useApp();

  const [description, setDescription] = useState('');
  const [descError, setDescError] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [amountError, setAmountError] = useState<string | null>(null);
  const [category, setCategory] = useState(settings.categories[0] || 'Other');
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [date, setDate] = useState(() => toLocalISODate(new Date()));
  const [dateError, setDateError] = useState<string | null>(null);
  const [receiptUri, setReceiptUri] = useState<string | null>(null);
  const [confirmStopRepeat, setConfirmStopRepeat] = useState(false);
  const [showMoreOptions, setShowMoreOptions] = useState(false);

  // Contact & Loan fields
  const [contact, setContact] = useState<ExpenseContact | null>(null);
  const [contactPickerOpen, setContactPickerOpen] = useState(false);
  const [loanMode, setLoanMode] = useState<LoanMode>('none');
  const [loanDueDate, setLoanDueDate] = useState('');
  const [loanDueError, setLoanDueError] = useState<string | null>(null);

  const [repeat, setRepeat] = useState(false);
  const [repeatFrequency, setRepeatFrequency] = useState<Frequency>('monthly');
  const [repeatNextDue, setRepeatNextDue] = useState('');
  const [repeatError, setRepeatError] = useState<string | null>(null);
  const [repeatDueDirty, setRepeatDueDirty] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const datePickerRef = useRef<HTMLInputElement | null>(null);
  const loanDuePickerRef = useRef<HTMLInputElement | null>(null);

  const existingRule = useMemo(
    () =>
      editing?.recurringId
        ? recurringExpenses.find((r) => r.id === editing.recurringId) ?? null
        : null,
    [editing?.recurringId, recurringExpenses],
  );

  useEffect(() => {
    if (!visible) return;
    if (editing) {
      setDescription(editing.description);
      setAmount(String(editing.amount));
      setCategory(editing.category);
      setDate(editing.date.split('T')[0]);
      setReceiptUri(editing.receiptUri ?? null);
      setContact(editing.contact ?? null);
      setLoanMode(editing.loan?.direction ?? 'none');
      setLoanDueDate(editing.loan?.dueDate ?? '');
      const rule = editing.recurringId
        ? recurringExpenses.find((r) => r.id === editing.recurringId)
        : undefined;
      const isRepeat = Boolean(rule) && !editing.loan;
      setRepeat(isRepeat);
      setRepeatFrequency(rule?.frequency ?? 'monthly');
      setRepeatNextDue(rule?.nextDueDate ?? '');
      setRepeatDueDirty(Boolean(rule));
      setShowMoreOptions(
        Boolean(editing.contact || editing.loan || editing.receiptUri || isRepeat),
      );
    } else {
      setDescription('');
      setAmount('');
      setCategory(settings.categories[0] || 'Other');
      setDate(toLocalISODate(new Date()));
      setReceiptUri(null);
      setContact(null);
      setLoanMode('none');
      setLoanDueDate('');
      setRepeat(false);
      setRepeatFrequency('monthly');
      setRepeatNextDue('');
      setRepeatDueDirty(false);
      setShowMoreOptions(false);
    }
    setShowAllCategories(false);
    setDescError(null);
    setAmountError(null);
    setDateError(null);
    setLoanDueError(null);
    setRepeatError(null);
  }, [visible, editing, settings.categories, recurringExpenses]);

  useEffect(() => {
    if (isEditing) return;
    if (!settings.categories.includes(category)) {
      setCategory(settings.categories[0] || 'Other');
    }
  }, [isEditing, settings.categories, category]);

  const categoryOptions = useMemo(
    () =>
      category && !settings.categories.includes(category)
        ? [...settings.categories, category]
        : settings.categories,
    [settings.categories, category],
  );

  const visibleCategoryOptions = useMemo(() => {
    if (showAllCategories || categoryOptions.length <= CATEGORY_CHIP_LIMIT) {
      return categoryOptions;
    }
    const base = categoryOptions.slice(0, CATEGORY_CHIP_LIMIT);
    if (base.includes(category)) return base;
    return [...categoryOptions.slice(0, CATEGORY_CHIP_LIMIT - 1), category];
  }, [showAllCategories, categoryOptions, category]);

  const hiddenCategoryCount = Math.max(0, categoryOptions.length - CATEGORY_CHIP_LIMIT);

  useEffect(() => {
    if (isEditing) return;
    const matched = resolveCategoryByRules(
      description,
      settings.categorizationRules,
      settings.categories,
      '',
    );
    if (matched) {
      setCategory(matched);
    }
  }, [isEditing, description, settings.categorizationRules, settings.categories]);

  const handleDateChange = useCallback((raw: string) => {
    const masked = maskDate(raw);
    setDate(masked);
    if (masked.length === 10) {
      setDateError(validateDate(masked));
    } else {
      setDateError(null);
    }
  }, []);

  const handleLoanDueChange = useCallback(
    (raw: string) => {
      const masked = maskDate(raw);
      setLoanDueDate(masked);
      if (masked.length === 10) {
        const err = validateDate(masked);
        if (err) {
          setLoanDueError(err);
        } else if (isCompleteDate(date) && daysUntil(masked, date) < 0) {
          setLoanDueError('Due date cannot be earlier than the entry date.');
        } else {
          setLoanDueError(null);
        }
      } else {
        setLoanDueError(null);
      }
    },
    [date],
  );

  const handleRemoveContact = useCallback(() => {
    triggerHaptic('light');
    setContact(null);
    setLoanMode('none');
    setLoanDueDate('');
    setLoanDueError(null);
  }, []);

  const handleSelectLoanMode = useCallback((mode: LoanMode) => {
    triggerHaptic('light');
    setLoanMode(mode);
    if (mode !== 'none') {
      setRepeat(false);
      setRepeatError(null);
      setRepeatDueDirty(false);
    } else {
      setLoanDueDate('');
      setLoanDueError(null);
    }
  }, []);

  const handleToggleRepeat = useCallback(
    (next: boolean) => {
      triggerHaptic('light');
      setRepeatError(null);
      if (!next) {
        if (existingRule) {
          setConfirmStopRepeat(true);
          return;
        }
        setRepeat(false);
        setRepeatDueDirty(false);
        return;
      }
      setRepeat(true);
      setLoanMode('none');
      setLoanDueDate('');
      setLoanDueError(null);
      if (!repeatDueDirty) setRepeatNextDue(nextDueAfter(date, repeatFrequency));
    },
    [existingRule, repeatDueDirty, date, repeatFrequency],
  );

  const handleRepeatFrequencyChange = useCallback(
    (frequency: Frequency) => {
      setRepeatFrequency(frequency);
      setRepeatError(null);
      if (!repeatDueDirty) setRepeatNextDue(nextDueAfter(date, frequency));
    },
    [repeatDueDirty, date],
  );

  const handleRepeatDueChange = useCallback((value: string) => {
    setRepeatDueDirty(true);
    setRepeatNextDue(value);
    setRepeatError(null);
  }, []);

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setReceiptUri(reader.result);
      }
    };
    reader.onerror = () => {
      showFeedback('Failed to read receipt image.', 'error');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const resetForm = useCallback(() => {
    setDescription('');
    setDescError(null);
    setAmount('');
    setAmountError(null);
    setDate(toLocalISODate(new Date()));
    setDateError(null);
    setReceiptUri(null);
    setContact(null);
    setLoanMode('none');
    setLoanDueDate('');
    setLoanDueError(null);
    setRepeat(false);
    setRepeatNextDue('');
    setRepeatError(null);
    setRepeatDueDirty(false);
    setShowMoreOptions(false);
    setShowAllCategories(false);
  }, []);

  const handleClose = useCallback(() => {
    resetForm();
    onClose();
  }, [onClose, resetForm]);

  const handleDeleteEntry = useCallback(() => {
    if (!editing || !onDelete) return;
    triggerHaptic('warning');
    onDelete(editing.id);
    resetForm();
    onClose();
  }, [editing, onDelete, resetForm, onClose]);

  const { dragHandlers, sheetDragStyle } = useSheetDrag(handleClose);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      let hasFieldError = false;
      if (!description.trim()) {
        setDescError('Enter a short description for this entry.');
        hasFieldError = true;
      }
      const parsedAmount = parsePositiveMoney(amount);
      if (parsedAmount === null) {
        setAmountError('Enter a valid positive amount (e.g. 250 or 250.50).');
        hasFieldError = true;
      }
      if (!isCompleteDate(date)) {
        setDateError('Enter a full date in YYYY-MM-DD format.');
        hasFieldError = true;
      } else {
        const dErr = validateDate(date);
        if (dErr) {
          setDateError(dErr);
          hasFieldError = true;
        }
      }
      if (hasFieldError || parsedAmount === null) {
        return;
      }

      const isLoanSelected = Boolean(contact && loanMode !== 'none');
      if (isLoanSelected && loanDueDate.trim()) {
        if (!isCompleteDate(loanDueDate)) {
          setLoanDueError('Enter the due date as YYYY-MM-DD.');
          return;
        }
        const dueErr = validateDate(loanDueDate);
        if (dueErr) {
          setLoanDueError(dueErr);
          return;
        }
        if (daysUntil(loanDueDate, date) < 0) {
          setLoanDueError('Due date cannot be earlier than the entry date.');
          return;
        }
      }

      if (repeat && !isLoanSelected) {
        if (!isCompleteDate(repeatNextDue)) {
          setRepeatError('Enter the next due date as YYYY-MM-DD.');
          return;
        }
        if (repeatNextDue === date) {
          setRepeatError(
            'The next due date must be after this expense. This one is already recorded.',
          );
          return;
        }
        const due = parseExpenseDate(repeatNextDue);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        if (due <= today) {
          setRepeatError('The next due date must be in the future.');
          return;
        }
        if (due <= parseExpenseDate(date)) {
          setRepeatError('The next due date must be after this expense.');
          return;
        }
      }

      const loanPayload: ExpenseLoan | undefined =
        contact && loanMode !== 'none'
          ? {
              direction: loanMode,
              ...(loanDueDate.trim() ? { dueDate: loanDueDate.trim() } : {}),
              ...(editing?.loan?.settledOn ? { settledOn: editing.loan.settledOn } : {}),
            }
          : undefined;

      // Always include contact and loan keys (value or undefined) so spreading clears removed values
      const draft: ExpenseDraft = {
        description: description.trim(),
        amount: parsedAmount,
        category,
        date,
        receiptUri: receiptUri ?? undefined,
        recurrence:
          repeat && !loanPayload
            ? { frequency: repeatFrequency, nextDueDate: repeatNextDue }
            : null,
        contact: contact ?? undefined,
        loan: loanPayload,
      };

      if (editing && onSave) {
        onSave({ ...editing, ...draft });
      } else {
        onAdd(draft);
      }

      const descLower = description.trim().toLowerCase();
      const rules = settings.categorizationRules || {};
      if (!loanPayload && rules[descLower] !== category) {
        void updateSettings(
          {
            ...settings,
            categorizationRules: {
              ...rules,
              [descLower]: category,
            },
          },
          { silent: true },
        );
      }

      resetForm();
      onClose();
    },
    [
      description,
      amount,
      category,
      date,
      receiptUri,
      contact,
      loanMode,
      loanDueDate,
      repeat,
      repeatFrequency,
      repeatNextDue,
      editing,
      onSave,
      onAdd,
      resetForm,
      onClose,
      settings,
      updateSettings,
    ],
  );

  const isLoanSelected = Boolean(contact && loanMode !== 'none');

  const moreOptionsSummary = useMemo(() => {
    const parts: string[] = [];
    if (contact) {
      if (loanMode !== 'none') {
        const duePart = loanDueDate.trim() ? ` · due ${loanDueDate.trim()}` : '';
        parts.push(`${contact.name} · ${loanMode}${duePart}`);
      } else {
        parts.push(contact.name);
      }
    }
    if (receiptUri) parts.push('Receipt attached');
    if (repeat && !isLoanSelected) parts.push(`Repeats ${repeatFrequency}`);
    return parts.length > 0 ? parts.join(' · ') : 'Contact, loan, receipt or repeat';
  }, [contact, loanMode, loanDueDate, receiptUri, repeat, isLoanSelected, repeatFrequency]);

  if (!visible) return null;

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-40 flex items-end sm:items-center justify-center sm:p-6 animate-scrim-in"
        style={{ backgroundColor: SCRIM_COLOR }}
        onClick={handleClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isEditing ? 'Edit Expense' : 'Add Expense'}
          className="w-full max-w-[540px] max-h-[88vh] flex flex-col rounded-t-[32px] sm:rounded-[28px] overflow-hidden animate-sheet-up"
          style={{
            backgroundColor: colors.surface,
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
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[20px] leading-[26px] font-semibold m-0" style={{ color: colors.text }}>
                {isEditing ? 'Edit Expense' : 'Add Expense'}
              </h2>
              <button
                type="button"
                onClick={handleClose}
                onPointerDown={(e) => e.stopPropagation()}
                aria-label={isEditing ? 'Close edit expense sheet' : 'Close add expense sheet'}
                className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center cursor-pointer pressable-scale"
              >
                <IconX size={24} color={colors.textDim} />
              </button>
            </div>
          </div>

          <form
            id="expense-form"
            onSubmit={handleSubmit}
            className="flex-1 overflow-y-auto px-6 pt-5 pb-5 flex flex-col gap-4"
          >
            {/* Description */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="expense-desc" className="text-[12px] font-medium ml-1" style={{ color: colors.textMuted }}>
                Description
              </label>
              <input
                id="expense-desc"
                type="text"
                autoFocus={!isEditing}
                placeholder="What was it for?"
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (descError) setDescError(null);
                }}
                className="w-full rounded-[16px] px-4 py-3 text-[15px] min-h-[50px] outline-none"
                style={{
                  backgroundColor: colors.surfaceLight,
                  color: colors.text,
                  border: descError ? `1.5px solid ${colors.danger}` : '1.5px solid transparent',
                }}
              />
              {descError && (
                <p className="text-[12px] mt-0.5 ml-1 m-0" style={{ color: colors.dangerText }}>
                  {descError}
                </p>
              )}
            </div>

            {/* Amount */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="expense-amount" className="text-[12px] font-medium ml-1" style={{ color: colors.textMuted }}>
                Amount
              </label>
              <div
                className="flex items-center rounded-[16px] pl-4 pr-3 min-h-[50px]"
                style={{
                  backgroundColor: colors.surfaceLight,
                  border: amountError ? `1.5px solid ${colors.danger}` : '1.5px solid transparent',
                }}
              >
                <span className="text-[15px] font-bold mr-1.5" style={{ color: colors.textDim }}>
                  {settings.currency}
                </span>
                <input
                  id="expense-amount"
                  type="text"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    if (amountError) setAmountError(null);
                  }}
                  className="flex-1 bg-transparent py-3 text-[15px] font-bold tabular-nums outline-none"
                  style={{ color: colors.text }}
                />
              </div>
              {amountError && (
                <p className="text-[12px] mt-0.5 ml-1 m-0" style={{ color: colors.dangerText }}>
                  {amountError}
                </p>
              )}
            </div>

            {/* Category */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[12px] font-medium ml-1" style={{ color: colors.textMuted }}>
                Category
              </span>
              <div className="flex flex-wrap gap-2">
                {visibleCategoryOptions.map((cat) => {
                  const isSelected = category === cat;
                  const catColor = getCategoryColor(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setCategory(cat);
                      }}
                      aria-pressed={isSelected}
                      className="flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-[20px] border text-[13px] font-medium cursor-pointer pressable-scale transition-colors"
                      style={{
                        backgroundColor: isSelected ? colors.primary : colors.surfaceLight,
                        borderColor: isSelected ? colors.primary : colors.surfaceLight,
                        color: isSelected ? colors.onPrimary : colors.text,
                      }}
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: isSelected ? colors.onPrimary : catColor }}
                      />
                      <span>{cat}</span>
                    </button>
                  );
                })}
                {hiddenCategoryCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setShowAllCategories((prev) => !prev);
                    }}
                    className="flex items-center gap-1 px-3.5 min-h-[44px] rounded-[20px] border text-[13px] font-semibold cursor-pointer pressable-scale"
                    style={{
                      backgroundColor: 'transparent',
                      borderColor: glass.border,
                      color: colors.primary,
                    }}
                  >
                    <span>{showAllCategories ? 'Show fewer' : `More (+${hiddenCategoryCount})`}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Date */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="expense-date" className="text-[12px] font-medium ml-1" style={{ color: colors.textMuted }}>
                Date
              </label>
              <div className="flex flex-wrap gap-2 mb-1">
                {DATE_SHORTCUTS.map((shortcut) => {
                  const value = shortcut.resolve();
                  const isSelected = date === value;
                  return (
                    <button
                      key={shortcut.label}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setDate(value);
                        setDateError(null);
                      }}
                      className="px-4 min-h-[44px] rounded-full border text-[13px] font-medium cursor-pointer pressable-scale transition-colors"
                      style={{
                        backgroundColor: isSelected ? colors.primary : colors.surfaceLight,
                        borderColor: isSelected ? colors.primary : colors.surfaceLight,
                        color: isSelected ? colors.onPrimary : colors.textMuted,
                      }}
                    >
                      {shortcut.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    openNativeDatePicker(datePickerRef.current);
                  }}
                  aria-label="Pick expense date from calendar"
                  className="flex items-center gap-1.5 px-4 min-h-[44px] rounded-full border text-[13px] font-medium cursor-pointer pressable-scale transition-colors"
                  style={{
                    backgroundColor: colors.surfaceLight,
                    borderColor: glass.border,
                    color: colors.text,
                  }}
                >
                  <IconCalendar size={15} color={colors.primary} stroke={2} />
                  <span>Pick date</span>
                </button>
                <input
                  ref={datePickerRef}
                  type="date"
                  tabIndex={-1}
                  aria-hidden="true"
                  value={isCompleteDate(date) ? date : ''}
                  onChange={(e) => {
                    if (e.target.value) {
                      setDate(e.target.value);
                      setDateError(validateDate(e.target.value));
                    }
                  }}
                  className="sr-only"
                />
              </div>
              <input
                id="expense-date"
                type="text"
                inputMode="numeric"
                maxLength={10}
                placeholder="YYYY-MM-DD"
                value={date}
                onChange={(e) => handleDateChange(e.target.value)}
                className="w-full rounded-[16px] px-4 py-3 text-[15px] min-h-[50px] tabular-nums outline-none"
                style={{
                  backgroundColor: colors.surfaceLight,
                  color: colors.text,
                  border: dateError ? `1.5px solid ${colors.danger}` : '1.5px solid transparent',
                }}
              />
              {dateError && (
                <p className="text-[12px] mt-1 ml-1 m-0" style={{ color: colors.dangerText }}>
                  {dateError}
                </p>
              )}
            </div>

            {/* Collapsible More Options (Contact & Loan, Receipt, Repeat) */}
            <div className="flex flex-col gap-3">
              <button
                type="button"
                aria-expanded={showMoreOptions}
                onClick={() => {
                  triggerHaptic('light');
                  setShowMoreOptions((prev) => !prev);
                }}
                className="w-full flex items-center justify-between gap-3 px-4 py-2.5 min-h-[48px] rounded-[16px] border text-left cursor-pointer pressable-scale"
                style={{
                  backgroundColor: colors.surfaceLight,
                  borderColor: glass.border,
                }}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold m-0" style={{ color: colors.text }}>
                    More options
                  </p>
                  <p className="text-[12px] truncate m-0 mt-0.5" style={{ color: colors.textDim }}>
                    {moreOptionsSummary}
                  </p>
                </div>
                <span
                  className="shrink-0 flex items-center justify-center"
                  style={{
                    transform: showMoreOptions ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: reducedMotion ? 'none' : `transform ${DURATION.quick}ms ${EASING.out}`,
                  }}
                >
                  <IconChevronDown size={18} color={colors.textMuted} stroke={2} />
                </span>
              </button>

              {showMoreOptions && (
                <div className="flex flex-col gap-4 animate-fade-up">
                  {/* With (Optional) - Contact & Loan */}
                  <div className="flex flex-col gap-2">
                    <span className="text-[12px] font-medium ml-1" style={{ color: colors.textMuted }}>
                      With (Optional)
                    </span>

                    {!contact ? (
                      <button
                        type="button"
                        onClick={() => setContactPickerOpen(true)}
                        className="flex items-center justify-center gap-2 min-h-[44px] rounded-[16px] text-[15px] font-semibold cursor-pointer pressable-scale"
                        style={{ backgroundColor: colors.surfaceLight, color: colors.text }}
                      >
                        <IconUser size={18} color={colors.primary} />
                        <span>Tag a contact</span>
                      </button>
                    ) : (
                      <div className="flex flex-col gap-3 animate-fade-up">
                        <div
                          className="flex items-center gap-3 px-4 min-h-[48px] rounded-[14px] border"
                          style={{
                            backgroundColor: tint(colors.primary, '12'),
                            borderColor: tint(colors.primary, '38'),
                          }}
                        >
                          <IconUser size={17} color={colors.primary} className="shrink-0" />
                          <span className="flex-1 text-[15px] font-semibold truncate" style={{ color: colors.text }}>
                            {contact.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => setContactPickerOpen(true)}
                            className="text-[12px] font-semibold px-2.5 min-h-[44px] flex items-center cursor-pointer pressable-scale"
                            style={{ color: colors.primary }}
                          >
                            Change
                          </button>
                          <button
                            type="button"
                            onClick={handleRemoveContact}
                            aria-label={`Remove ${contact.name}`}
                            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center cursor-pointer pressable-scale"
                          >
                            <IconX size={16} color={colors.textDim} />
                          </button>
                        </div>

                        {repeat ? (
                          <p className="text-[12px] m-0 px-1" style={{ color: colors.textDim }}>
                            Turn off &ldquo;Repeat this expense&rdquo; below to mark this as a loan.
                          </p>
                        ) : (
                          <div className="flex flex-col gap-2">
                            <span className="text-[12px] font-medium ml-1" style={{ color: colors.textMuted }}>
                              Is this a loan?
                            </span>
                            <div
                              className="relative grid grid-cols-3 rounded-[14px] p-1 gap-1"
                              style={{ backgroundColor: colors.surfaceLight }}
                              role="radiogroup"
                              aria-label="Loan type"
                            >
                              <div
                                aria-hidden="true"
                                className="absolute top-1 bottom-1 left-1 rounded-[10px] pointer-events-none"
                                style={{
                                  width: 'calc((100% - 16px) / 3)',
                                  backgroundColor: colors.primary,
                                  boxShadow: glass.shadow,
                                  transform: `translateX(calc(${Math.max(
                                    0,
                                    (['none', 'lent', 'borrowed'] as const).indexOf(loanMode),
                                  ) * 100}% + ${Math.max(
                                    0,
                                    (['none', 'lent', 'borrowed'] as const).indexOf(loanMode),
                                  ) * 4}px))`,
                                  transition: reducedMotion ? 'none' : `transform ${DURATION.standard}ms ${EASING.out}`,
                                }}
                              />
                              {(
                                [
                                  { value: 'none', label: 'Just tag' },
                                  { value: 'lent', label: 'I lent' },
                                  { value: 'borrowed', label: 'I borrowed' },
                                ] as const
                              ).map((opt) => {
                                const active = loanMode === opt.value;
                                return (
                                  <button
                                    key={opt.value}
                                    type="button"
                                    role="radio"
                                    aria-checked={active}
                                    onClick={() => handleSelectLoanMode(opt.value)}
                                    className="relative z-10 min-h-[44px] rounded-[10px] text-[13px] font-semibold cursor-pointer transition-colors pressable-scale"
                                    style={{
                                      color: active ? colors.onPrimary : colors.textMuted,
                                    }}
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>

                            {loanMode !== 'none' && (
                              <div className="flex flex-col gap-1.5 mt-1 animate-fade-up">
                                <label htmlFor="loan-due-date" className="text-[12px] font-medium ml-1" style={{ color: colors.textMuted }}>
                                  Due date (Optional)
                                </label>
                                <div className="flex flex-wrap gap-2">
                                  {DUE_DATE_SHORTCUTS.map((s) => {
                                    const resolved = s.resolve(isCompleteDate(date) ? date : toLocalISODate(new Date()));
                                    const active = loanDueDate === resolved;
                                    return (
                                      <button
                                        key={s.label}
                                        type="button"
                                        onClick={() => {
                                          triggerHaptic('light');
                                          setLoanDueDate(resolved);
                                          setLoanDueError(null);
                                        }}
                                        className="px-4 min-h-[44px] rounded-full border text-[12px] font-medium cursor-pointer pressable-scale transition-colors"
                                        style={{
                                          backgroundColor: active ? colors.primary : colors.surfaceLight,
                                          borderColor: active ? colors.primary : colors.surfaceLight,
                                          color: active ? colors.onPrimary : colors.textMuted,
                                        }}
                                      >
                                        {s.label}
                                      </button>
                                    );
                                  })}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      triggerHaptic('light');
                                      openNativeDatePicker(loanDuePickerRef.current);
                                    }}
                                    aria-label="Pick loan due date from calendar"
                                    className="flex items-center gap-1.5 px-4 min-h-[44px] rounded-full border text-[12px] font-medium cursor-pointer pressable-scale transition-colors"
                                    style={{
                                      backgroundColor: colors.surfaceLight,
                                      borderColor: glass.border,
                                      color: colors.text,
                                    }}
                                  >
                                    <IconCalendar size={14} color={colors.primary} stroke={2} />
                                    <span>Pick date</span>
                                  </button>
                                  <input
                                    ref={loanDuePickerRef}
                                    type="date"
                                    tabIndex={-1}
                                    aria-hidden="true"
                                    min={isCompleteDate(date) ? date : undefined}
                                    value={isCompleteDate(loanDueDate) ? loanDueDate : ''}
                                    onChange={(e) => {
                                      if (e.target.value) {
                                        handleLoanDueChange(e.target.value);
                                      }
                                    }}
                                    className="sr-only"
                                  />
                                  {loanDueDate && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        triggerHaptic('light');
                                        setLoanDueDate('');
                                        setLoanDueError(null);
                                      }}
                                      className="px-3 min-h-[44px] text-[12px] font-medium cursor-pointer pressable-scale"
                                      style={{ color: colors.textDim }}
                                    >
                                      Clear
                                    </button>
                                  )}
                                </div>
                                <input
                                  id="loan-due-date"
                                  type="text"
                                  inputMode="numeric"
                                  maxLength={10}
                                  placeholder="YYYY-MM-DD (optional)"
                                  value={loanDueDate}
                                  onChange={(e) => handleLoanDueChange(e.target.value)}
                                  className="w-full rounded-[14px] px-4 py-2.5 text-[15px] min-h-[46px] tabular-nums outline-none"
                                  style={{
                                    backgroundColor: colors.surfaceLight,
                                    color: colors.text,
                                    border: loanDueError ? `1.5px solid ${colors.danger}` : '1.5px solid transparent',
                                  }}
                                />
                                {loanDueError && (
                                  <p className="text-[12px] m-0 ml-1" style={{ color: colors.dangerText }}>
                                    {loanDueError}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Receipt Attachment */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-medium ml-1" style={{ color: colors.textMuted }}>
                      Receipt Image (Optional)
                    </span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleFilePick}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center justify-center gap-2 min-h-[44px] rounded-[16px] text-[15px] font-semibold cursor-pointer pressable-scale"
                      style={{ backgroundColor: colors.surfaceLight, color: colors.text }}
                    >
                      <IconPhoto size={20} color={colors.text} />
                      <span>{receiptUri ? 'Replace Receipt Image' : 'Attach Receipt Image'}</span>
                    </button>
                    {receiptUri && (
                      <div className="flex items-center justify-between px-2 mt-1">
                        <span className="text-[13px] font-medium" style={{ color: colors.primary }}>
                          ✓ Receipt attached
                        </span>
                        <button
                          type="button"
                          onClick={() => setReceiptUri(null)}
                          aria-label="Remove attached receipt"
                          className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center cursor-pointer pressable-scale"
                        >
                          <IconX size={16} color={colors.danger} />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Repeat toggle (hidden when a loan is selected) */}
                  {!isLoanSelected && (
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex-1">
                          <p className="text-[13px] font-medium m-0" style={{ color: colors.text }}>
                            Repeat this expense
                          </p>
                          <p className="text-[12px] m-0 mt-0.5" style={{ color: colors.textDim }}>
                            We&apos;ll remind you when it&apos;s next due.
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={repeat}
                          aria-label="Repeat this expense"
                          onClick={() => handleToggleRepeat(!repeat)}
                          className="min-w-[48px] min-h-[44px] flex items-center justify-end cursor-pointer shrink-0 pressable-scale"
                        >
                          <span
                            className="relative w-12 h-7 rounded-full transition-colors flex items-center"
                            style={{ backgroundColor: repeat ? colors.primary : colors.surfaceLight }}
                          >
                            <span
                              className="block w-5 h-5 rounded-full bg-white shadow"
                              style={{
                                transform: repeat ? 'translateX(24px)' : 'translateX(4px)',
                                transition: reducedMotion ? 'none' : `transform ${DURATION.quick}ms ${EASING.out}`,
                              }}
                            />
                          </span>
                        </button>
                      </div>

                      {repeat && (
                        <div className="mt-1 animate-fade-up">
                          <RecurrenceFields
                            frequency={repeatFrequency}
                            onFrequencyChange={handleRepeatFrequencyChange}
                            nextDueDate={repeatNextDue}
                            onNextDueDateChange={handleRepeatDueChange}
                            dateError={repeatError}
                            idPrefix="expense-repeat"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </form>

          {/* Pinned footer */}
          <div
            className="shrink-0 border-t px-6 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] flex items-center gap-3"
            style={{
              backgroundColor: colors.surface,
              borderColor: glass.border,
            }}
          >
            {isEditing && onDelete && editing && (
              <button
                type="button"
                onClick={handleDeleteEntry}
                aria-label="Delete expense"
                className="flex items-center justify-center gap-1.5 px-4 min-h-[52px] rounded-[16px] border text-[15px] font-semibold cursor-pointer pressable-scale shrink-0"
                style={{
                  backgroundColor: tint(colors.danger, isDark ? '18' : '10'),
                  borderColor: tint(colors.danger, '38'),
                  color: colors.dangerText,
                }}
              >
                <IconTrash size={18} color={colors.dangerText} stroke={2} />
                <span>Delete</span>
              </button>
            )}
            <button
              type="submit"
              form="expense-form"
              className="flex-1 flex items-center justify-center gap-2 min-h-[52px] px-5 rounded-[16px] text-[17px] font-semibold cursor-pointer pressable-scale"
              style={{
                background: glass.primaryGradient,
                color: colors.onPrimary,
                boxShadow: glass.shadowMd,
              }}
            >
              {isEditing ? (
                <IconCheck size={20} color={colors.onPrimary} stroke={2.5} />
              ) : (
                <IconPlus size={20} color={colors.onPrimary} stroke={2.5} />
              )}
              <span>{isEditing ? 'Save Changes' : 'Add Expense'}</span>
            </button>
          </div>
        </div>

        <ContactPickerSheet
          visible={contactPickerOpen}
          expenses={expenses}
          onSelect={(selected) => setContact(selected)}
          onClose={() => setContactPickerOpen(false)}
        />
      </div>

      <ConfirmDialog
        visible={confirmStopRepeat}
        title="Stop repeating?"
        message="This deletes the recurring bill for this expense. The expense itself is kept."
        onClose={() => setConfirmStopRepeat(false)}
        actions={[
          { label: 'Keep repeating', onPress: () => {} },
          {
            label: 'Delete rule',
            tone: 'danger',
            onPress: () => {
              setRepeat(false);
              setRepeatDueDirty(false);
            },
          },
        ]}
      />
    </ModalPortal>
  );
};

export default React.memo(ExpenseForm);
