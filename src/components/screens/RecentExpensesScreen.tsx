import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  IconSearch,
  IconX,
  IconFilter,
  IconCheck,
  IconArrowsSort,
  IconTrendingUp,
  IconTrendingDown,
  IconFileExport,
  IconFileTypePdf,
  IconFileImport,
  IconFileSpreadsheet,
  IconDotsVertical,
  IconReceipt,
  IconTrash,
  IconPlus,
  IconEdit,
  IconChevronRight,
  IconRepeat,
  IconCheckbox,
  IconSquare,
  IconFolderShare,
} from '@tabler/icons-react';
import { SCRIM_COLOR, SCRIM_COLOR_OPAQUE, getCategoryColor, tint } from '../../constants/theme';
import { staggerDelay } from '../../constants/motion';
import type { Expense, RecurringExpense } from '../../utils/storage';
import { getMonthName } from '../../utils/storage';
import { formatDate, parseExpenseDate, toLocalISODate } from '../../utils/formatDate';
import { formatCurrency, formatCurrencyCompact } from '../../utils/formatCurrency';
import {
  exportExpensesAsJson,
  exportExpensesAsPdf,
  exportExpensesAsCsv,
  pickExpensesJson,
} from '../../utils/expenseTransfer';
import type { ImportedBackup } from '../../utils/expenseTransfer';
import { useApp } from '../../context/AppContext';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useExpenseToast } from '../../hooks/useExpenseToast';
import { useMotion } from '../../hooks/useMotion';
import { billKey, nextDueAfter } from '../../utils/recurrence';
import type { Frequency } from '../../utils/recurrence';
import { isCompleteDate } from '../../utils/dateInput';
import { countsAsSpend } from '../../utils/loans';
import {
  parseNonNegativeMoney,
  parsePositiveMoney,
  roundCurrency,
} from '../../utils/expenseRules';
import ModalPortal from '../ModalPortal';
import type { RecurrenceInput } from '../../context/AppContext';
import type { TabRouteParams } from '../../App';
import ExpenseForm from '../ExpenseForm';
import type { ExpenseDraft } from '../ExpenseForm';
import MonthPill from '../MonthPill';
import RecurrenceFields from '../RecurrenceFields';
import ExpensePickerSheet from '../ExpensePickerSheet';
import ConfirmDialog from '../ConfirmDialog';
import LoansList from '../LoansList';
import CsvImportSheet from '../CsvImportSheet';
import SwipeableExpenseRow from '../SwipeableExpenseRow';

type SortOption = 'newest' | 'oldest' | 'high-to-low' | 'low-to-high';

interface RecentExpensesScreenProps {
  routeParams?: TabRouteParams;
}

function formatDayHeading(dateKey: string): string {
  const today = toLocalISODate(new Date());
  if (dateKey === today) return 'Today';
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  if (dateKey === toLocalISODate(yesterdayDate)) return 'Yesterday';
  return formatDate(dateKey);
}

const RecentExpensesScreen: React.FC<RecentExpensesScreenProps> = ({ routeParams }) => {
  const {
    expenses,
    recurringExpenses,
    settings,
    selectedDate,
    setSelectedDate,
    deleteExpense,
    deleteExpensesBulk,
    recategoriseExpensesBulk,
    settleLoan,
    reopenLoan,
    saveExpenseWithRecurrence,
    importExpenses,
    showFeedback,
    addRecurringExpense,
    editRecurringExpense,
    deleteRecurringExpense,
  } = useApp();
  const { colors, glass, isDark } = useAppTheme();
  const { reducedMotion } = useMotion();
  const { announceSaved, announceFailed } = useExpenseToast();

  const [activeTab, setActiveTab] = useState<0 | 1 | 2>(() =>
    routeParams?.tab === 'loans' ? 2 : routeParams?.tab === 'recurring' ? 1 : 0,
  );

  useEffect(() => {
    if (!routeParams?.tab) return;
    if (routeParams.tab === 'loans') setActiveTab(2);
    else if (routeParams.tab === 'recurring') setActiveTab(1);
    else setActiveTab(0);
  }, [routeParams]);

  // Filters & debounced search
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  useEffect(() => {
    if (!searchQuery) {
      setDebouncedQuery('');
      return;
    }
    const t = setTimeout(() => setDebouncedQuery(searchQuery), 180);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const [showFilters, setShowFilters] = useState(false);
  const [showTransferSheet, setShowTransferSheet] = useState(false);
  const [showCsvImport, setShowCsvImport] = useState(false);
  const [exportScope, setExportScope] = useState<'visible' | 'all'>('visible');
  const [viewingReceiptUri, setViewingReceiptUri] = useState<string | null>(null);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [sortOption, setSortOption] = useState<SortOption>('newest');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Bulk select mode
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkCategoryModalOpen, setBulkCategoryModalOpen] = useState(false);

  // Pending import confirmation
  const [pendingImport, setPendingImport] = useState<ImportedBackup | null>(null);

  // Recurring form
  const [recurringModalVisible, setRecurringModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [recDescription, setRecDescription] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recCategory, setRecCategory] = useState(settings.categories[0] || 'Bills');
  const [recFrequency, setRecFrequency] = useState<Frequency>('monthly');
  const [recIsVariable, setRecIsVariable] = useState(false);
  const [recNextDue, setRecNextDue] = useState(() => toLocalISODate(new Date()));
  const [recError, setRecError] = useState<string | null>(null);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [prefillFrom, setPrefillFrom] = useState<Expense | null>(null);
  const [dueDateDirty, setDueDateDirty] = useState(false);

  const isSearching = debouncedQuery.trim().length > 0;
  const hasDateRange = Boolean(dateFrom || dateTo);

  const parsedMinPrice = useMemo(
    () => (minPrice.trim() ? parseNonNegativeMoney(minPrice) : null),
    [minPrice],
  );
  const parsedMaxPrice = useMemo(
    () => (maxPrice.trim() ? parseNonNegativeMoney(maxPrice) : null),
    [maxPrice],
  );
  const hasInvalidDateRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);
  const hasInvalidPriceRange = Boolean(
    (minPrice.trim() && parsedMinPrice === null) ||
      (maxPrice.trim() && parsedMaxPrice === null) ||
      (parsedMinPrice !== null && parsedMaxPrice !== null && parsedMinPrice > parsedMaxPrice),
  );

  const filtered = useMemo(() => {
    let result =
      isSearching || hasDateRange
        ? [...expenses]
        : expenses.filter((e) => {
            const date = parseExpenseDate(e.date);
            return (
              date.getMonth() === selectedDate.getMonth() &&
              date.getFullYear() === selectedDate.getFullYear()
            );
          });

    if (dateFrom) {
      result = result.filter((e) => e.date.split('T')[0] >= dateFrom);
    }
    if (dateTo) {
      result = result.filter((e) => e.date.split('T')[0] <= dateTo);
    }

    if (debouncedQuery.trim()) {
      const lower = debouncedQuery.trim().toLowerCase();
      result = result.filter(
        (e) =>
          e.description.toLowerCase().includes(lower) ||
          e.category.toLowerCase().includes(lower) ||
          (e.contact?.name.toLowerCase().includes(lower) ?? false),
      );
    }
    if (selectedCategories.length > 0) {
      result = result.filter((e) => selectedCategories.includes(e.category));
    }
    if (minPrice.trim() && parsedMinPrice !== null) {
      result = result.filter((e) => e.amount >= parsedMinPrice);
    }
    if (maxPrice.trim() && parsedMaxPrice !== null) {
      result = result.filter((e) => e.amount <= parsedMaxPrice);
    }
    result.sort((a, b) => {
      if (sortOption === 'newest') {
        return parseExpenseDate(b.date).getTime() - parseExpenseDate(a.date).getTime();
      }
      if (sortOption === 'oldest') {
        return parseExpenseDate(a.date).getTime() - parseExpenseDate(b.date).getTime();
      }
      if (sortOption === 'high-to-low') return b.amount - a.amount;
      if (sortOption === 'low-to-high') return a.amount - b.amount;
      return 0;
    });
    return result;
  }, [
    expenses,
    isSearching,
    hasDateRange,
    dateFrom,
    dateTo,
    selectedDate,
    debouncedQuery,
    selectedCategories,
    sortOption,
    minPrice,
    maxPrice,
    parsedMinPrice,
    parsedMaxPrice,
  ]);

  // Exclude loans from spend totals
  const totalFiltered = useMemo(
    () => roundCurrency(filtered.filter(countsAsSpend).reduce((sum, e) => sum + e.amount, 0)),
    [filtered],
  );

  const isDateSorted = sortOption === 'newest' || sortOption === 'oldest';

  const sections = useMemo(() => {
    if (!isDateSorted) {
      return filtered.length > 0
        ? [{ title: '', total: 0, showHeader: false, data: filtered }]
        : [];
    }
    const byDay = new Map<string, Expense[]>();
    filtered.forEach((expense) => {
      const key = expense.date.split('T')[0];
      const bucket = byDay.get(key);
      if (bucket) bucket.push(expense);
      else byDay.set(key, [expense]);
    });
    return Array.from(byDay.entries()).map(([key, data]) => ({
      title: formatDayHeading(key),
      total: data.filter(countsAsSpend).reduce((sum, e) => sum + e.amount, 0),
      showHeader: true,
      data,
    }));
  }, [filtered, isDateSorted]);

  const hasActiveFilters =
    selectedCategories.length > 0 ||
    !!minPrice ||
    !!maxPrice ||
    hasDateRange ||
    sortOption !== 'newest';

  const activeFilterCount = useMemo(
    () =>
      selectedCategories.length +
      (minPrice ? 1 : 0) +
      (maxPrice ? 1 : 0) +
      (hasDateRange ? 1 : 0) +
      (sortOption !== 'newest' ? 1 : 0),
    [maxPrice, minPrice, selectedCategories.length, hasDateRange, sortOption],
  );

  const toggleCategory = (cat: string) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    );
  };

  const resetFilters = () => {
    setSelectedCategories([]);
    setSortOption('newest');
    setMinPrice('');
    setMaxPrice('');
    setDateFrom('');
    setDateTo('');
  };

  const toggleSelectItem = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const exitSelectMode = useCallback(() => {
    setSelectMode(false);
    setSelectedIds(new Set());
  }, []);

  const handleBulkDelete = useCallback(async () => {
    const ids = Array.from(selectedIds);
    await deleteExpensesBulk(ids);
    exitSelectMode();
  }, [selectedIds, deleteExpensesBulk, exitSelectMode]);

  const handleBulkRecategorise = useCallback(
    async (toCategory: string) => {
      const ids = Array.from(selectedIds);
      setBulkCategoryModalOpen(false);
      await recategoriseExpensesBulk(ids, toCategory);
      exitSelectMode();
    },
    [selectedIds, recategoriseExpensesBulk, exitSelectMode],
  );

  // Export/Import with explicit scope
  const exportTarget = exportScope === 'visible' ? filtered : expenses;
  const exportScopeLabel =
    exportScope === 'visible' ? `Visible (${filtered.length})` : `All (${expenses.length})`;

  const handleExportJson = useCallback(async () => {
    setShowTransferSheet(false);
    if (exportTarget.length === 0 && (exportScope === 'visible' || recurringExpenses.length === 0)) {
      showFeedback('Nothing to export.', 'error');
      return;
    }
    try {
      await exportExpensesAsJson(
        exportTarget,
        exportScope === 'all' ? recurringExpenses : [],
        settings,
      );
      showFeedback(`JSON exported (${exportTarget.length} entries).`);
    } catch (e) {
      showFeedback(`Export failed: ${e instanceof Error ? e.message : 'Unknown error'}`, 'error');
    }
  }, [exportTarget, exportScope, recurringExpenses, settings, showFeedback]);

  const handleExportCsv = useCallback(async () => {
    setShowTransferSheet(false);
    if (exportTarget.length === 0) {
      showFeedback('Nothing to export.', 'error');
      return;
    }
    try {
      await exportExpensesAsCsv(exportTarget);
      showFeedback(`CSV exported (${exportTarget.length} entries).`);
    } catch (e) {
      showFeedback(`Export failed: ${e instanceof Error ? e.message : 'Unknown error'}`, 'error');
    }
  }, [exportTarget, showFeedback]);

  const handleExportPdf = useCallback(async () => {
    setShowTransferSheet(false);
    if (exportTarget.length === 0) {
      showFeedback('Nothing to export.', 'error');
      return;
    }
    try {
      await exportExpensesAsPdf(exportTarget, settings, exportScopeLabel);
    } catch (e) {
      showFeedback(`Export failed: ${e instanceof Error ? e.message : 'Unknown error'}`, 'error');
    }
  }, [exportTarget, settings, exportScopeLabel, showFeedback]);

  const handleImportJson = useCallback(async () => {
    setShowTransferSheet(false);
    try {
      const imported = await pickExpensesJson();
      if (!imported) return;
      setPendingImport(imported);
    } catch (e) {
      showFeedback(`Import failed: ${e instanceof Error ? e.message : 'Unknown error'}`, 'error');
    }
  }, [showFeedback]);

  const handleCsvImported = useCallback(
    async (importedRows: Expense[]) => {
      await importExpenses({ expenses: importedRows, recurringExpenses: [] }, 'merge');
    },
    [importExpenses],
  );

  // Recurring CRUD
  const openRecurringForm = useCallback(
    (expense?: RecurringExpense) => {
      if (expense) {
        setEditingId(expense.id);
        setRecDescription(expense.description);
        setRecAmount(expense.amount > 0 ? expense.amount.toString() : '');
        setRecCategory(expense.category);
        setRecFrequency(expense.frequency);
        setRecIsVariable(expense.isVariableAmount);
        setRecNextDue(expense.nextDueDate);
        setDueDateDirty(true);
      } else {
        setEditingId(null);
        setRecDescription('');
        setRecAmount('');
        setRecCategory(settings.categories[0] || 'Bills');
        setRecFrequency('monthly');
        setRecIsVariable(false);
        setRecNextDue(toLocalISODate(new Date()));
        setDueDateDirty(false);
      }
      setPrefillFrom(null);
      setRecError(null);
      setRecurringModalVisible(true);
    },
    [settings.categories],
  );

  const handlePrefillFrom = useCallback(
    (expense: Expense) => {
      setRecDescription(expense.description);
      setRecAmount(expense.amount.toString());
      setRecCategory(expense.category);
      setRecIsVariable(false);
      setPrefillFrom(expense);
      setRecError(null);
      setRecNextDue(nextDueAfter(expense.date, recFrequency));
      setDueDateDirty(false);
      setPickerOpen(false);
    },
    [recFrequency],
  );

  const handleClearPrefill = useCallback(() => {
    setRecDescription('');
    setRecAmount('');
    setRecCategory(settings.categories[0] || 'Bills');
    setPrefillFrom(null);
    setRecNextDue(toLocalISODate(new Date()));
    setDueDateDirty(false);
  }, [settings.categories]);

  const handleFrequencyChange = useCallback(
    (frequency: Frequency) => {
      setRecFrequency(frequency);
      if (!dueDateDirty && prefillFrom) {
        setRecNextDue(nextDueAfter(prefillFrom.date, frequency));
      }
    },
    [dueDateDirty, prefillFrom],
  );

  const handleDueDateChange = useCallback((value: string) => {
    setDueDateDirty(true);
    setRecNextDue(value);
    setRecError(null);
  }, []);

  const handleRecurringSave = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = recIsVariable ? 0 : parsePositiveMoney(recAmount);
    if (!recDescription.trim()) {
      setRecError('Give the bill a description.');
      return;
    }
    if (!recIsVariable && amt === null) {
      setRecError('Enter a valid amount greater than 0.');
      return;
    }
    if (!isCompleteDate(recNextDue)) {
      setRecError('Enter the next due date as YYYY-MM-DD.');
      return;
    }

    const data = {
      description: recDescription.trim(),
      amount: amt ?? 0,
      category: recCategory,
      frequency: recFrequency,
      nextDueDate: recNextDue,
      isVariableAmount: recIsVariable,
      ...(prefillFrom ? { sourceExpenseId: prefillFrom.id } : {}),
    };
    if (editingId) {
      void editRecurringExpense({ ...data, id: editingId });
    } else {
      void addRecurringExpense(data);
    }
    setRecurringModalVisible(false);
  };

  const recurringMarks = useMemo(() => {
    const ids = new Set(recurringExpenses.map((r) => r.id));
    const keys = new Set(
      recurringExpenses.map((r) => billKey(r.description, r.category, r.amount)),
    );
    return { ids, keys };
  }, [recurringExpenses]);

  const isExpenseRecurring = useCallback(
    (expense: Expense) =>
      (expense.recurringId ? recurringMarks.ids.has(expense.recurringId) : false) ||
      recurringMarks.keys.has(billKey(expense.description, expense.category, expense.amount)),
    [recurringMarks],
  );

  const handleAdd = useCallback(
    async (draft: ExpenseDraft) => {
      const { recurrence, ...expense } = draft;
      try {
        await saveExpenseWithRecurrence(expense, recurrence ?? null);
        announceSaved(expense, recurrence?.frequency);
      } catch {
        announceFailed(() => {
          void handleAdd(draft);
        });
      }
    },
    [saveExpenseWithRecurrence, announceSaved, announceFailed],
  );

  const handleSaveExpense = useCallback(
    async (updated: Expense & { recurrence?: RecurrenceInput | null }) => {
      const { recurrence, ...expense } = updated;
      try {
        await saveExpenseWithRecurrence(expense, recurrence ?? null);
        announceSaved(expense, recurrence?.frequency, { isEdit: true });
        setEditingExpense(null);
      } catch {
        announceFailed(() => {
          void handleSaveExpense(updated);
        });
      }
    },
    [saveExpenseWithRecurrence, announceSaved, announceFailed],
  );

  const hasFiltersApplied = hasActiveFilters || searchQuery.length > 0;
  const pendingCount = pendingImport
    ? pendingImport.expenses.length + pendingImport.recurringExpenses.length
    : 0;

  const openLoansCount = useMemo(
    () => expenses.filter((e) => e.loan && e.contact && !e.loan.settledOn).length,
    [expenses],
  );

  return (
    <div className="w-full max-w-[640px] mx-auto px-5 pt-2 pb-36">
      {activeTab === 0 && !hasDateRange && (
        <MonthPill selectedDate={selectedDate} onDateChange={setSelectedDate} />
      )}

      {/* Animated Sliding 3-way Segmented Control */}
      <div
        className="relative grid grid-cols-3 rounded-[14px] border p-1 mb-4"
        style={{ backgroundColor: glass.card, borderColor: glass.border }}
        role="tablist"
      >
        <div
          aria-hidden="true"
          className="absolute top-1 bottom-1 left-1 rounded-[10px] transition-transform duration-200"
          style={{
            width: 'calc((100% - 8px) / 3)',
            transform: `translateX(${activeTab * 100}%)`,
            backgroundColor: colors.primary,
          }}
        />
        {(
          [
            { label: 'Expenses', idx: 0 },
            { label: 'Recurring', idx: 1 },
            { label: openLoansCount > 0 ? `Loans (${openLoansCount})` : 'Loans', idx: 2 },
          ] as const
        ).map((seg) => {
          const isActive = activeTab === seg.idx;
          return (
            <button
              key={seg.idx}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                setActiveTab(seg.idx);
                if (seg.idx !== 0 && selectMode) exitSelectMode();
              }}
              className="relative z-10 py-2.5 rounded-[10px] text-[15px] whitespace-nowrap cursor-pointer transition-colors"
              style={{
                color: isActive ? colors.onPrimary : colors.textMuted,
                fontWeight: isActive ? 600 : 500,
              }}
            >
              {seg.label}
            </button>
          );
        })}
      </div>

      {/* Expenses Tab */}
      {activeTab === 0 && (
        <>
          <div className="flex items-center gap-2 mb-3">
            <div
              className="flex-1 min-w-0 flex items-center rounded-[16px] border px-3 sm:px-4 min-h-[48px]"
              style={{ backgroundColor: glass.card, borderColor: glass.border }}
            >
              <IconSearch size={17} color={colors.textDim} stroke={2} className="mr-2 shrink-0" />
              <input
                type="text"
                placeholder="Search expenses or contacts..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search expenses or contacts"
                className="flex-1 bg-transparent text-[15px] outline-none min-w-0"
                style={{ color: colors.text }}
              />
              {searchQuery.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center cursor-pointer"
                >
                  <IconX size={15} color={colors.textDim} stroke={2.5} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowFilters(true)}
              aria-label="Filter"
              className="relative w-12 h-12 rounded-[16px] border flex items-center justify-center shrink-0 cursor-pointer pressable-scale"
              style={{
                backgroundColor: glass.card,
                borderColor: hasActiveFilters ? colors.primary : glass.border,
              }}
            >
              <IconFilter
                size={19}
                color={hasActiveFilters ? colors.primary : colors.textMuted}
                stroke={2}
              />
              {hasActiveFilters && (
                <span
                  className="absolute -top-1.5 -right-1.5 min-w-[20px] min-h-[20px] px-1 rounded-full text-[12px] leading-[16px] font-bold flex items-center justify-center"
                  style={{ backgroundColor: colors.primary, color: colors.onPrimary }}
                >
                  {activeFilterCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                if (selectMode) exitSelectMode();
                else setSelectMode(true);
              }}
              aria-label={selectMode ? 'Cancel selection' : 'Select multiple expenses'}
              aria-pressed={selectMode}
              className="w-12 h-12 rounded-[16px] border flex items-center justify-center shrink-0 cursor-pointer pressable-scale"
              style={{
                backgroundColor: selectMode ? tint(colors.primary, '1A') : glass.card,
                borderColor: selectMode ? colors.primary : glass.border,
              }}
            >
              <IconCheckbox
                size={19}
                color={selectMode ? colors.primary : colors.textMuted}
                stroke={2}
              />
            </button>

            <button
              type="button"
              onClick={() => setShowTransferSheet(true)}
              aria-label="Export or import"
              className="w-12 h-12 rounded-[16px] border flex items-center justify-center shrink-0 cursor-pointer pressable-scale"
              style={{ backgroundColor: glass.card, borderColor: glass.border }}
            >
              <IconDotsVertical size={19} color={colors.textMuted} stroke={2} />
            </button>
          </div>

          {/* Context & bulk select header bar */}
          <div className="flex items-center justify-between mb-3 px-0.5 gap-2">
            <span className="text-[12px]" style={{ color: colors.textDim }}>
              {filtered.length} entr{filtered.length === 1 ? 'y' : 'ies'}
              {hasDateRange
                ? ` · ${dateFrom || 'start'} to ${dateTo || 'today'}`
                : isSearching
                ? ' · all months'
                : ` · ${getMonthName(selectedDate)}`}
            </span>

            {selectMode ? (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (selectedIds.size === filtered.length) setSelectedIds(new Set());
                    else setSelectedIds(new Set(filtered.map((e) => e.id)));
                  }}
                  className="min-h-[44px] px-1 flex items-center text-[12px] font-semibold cursor-pointer"
                  style={{ color: colors.primary }}
                >
                  {selectedIds.size === filtered.length && filtered.length > 0
                    ? 'Deselect all'
                    : `Select all (${filtered.length})`}
                </button>
                <button
                  type="button"
                  onClick={exitSelectMode}
                  className="min-h-[44px] px-1 flex items-center text-[12px] font-medium cursor-pointer"
                  style={{ color: colors.textDim }}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <span className="text-[15px] font-semibold tabular-nums" style={{ color: colors.primary }}>
                {filtered.length > 0 ? formatCurrencyCompact(totalFiltered, settings.currency) : ''}
              </span>
            )}
          </div>

          {sections.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center gap-2">
              {expenses.length === 0 ? (
                <>
                  <IconReceipt size={64} color={colors.surfaceLight} stroke={1} className="animate-float" />
                  <p className="font-display text-[17px] font-semibold m-0" style={{ color: colors.textMuted }}>
                    No expenses yet
                  </p>
                  <p className="text-[15px] m-0" style={{ color: colors.textDim }}>
                    Head to the Home tab to add your first expense.
                  </p>
                </>
              ) : filtered.length === 0 && !hasFiltersApplied ? (
                <>
                  <IconReceipt size={64} color={colors.surfaceLight} stroke={1} className="animate-float" />
                  <p className="font-display text-[17px] font-semibold m-0" style={{ color: colors.textMuted }}>
                    Nothing in {getMonthName(selectedDate)}
                  </p>
                  <p className="text-[15px] m-0" style={{ color: colors.textDim }}>
                    Use the month arrows above to look at another month.
                  </p>
                </>
              ) : (
                <>
                  <IconSearch size={64} color={colors.surfaceLight} stroke={1} className="animate-float" />
                  <p className="font-display text-[17px] font-semibold m-0" style={{ color: colors.textMuted }}>
                    No results found
                  </p>
                  {hasFiltersApplied && (
                    <button
                      type="button"
                      onClick={() => {
                        resetFilters();
                        setSearchQuery('');
                      }}
                      className="mt-2 px-5 py-2.5 min-h-[44px] rounded-[12px] border text-[15px] font-semibold cursor-pointer pressable-scale"
                      style={{ borderColor: colors.primary, color: colors.primary }}
                    >
                      Clear filters
                    </button>
                  )}
                </>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {sections.map((section, sIdx) => (
                <div key={section.title || sIdx} className="flex flex-col gap-2">
                  {section.showHeader && (
                    <div
                      className="sticky top-0 z-10 flex items-center justify-between py-2 px-1"
                      style={{ backgroundColor: colors.background }}
                    >
                      <span className="text-[12px] font-semibold" style={{ color: colors.textMuted }}>
                        {section.title}
                      </span>
                      <span className="text-[12px] font-medium tabular-nums" style={{ color: colors.textDim }}>
                        {formatCurrencyCompact(section.total, settings.currency)}
                      </span>
                    </div>
                  )}
                  {section.data.map((item, itemIdx) => {
                    const categoryColor = getCategoryColor(item.category);
                    const recurring = isExpenseRecurring(item);
                    const isChecked = selectedIds.has(item.id);
                    const loanText =
                      item.loan && item.contact
                        ? item.loan.direction === 'lent'
                          ? `You lent to ${item.contact.name}`
                          : `You borrowed from ${item.contact.name}`
                        : item.contact
                        ? `With ${item.contact.name}`
                        : null;

                    return (
                      <div
                        key={item.id}
                        className="animate-fade-up"
                        style={{ animationDelay: staggerDelay(itemIdx, reducedMotion) }}
                      >
                        <SwipeableExpenseRow
                          disabled={selectMode}
                          onDelete={() => void deleteExpense(item.id)}
                          deleteLabel={`Delete ${item.description}`}
                        >
                          <div
                            className="flex items-center gap-3 min-h-[72px] px-4 py-3 rounded-[16px] border"
                            style={{
                              backgroundColor: isChecked ? tint(colors.primary, '12') : glass.card,
                              borderColor: isChecked ? colors.primary : glass.border,
                              boxShadow: glass.shadow,
                            }}
                          >
                            {selectMode && (
                              <button
                                type="button"
                                onClick={() => toggleSelectItem(item.id)}
                                aria-label={`Select ${item.description}`}
                                aria-pressed={isChecked}
                                className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center cursor-pointer"
                              >
                                {isChecked ? (
                                  <IconCheckbox size={20} color={colors.primary} />
                                ) : (
                                  <IconSquare size={20} color={colors.textDim} />
                                )}
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                selectMode ? toggleSelectItem(item.id) : setEditingExpense(item)
                              }
                              className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
                            >
                              <div
                                className="w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0"
                                style={{ backgroundColor: `${categoryColor}28` }}
                              >
                                <span
                                  className="w-3 h-3 rounded-full"
                                  style={{ backgroundColor: categoryColor }}
                                />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-[15px] font-medium truncate m-0" style={{ color: colors.text }}>
                                  {item.description}
                                </p>
                                <div className="flex items-center gap-1 mt-0.5">
                                  {recurring && (
                                    <IconRepeat size={13} color={colors.primary} stroke={2.4} className="shrink-0" />
                                  )}
                                  <span className="text-[12px] truncate" style={{ color: colors.textDim }}>
                                    {loanText
                                      ? `${loanText} · ${formatDate(item.date)}`
                                      : `${item.category} · ${formatDate(item.date)}`}
                                  </span>
                                </div>
                              </div>
                            </button>

                            {!selectMode && (
                              <div className="flex flex-col items-end gap-0.5 shrink-0">
                                <span
                                  className="text-[15px] font-semibold tabular-nums"
                                  style={{
                                    color: item.loan
                                      ? item.loan.direction === 'lent'
                                        ? colors.successText
                                        : colors.warningText
                                      : colors.text,
                                  }}
                                >
                                  {formatCurrency(item.amount, settings.currency, {
                                    negative: !item.loan,
                                  })}
                                </span>
                                {item.receiptUri && (
                                  <button
                                    type="button"
                                    onClick={() => setViewingReceiptUri(item.receiptUri!)}
                                    className="flex items-center gap-1 min-h-[44px] px-1 -my-2 text-[12px] cursor-pointer"
                                    style={{ color: colors.primary }}
                                  >
                                    <IconReceipt size={13} color={colors.primary} />
                                    <span>Receipt</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </SwipeableExpenseRow>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}

          {/* Bulk Action Bar */}
          {selectMode && selectedIds.size > 0 && (
            <div className="fixed bottom-[86px] left-0 right-0 z-25 px-5 pointer-events-none">
              <div
                className="max-w-[600px] mx-auto rounded-[18px] border p-3 flex items-center gap-3 pointer-events-auto backdrop-blur-md animate-sheet-up"
                style={{
                  backgroundColor: glass.floating,
                  borderColor: glass.border,
                  boxShadow: glass.shadowLg,
                }}
              >
                <span className="text-[13px] font-semibold px-2 tabular-nums" style={{ color: colors.text }}>
                  {selectedIds.size} selected
                </span>
                <div className="flex-1" />
                <button
                  type="button"
                  onClick={() => setBulkCategoryModalOpen(true)}
                  className="min-h-[44px] px-4 rounded-[12px] flex items-center gap-2 text-[13px] font-semibold cursor-pointer pressable-scale"
                  style={{ backgroundColor: colors.surfaceLight, color: colors.text }}
                >
                  <IconFolderShare size={16} color={colors.primary} />
                  <span>Category</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleBulkDelete()}
                  className="min-h-[44px] px-4 rounded-[12px] flex items-center gap-2 text-[13px] font-semibold cursor-pointer pressable-scale"
                  style={{
                    backgroundColor: isDark ? colors.danger : colors.dangerText,
                    color: colors.onDanger,
                  }}
                >
                  <IconTrash size={15} />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Recurring Tab */}
      {activeTab === 1 && (
        <>
          <div className="flex items-center justify-between mb-3 px-0.5">
            <span className="text-[12px]" style={{ color: colors.textDim }}>
              {recurringExpenses.length} recurring bill{recurringExpenses.length !== 1 ? 's' : ''}
            </span>
          </div>

          {recurringExpenses.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center gap-2">
              <p className="font-display text-[17px] font-semibold m-0" style={{ color: colors.textMuted }}>
                No recurring bills yet
              </p>
              <p className="text-[15px] m-0" style={{ color: colors.textDim }}>
                Tap + to add your first recurring bill.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {recurringExpenses.map((item) => {
                const categoryColor = getCategoryColor(item.category);
                return (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 px-4 py-3 rounded-[16px] border animate-fade-up"
                    style={{
                      backgroundColor: glass.card,
                      borderColor: glass.border,
                      boxShadow: glass.shadow,
                    }}
                  >
                    <div
                      className="w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${categoryColor}28` }}
                    >
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: categoryColor }}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[15px] font-medium truncate m-0" style={{ color: colors.text }}>
                        {item.description}
                      </p>
                      <p className="text-[12px] truncate m-0 mt-0.5" style={{ color: colors.textDim }}>
                        {item.category} · {item.frequency}
                      </p>
                      <p className="text-[12px] truncate m-0 mt-0.5" style={{ color: colors.primary }}>
                        Next: {item.nextDueDate}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[15px] font-semibold tabular-nums" style={{ color: colors.text }}>
                        {item.isVariableAmount
                          ? 'Variable'
                          : formatCurrency(item.amount, settings.currency)}
                      </span>
                      <div className="flex items-center">
                        <button
                          type="button"
                          onClick={() => openRecurringForm(item)}
                          aria-label={`Edit ${item.description}`}
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer pressable-scale"
                        >
                          <IconEdit size={16} color={colors.textDim} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteRecurringExpense(item.id)}
                          aria-label={`Delete ${item.description}`}
                          className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center cursor-pointer pressable-scale"
                        >
                          <IconTrash size={16} color={colors.danger} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="fixed bottom-[84px] left-0 right-0 pointer-events-none z-20">
            <div className="max-w-[640px] mx-auto px-5 flex justify-end">
              <button
                type="button"
                onClick={() => openRecurringForm()}
                aria-label="Add recurring bill"
                className="pointer-events-auto w-14 h-14 rounded-full flex items-center justify-center cursor-pointer pressable-scale"
                style={{
                  background: glass.primaryGradient,
                  color: colors.onPrimary,
                  boxShadow: glass.shadowLg,
                }}
              >
                <IconPlus size={24} color={colors.onPrimary} />
              </button>
            </div>
          </div>
        </>
      )}

      {/* Loans Tab */}
      {activeTab === 2 && (
        <LoansList
          expenses={expenses}
          currency={settings.currency}
          onEdit={(item) => setEditingExpense(item)}
          onSettle={(id) => void settleLoan(id)}
          onReopen={(id) => void reopenLoan(id)}
        />
      )}

      {/* Edit expense modal */}
      <ExpenseForm
        visible={editingExpense !== null}
        editing={editingExpense}
        onClose={() => setEditingExpense(null)}
        onAdd={handleAdd}
        onSave={handleSaveExpense}
        onDelete={(id) => void deleteExpense(id)}
      />

      {/* Bulk category picker modal */}
      {bulkCategoryModalOpen && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-6 animate-scrim-in"
            style={{ backgroundColor: SCRIM_COLOR }}
            onClick={() => setBulkCategoryModalOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Move selected expenses to category"
              className="w-full max-w-[380px] rounded-[24px] border p-5 animate-sheet-up"
              style={{
                backgroundColor: colors.surface,
                borderColor: glass.border,
                boxShadow: glass.shadowLg,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <h2 className="font-display text-[20px] font-semibold m-0 mb-3" style={{ color: colors.text }}>
                Move {selectedIds.size} item{selectedIds.size === 1 ? '' : 's'} to
              </h2>
              <div className="flex flex-wrap gap-2">
                {settings.categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => void handleBulkRecategorise(cat)}
                    className="px-4 min-h-[44px] rounded-[16px] text-[13px] font-medium cursor-pointer pressable-scale"
                    style={{ backgroundColor: colors.surfaceLight, color: colors.text }}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Filter Modal */}
      {showFilters && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-40 flex items-end sm:items-center justify-center sm:p-6 animate-scrim-in"
            style={{ backgroundColor: SCRIM_COLOR }}
            onClick={() => setShowFilters(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Filter and Sort"
              className="w-full max-w-[520px] max-h-[85vh] flex flex-col rounded-t-[28px] sm:rounded-[28px] pt-5 animate-sheet-up"
              style={{ backgroundColor: colors.surface, boxShadow: glass.shadowLg }}
              onClick={(e) => e.stopPropagation()}
            >
            <div className="flex items-center justify-between px-6 pb-4">
              <h2 className="font-display text-[20px] font-semibold m-0" style={{ color: colors.text }}>
                Filter &amp; Sort
              </h2>
              <button
                type="button"
                onClick={() => setShowFilters(false)}
                aria-label="Close filters"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
              >
                <IconX size={24} color={colors.textDim} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 flex flex-col gap-5 pb-6">
              <div>
                <p className="text-[12px] font-medium mb-2 m-0" style={{ color: colors.textDim }}>
                  Sort by
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {(['newest', 'oldest', 'high-to-low', 'low-to-high'] as SortOption[]).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setSortOption(opt)}
                      className="flex items-center gap-2 p-3 rounded-[12px] border text-left cursor-pointer pressable-scale"
                      style={{
                        backgroundColor: colors.surfaceLight,
                        borderColor: sortOption === opt ? colors.primary : 'transparent',
                      }}
                    >
                      {opt === 'high-to-low' ? (
                        <IconTrendingUp size={18} color={sortOption === opt ? colors.primary : colors.textDim} />
                      ) : opt === 'low-to-high' ? (
                        <IconTrendingDown size={18} color={sortOption === opt ? colors.primary : colors.textDim} />
                      ) : (
                        <IconArrowsSort size={18} color={sortOption === opt ? colors.primary : colors.textDim} />
                      )}
                      <span
                        className="text-[12px] font-semibold uppercase"
                        style={{ color: sortOption === opt ? colors.text : colors.textMuted }}
                      >
                        {opt.replace(/-/g, ' ')}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                  <p className="text-[12px] font-medium m-0" style={{ color: colors.textDim }}>
                    Date range
                  </p>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        const now = new Date();
                        setDateFrom(toLocalISODate(new Date(now.getFullYear(), now.getMonth(), 1)));
                        setDateTo(toLocalISODate(now));
                      }}
                      className="min-h-[44px] px-2 flex items-center text-[12px] font-semibold cursor-pointer"
                      style={{ color: colors.primary }}
                    >
                      This month
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const end = toLocalISODate(new Date());
                        const d = new Date();
                        d.setDate(d.getDate() - 29);
                        setDateFrom(toLocalISODate(d));
                        setDateTo(end);
                      }}
                      className="min-h-[44px] px-2 flex items-center text-[12px] font-semibold cursor-pointer"
                      style={{ color: colors.primary }}
                    >
                      Last 30 days
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const end = new Date();
                        const start = new Date(end.getFullYear(), end.getMonth() - 2, 1);
                        setDateFrom(toLocalISODate(start));
                        setDateTo(toLocalISODate(end));
                      }}
                      className="min-h-[44px] px-2 flex items-center text-[12px] font-semibold cursor-pointer"
                      style={{ color: colors.primary }}
                    >
                      Last 3 months
                    </button>
                    {hasDateRange && (
                      <button
                        type="button"
                        onClick={() => {
                          setDateFrom('');
                          setDateTo('');
                        }}
                        className="min-h-[44px] px-2 flex items-center text-[12px] font-medium cursor-pointer"
                        style={{ color: colors.textDim }}
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    aria-label="From date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="flex-1 rounded-[12px] p-3 text-[13px] outline-none"
                    style={{
                      backgroundColor: colors.surfaceLight,
                      color: colors.text,
                      border: hasInvalidDateRange ? `1.5px solid ${colors.danger}` : '1.5px solid transparent',
                    }}
                  />
                  <span style={{ color: colors.textDim }}>to</span>
                  <input
                    type="date"
                    aria-label="To date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="flex-1 rounded-[12px] p-3 text-[13px] outline-none"
                    style={{
                      backgroundColor: colors.surfaceLight,
                      color: colors.text,
                      border: hasInvalidDateRange ? `1.5px solid ${colors.danger}` : '1.5px solid transparent',
                    }}
                  />
                </div>
                {hasInvalidDateRange && (
                  <p className="text-[12px] mt-2 m-0" style={{ color: colors.dangerText }}>
                    Start date is after end date — swap or clear to see matches.
                  </p>
                )}
              </div>

              <div>
                <p className="text-[12px] font-medium mb-2 m-0" style={{ color: colors.textDim }}>
                  Price range
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="Min"
                    value={minPrice}
                    onChange={(e) => setMinPrice(e.target.value)}
                    className="flex-1 rounded-[12px] p-3 text-[15px] tabular-nums outline-none"
                    style={{
                      backgroundColor: colors.surfaceLight,
                      color: colors.text,
                      border: hasInvalidPriceRange ? `1.5px solid ${colors.danger}` : '1.5px solid transparent',
                    }}
                  />
                  <span style={{ color: colors.textDim }}>-</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="Max"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    className="flex-1 rounded-[12px] p-3 text-[15px] tabular-nums outline-none"
                    style={{
                      backgroundColor: colors.surfaceLight,
                      color: colors.text,
                      border: hasInvalidPriceRange ? `1.5px solid ${colors.danger}` : '1.5px solid transparent',
                    }}
                  />
                </div>
                {hasInvalidPriceRange && (
                  <p className="text-[12px] mt-2 m-0" style={{ color: colors.dangerText }}>
                    {parsedMinPrice !== null && parsedMaxPrice !== null && parsedMinPrice > parsedMaxPrice
                      ? 'Minimum price cannot exceed maximum price.'
                      : 'Enter valid non-negative numbers for price filters.'}
                  </p>
                )}
              </div>

              <div>
                <p className="text-[12px] font-medium mb-2 m-0" style={{ color: colors.textDim }}>
                  Categories
                </p>
                <div className="flex flex-wrap gap-2">
                  {settings.categories.map((cat) => {
                    const active = selectedCategories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleCategory(cat)}
                        className="flex items-center gap-1 px-4 min-h-[44px] rounded-[16px] text-[13px] font-medium cursor-pointer pressable-scale"
                        style={{
                          backgroundColor: active ? colors.primary : colors.surfaceLight,
                          color: active ? colors.onPrimary : colors.textMuted,
                        }}
                      >
                        <span>{cat}</span>
                        {active && <IconCheck size={14} color={colors.onPrimary} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div
              className="flex items-center gap-3 px-6 py-4 border-t"
              style={{ borderColor: colors.surfaceLight }}
            >
              <button
                type="button"
                onClick={resetFilters}
                className="flex-1 min-h-[48px] rounded-[12px] text-[15px] font-semibold cursor-pointer"
                style={{ color: colors.textDim }}
              >
                Reset All
              </button>
              <button
                type="button"
                onClick={() => setShowFilters(false)}
                className="flex-1 min-h-[48px] rounded-[12px] text-[15px] font-semibold cursor-pointer pressable-scale"
                style={{
                  background: glass.primaryGradient,
                  color: colors.onPrimary,
                  boxShadow: glass.shadowMd,
                }}
              >
                Done
              </button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* Transfer Sheet with Explicit Export Scope + Bank CSV Import */}
      {showTransferSheet && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-40 flex items-end sm:items-center justify-center sm:p-6 animate-scrim-in"
            style={{ backgroundColor: SCRIM_COLOR }}
            onClick={() => setShowTransferSheet(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Export and Import"
              className="w-full max-w-[480px] rounded-t-[28px] sm:rounded-[28px] p-6 animate-sheet-up"
              style={{ backgroundColor: colors.surface, boxShadow: glass.shadowLg }}
              onClick={(e) => e.stopPropagation()}
            >
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-[20px] font-semibold m-0" style={{ color: colors.text }}>
                Export &amp; Import
              </h2>
              <button
                type="button"
                onClick={() => setShowTransferSheet(false)}
                aria-label="Close export and import menu"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
              >
                <IconX size={24} color={colors.textDim} />
              </button>
            </div>

            {/* Export Scope Toggle */}
            <div className="mb-4">
              <p className="text-[12px] font-medium mb-2 m-0" style={{ color: colors.textDim }}>
                Export scope
              </p>
              <div
                className="flex rounded-[12px] p-1 gap-1"
                style={{ backgroundColor: colors.surfaceLight }}
              >
                <button
                  type="button"
                  onClick={() => setExportScope('visible')}
                  className="flex-1 min-h-[44px] rounded-[8px] text-[12px] font-semibold cursor-pointer transition-colors"
                  style={{
                    backgroundColor: exportScope === 'visible' ? colors.surface : 'transparent',
                    color: exportScope === 'visible' ? colors.text : colors.textMuted,
                    boxShadow: exportScope === 'visible' ? glass.shadow : 'none',
                  }}
                >
                  Visible ({filtered.length})
                </button>
                <button
                  type="button"
                  onClick={() => setExportScope('all')}
                  className="flex-1 min-h-[44px] rounded-[8px] text-[12px] font-semibold cursor-pointer transition-colors"
                  style={{
                    backgroundColor: exportScope === 'all' ? colors.surface : 'transparent',
                    color: exportScope === 'all' ? colors.text : colors.textMuted,
                    boxShadow: exportScope === 'all' ? glass.shadow : 'none',
                  }}
                >
                  All entries ({expenses.length})
                </button>
              </div>
            </div>

            <div className="flex flex-col">
              {[
                {
                  icon: <IconFileExport size={22} color={colors.primary} />,
                  title: `Export JSON (${exportTarget.length})`,
                  desc:
                    exportScope === 'visible'
                      ? 'Download currently visible entries as JSON'
                      : 'Full backup of all expenses, recurring bills, and settings',
                  onPress: handleExportJson,
                },
                {
                  icon: <IconFileSpreadsheet size={22} color={colors.primary} />,
                  title: `Export CSV (${exportTarget.length})`,
                  desc: 'Spreadsheet with Contact, Loan, Due date, and Settled on',
                  onPress: handleExportCsv,
                },
                {
                  icon: <IconFileTypePdf size={22} color={colors.primary} />,
                  title: `Export PDF (${exportTarget.length})`,
                  desc: 'Print or save formatted statement as PDF',
                  onPress: handleExportPdf,
                },
                {
                  icon: <IconFileImport size={22} color={colors.primary} />,
                  title: 'Import JSON backup',
                  desc: 'Merge (with duplicate skipping) or replace from JSON',
                  onPress: handleImportJson,
                },
                {
                  icon: <IconFileSpreadsheet size={22} color={colors.success} />,
                  title: 'Import Bank CSV',
                  desc: 'Parse bank statement CSV with column mapping & auto-tagging',
                  onPress: async () => {
                    setShowTransferSheet(false);
                    setShowCsvImport(true);
                  },
                },
              ].map((row, i, arr) => (
                <button
                  key={row.title}
                  type="button"
                  onClick={() => void row.onPress()}
                  className="flex items-center gap-3 py-4 min-h-[44px] text-left cursor-pointer"
                  style={{
                    borderBottom: i < arr.length - 1 ? `1px solid ${colors.surfaceLight}` : 'none',
                  }}
                >
                  {row.icon}
                  <div className="flex-1 min-w-0">
                    <p className="text-[15px] font-medium m-0 truncate" style={{ color: colors.text }}>
                      {row.title}
                    </p>
                    <p className="text-[12px] m-0 mt-0.5" style={{ color: colors.textDim }}>
                      {row.desc}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      <CsvImportSheet
        visible={showCsvImport}
        existingExpenses={expenses}
        settings={settings}
        onImport={handleCsvImported}
        onClose={() => setShowCsvImport(false)}
      />

      {/* Receipt Viewer */}
      {viewingReceiptUri && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-6 animate-scrim-in"
            style={{ backgroundColor: SCRIM_COLOR_OPAQUE }}
            onClick={() => setViewingReceiptUri(null)}
          >
            <button
              type="button"
              onClick={() => setViewingReceiptUri(null)}
              aria-label="Close receipt"
              className="fixed top-6 right-5 z-10 min-w-[44px] min-h-[44px] p-3 rounded-full cursor-pointer pressable-scale"
              style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}
            >
              <IconX size={24} color="#fff" />
            </button>
            <img
              src={viewingReceiptUri}
              alt="Expense receipt"
              className="max-w-full max-h-[85vh] object-contain rounded-[12px]"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </ModalPortal>
      )}

      {/* Recurring Form Modal */}
      {recurringModalVisible && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-40 flex items-end sm:items-center justify-center sm:p-6 animate-scrim-in"
            style={{ backgroundColor: SCRIM_COLOR }}
            onClick={() => setRecurringModalVisible(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={editingId ? 'Edit Recurring Bill' : 'New Recurring Bill'}
              className="w-full max-w-[520px] max-h-[88vh] flex flex-col rounded-t-[28px] sm:rounded-[28px] pt-5 pb-6 animate-sheet-up"
              style={{ backgroundColor: colors.surface, boxShadow: glass.shadowLg }}
              onClick={(e) => e.stopPropagation()}
            >
            <div className="flex items-center justify-between px-6 mb-4 shrink-0">
              <h2 className="font-display text-[20px] font-semibold m-0" style={{ color: colors.text }}>
                {editingId ? 'Edit Recurring Bill' : 'New Recurring Bill'}
              </h2>
              <button
                type="button"
                onClick={() => setRecurringModalVisible(false)}
                aria-label="Close recurring bill form"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
              >
                <IconX size={24} color={colors.textDim} />
              </button>
            </div>

            <form onSubmit={handleRecurringSave} className="flex-1 overflow-y-auto px-6 flex flex-col">
              {!editingId && expenses.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => setPickerOpen(true)}
                    className="flex items-center justify-between px-4 min-h-[48px] rounded-[12px] mb-2 cursor-pointer"
                    style={{ backgroundColor: colors.surfaceLight, color: colors.text }}
                  >
                    <span className="text-[15px] font-medium">Use an existing expense</span>
                    <IconChevronRight size={20} color={colors.textDim} stroke={2.2} />
                  </button>

                  {prefillFrom && (
                    <div className="flex items-center justify-between gap-2 mb-3 px-1">
                      <span className="text-[12px] truncate" style={{ color: colors.textDim }}>
                        Prefilled from {prefillFrom.description} · {formatDate(prefillFrom.date)}
                      </span>
                      <button
                        type="button"
                        onClick={handleClearPrefill}
                        className="min-h-[44px] px-2 flex items-center text-[12px] font-semibold cursor-pointer shrink-0"
                        style={{ color: colors.primary }}
                      >
                        Clear
                      </button>
                    </div>
                  )}
                </>
              )}

              <label className="text-[12px] font-medium mb-2 mt-2" style={{ color: colors.textMuted }}>
                Description
              </label>
              <input
                type="text"
                value={recDescription}
                onChange={(e) => setRecDescription(e.target.value)}
                placeholder="e.g. Gym Membership"
                className="w-full rounded-[12px] p-4 text-[15px] outline-none mb-3"
                style={{ backgroundColor: colors.surfaceLight, color: colors.text }}
              />

              <div className="flex items-center justify-between my-2">
                <span className="text-[12px] font-medium" style={{ color: colors.textMuted }}>
                  Variable Amount?
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={recIsVariable}
                  onClick={() => setRecIsVariable((v) => !v)}
                  className="relative w-12 h-7 rounded-full transition-colors cursor-pointer"
                  style={{ backgroundColor: recIsVariable ? colors.primary : colors.surfaceLight }}
                >
                  <span
                    className="block w-5 h-5 rounded-full bg-white shadow transition-transform"
                    style={{
                      transform: recIsVariable ? 'translateX(24px)' : 'translateX(4px)',
                    }}
                  />
                </button>
              </div>

              {!recIsVariable && (
                <>
                  <label className="text-[12px] font-medium mb-2 mt-2" style={{ color: colors.textMuted }}>
                    Amount
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={recAmount}
                    onChange={(e) => setRecAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full rounded-[12px] p-4 text-[15px] tabular-nums outline-none mb-3"
                    style={{ backgroundColor: colors.surfaceLight, color: colors.text }}
                  />
                </>
              )}

              <label className="text-[12px] font-medium mb-2 mt-2" style={{ color: colors.textMuted }}>
                Category
              </label>
              <div className="flex flex-wrap gap-2 mb-2">
                {settings.categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setRecCategory(cat)}
                    className="px-4 min-h-[44px] rounded-[16px] text-[13px] font-medium cursor-pointer pressable-scale"
                    style={{
                      backgroundColor: recCategory === cat ? colors.primary : colors.surfaceLight,
                      color: recCategory === cat ? colors.onPrimary : colors.textMuted,
                    }}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <RecurrenceFields
                frequency={recFrequency}
                onFrequencyChange={handleFrequencyChange}
                nextDueDate={recNextDue}
                onNextDueDateChange={handleDueDateChange}
                idPrefix="recurring-bill"
              />

              {recError && (
                <p className="text-[12px] mt-3 m-0" style={{ color: colors.dangerText }}>
                  {recError}
                </p>
              )}

              <button
                type="submit"
                className="w-full min-h-[52px] rounded-[12px] text-[15px] font-semibold mt-6 cursor-pointer pressable-scale"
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
        </ModalPortal>
      )}

      <ExpensePickerSheet
        visible={pickerOpen}
        expenses={expenses}
        recurringExpenses={recurringExpenses}
        currency={settings.currency}
        groups={settings.categoryGroups || {}}
        onSelect={handlePrefillFrom}
        onSkip={() => setPickerOpen(false)}
        onClose={() => setPickerOpen(false)}
      />

      <ConfirmDialog
        visible={pendingImport !== null}
        title="Import expenses"
        message={`${pendingCount} item${pendingCount === 1 ? '' : 's'} found. How would you like to import them?`}
        onClose={() => setPendingImport(null)}
        actions={[
          { label: 'Cancel', onPress: () => setPendingImport(null) },
          {
            label: 'Merge',
            tone: 'primary',
            onPress: () => {
              if (pendingImport) void importExpenses(pendingImport, 'merge');
            },
          },
          {
            label: 'Replace',
            tone: 'danger',
            onPress: () => {
              if (pendingImport) void importExpenses(pendingImport, 'replace');
            },
          },
        ]}
      />
    </div>
  );
};

export default RecentExpensesScreen;
