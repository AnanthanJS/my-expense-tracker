import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  FlatList,
  SectionList,
  Platform,
  Modal,
  ScrollView,
  Alert,
  Image,
  Switch,
  KeyboardAvoidingView,
  type LayoutChangeEvent,
  type ListRenderItemInfo,
} from 'react-native';
import { useRoute, type ParamListBase, type RouteProp } from '@react-navigation/native';
import AnimatedRN, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  listLayout,
  rowEntering,
  rowExiting,
  SPRING,
  DURATION,
  timing,
} from '../../constants/motion';
import {
  IconSearch,
  IconX,
  IconFilter,
  IconCheck,
  IconArrowsSort,
  IconTrendingUp,
  IconTrendingDown,
  IconFileExport,
  IconFileSpreadsheet,
  IconFileTypePdf,
  IconFileImport,
  IconDotsVertical,
  IconReceipt,
  IconTrash,
  IconPlus,
  IconEdit,
  IconChevronRight,
  IconChecks,
  IconTag,
} from '@tabler/icons-react-native';
import {
  FONTS,
  GUTTER,
  GLASS,
  SPACING,
  TEXT,
  RADII,
  SCRIM_COLOR,
  SCRIM_COLOR_OPAQUE,
  getCategoryColor,
  getElevation,
  tint,
} from '../../constants/theme';
import type { Expense, RecurringExpense } from '../../utils/storage';
import { getMonthName } from '../../utils/storage';
import { formatDate, parseExpenseDate, toLocalISODate } from '../../utils/formatDate';
import { formatCurrency, formatCurrencyCompact } from '../../utils/formatCurrency';
import {
  exportExpensesAsCsv,
  exportExpensesAsJson,
  exportExpensesAsPdf,
  pickExpensesJson,
} from '../../utils/expenseTransfer';
import { countsAsSpend } from '../../utils/loans';
import { useApp } from '../../context/AppContext';
import type { RecurrenceInput } from '../../context/AppContext';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useNavbarHeight } from '../../hooks/useNavbarHeight';
import { useReduceMotion } from '../../hooks/useMotion';
import { useExpenseToast } from '../../hooks/useExpenseToast';
import { billKey, nextDueAfter } from '../../utils/recurrence';
import type { Frequency } from '../../utils/recurrence';
import { isCompleteDate, maskDate, validateDate } from '../../utils/dateInput';
import CsvImportSheet from '../CsvImportSheet';
import ExpenseForm from '../ExpenseForm';
import type { ExpenseDraft } from '../ExpenseForm';
import ExpensePickerSheet from '../ExpensePickerSheet';
import LoansList from '../LoansList';
import MonthPill from '../MonthPill';
import PressableScale from '../PressableScale';
import RecurrenceFields from '../RecurrenceFields';
import SwipeableExpenseRow from '../SwipeableExpenseRow';

type ThemeColors = ReturnType<typeof useAppTheme>['colors'];
type SortOption = 'newest' | 'oldest' | 'high-to-low' | 'low-to-high';
type TransferScope = 'visible' | 'all';

const ITEM_MIN_HEIGHT = 72;

function formatDayHeading(dateKey: string): string {
  const today = toLocalISODate(new Date());
  if (dateKey === today) return 'Today';
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  if (dateKey === toLocalISODate(yesterdayDate)) return 'Yesterday';
  return formatDate(dateKey);
}

// ─── Recurring Card ───────────────────────────────────────────────────────────
interface RecurringCardProps {
  item: RecurringExpense;
  currency: string;
  colors: ThemeColors;
  isDark: boolean;
  onEdit: (item: RecurringExpense) => void;
  onDelete: (id: string) => void;
}

const RecurringCard = React.memo(
  ({ item, currency, colors, isDark, onEdit, onDelete }: RecurringCardProps) => {
    const glass = isDark ? GLASS.dark : GLASS.light;
    const elevation = getElevation('sm', isDark);
    const categoryColor = getCategoryColor(item.category);

    return (
      <AnimatedRN.View
        entering={rowEntering()}
        exiting={rowExiting()}
        layout={listLayout()}
        style={[
          styles.item,
          elevation,
          { backgroundColor: glass.card, borderColor: glass.border },
        ]}
      >
        <View style={[styles.categoryPill, { backgroundColor: tint(categoryColor, '28') }]}>
          <View style={[styles.categoryDot, { backgroundColor: categoryColor }]} />
        </View>
        <View style={styles.itemInfo}>
          <Text style={[styles.itemDesc, { color: colors.text }]} numberOfLines={1}>
            {item.description}
          </Text>
          <Text style={[styles.itemMeta, { color: colors.textDim }]} numberOfLines={1}>
            {item.category} · {item.frequency}
          </Text>
          <Text style={[styles.itemMeta, { color: colors.primary, marginTop: 2 }]} numberOfLines={1}>
            Next: {item.nextDueDate}
          </Text>
        </View>
        <View style={styles.itemRight}>
          <Text style={[styles.itemAmount, { color: colors.text }]}>
            {item.isVariableAmount ? 'Variable' : formatCurrency(item.amount, currency)}
          </Text>
          <View style={styles.recurringActions}>
            <PressableScale
              style={styles.recurringActionBtn}
              onPress={() => onEdit(item)}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityLabel={`Edit ${item.description}`}
              accessibilityRole="button"
            >
              <IconEdit size={18} color={colors.textDim} />
            </PressableScale>
            <PressableScale
              style={styles.recurringActionBtn}
              onPress={() => onDelete(item.id)}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityLabel={`Delete ${item.description}`}
              accessibilityRole="button"
            >
              <IconTrash size={18} color={colors.dangerText} />
            </PressableScale>
          </View>
        </View>
      </AnimatedRN.View>
    );
  },
);

// ─── Animated Segmented Control ───────────────────────────────────────────────
interface SegmentedControlProps {
  segments: string[];
  selectedIndex: number;
  onChange: (index: number) => void;
  colors: ThemeColors;
  isDark: boolean;
}

const SEG_PAD = SPACING.xs;
const SEG_GAP = SPACING.xs;

const SegmentedControl = React.memo(
  ({ segments, selectedIndex, onChange, colors, isDark }: SegmentedControlProps) => {
    const glass = isDark ? GLASS.dark : GLASS.light;
    const reduceMotion = useReduceMotion();
    const [rowWidth, setRowWidth] = useState(0);
    const translateX = useSharedValue(0);

    const handleLayout = useCallback((e: LayoutChangeEvent) => {
      setRowWidth(e.nativeEvent.layout.width);
    }, []);

    const segWidth =
      rowWidth > 0 ? (rowWidth - SEG_PAD * 2 - SEG_GAP * (segments.length - 1)) / segments.length : 0;

    useEffect(() => {
      if (segWidth <= 0) return;
      const target = selectedIndex * (segWidth + SEG_GAP);
      translateX.value = reduceMotion
        ? withTiming(target, timing(DURATION.instant))
        : withSpring(target, SPRING.press);
    }, [selectedIndex, segWidth, reduceMotion, translateX]);

    const indicatorStyle = useAnimatedStyle(() => ({
      transform: [{ translateX: translateX.value }],
    }));

    return (
      <View
        onLayout={handleLayout}
        style={[styles.segContainer, { backgroundColor: glass.card, borderColor: glass.border }]}
        accessibilityRole="tablist"
      >
        {segWidth > 0 && (
          <AnimatedRN.View
            style={[
              styles.segIndicator,
              indicatorStyle,
              { backgroundColor: colors.primary, width: segWidth },
            ]}
          />
        )}
        {segments.map((seg, i) => {
          const isActive = i === selectedIndex;
          return (
            <PressableScale
              key={seg}
              style={styles.segItem}
              onPress={() => onChange(i)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={seg}
            >
              <Text
                style={[
                  styles.segLabel,
                  { color: isActive ? colors.onPrimary : colors.textMuted },
                  isActive && { fontFamily: FONTS.text.semibold },
                ]}
              >
                {seg}
              </Text>
            </PressableScale>
          );
        })}
      </View>
    );
  },
);

// ─── Main Screen ──────────────────────────────────────────────────────────────
const RecentExpensesScreen: React.FC = () => {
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
  const { colors, isDark } = useAppTheme();
  const fabElevation = getElevation('lg', isDark);
  const cardElevation = getElevation('sm', isDark);
  const navbarHeight = useNavbarHeight();
  const { announceSaved, announceFailed } = useExpenseToast();
  const glass = isDark ? GLASS.dark : GLASS.light;
  const route = useRoute<RouteProp<ParamListBase, 'Expenses'>>();

  const [activeTab, setActiveTab] = useState(0);

  useEffect(() => {
    const initialTab = (route.params as { initialTab?: string } | undefined)?.initialTab;
    if (initialTab === 'loans') setActiveTab(2);
    else if (initialTab === 'recurring') setActiveTab(1);
    else if (initialTab === 'expenses') setActiveTab(0);
  }, [route.params]);

  // Expense filters
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [showTransferSheet, setShowTransferSheet] = useState(false);
  const [transferScope, setTransferScope] = useState<TransferScope>('visible');
  const [csvImportVisible, setCsvImportVisible] = useState(false);
  const [viewingReceiptUri, setViewingReceiptUri] = useState<string | null>(null);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [sortOption, setSortOption] = useState<SortOption>('newest');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Bulk select state
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkCategoryModalOpen, setBulkCategoryModalOpen] = useState(false);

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

  const validDateFrom = isCompleteDate(dateFrom) && !validateDate(dateFrom) ? dateFrom : '';
  const validDateTo = isCompleteDate(dateTo) && !validateDate(dateTo) ? dateTo : '';
  const dateRangeError = useMemo(() => {
    if (dateFrom.length === 10 && validateDate(dateFrom)) return `From date: ${validateDate(dateFrom)}`;
    if (dateTo.length === 10 && validateDate(dateTo)) return `To date: ${validateDate(dateTo)}`;
    if (validDateFrom && validDateTo && validDateFrom > validDateTo) {
      return 'From date must be before To date.';
    }
    return null;
  }, [dateFrom, dateTo, validDateFrom, validDateTo]);

  const isSearching = searchQuery.trim().length > 0;
  const hasDateRange = Boolean(validDateFrom || validDateTo);
  const isCrossMonth = isSearching || hasDateRange;

  const filtered = useMemo(() => {
    let result = isCrossMonth
      ? [...expenses]
      : expenses.filter((e) => {
          const d = parseExpenseDate(e.date);
          return (
            d.getMonth() === selectedDate.getMonth() &&
            d.getFullYear() === selectedDate.getFullYear()
          );
        });

    if (searchQuery.trim()) {
      const lower = searchQuery.trim().toLowerCase();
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
    if (minPrice) {
      const min = parseFloat(minPrice);
      if (!isNaN(min)) result = result.filter((e) => e.amount >= min);
    }
    if (maxPrice) {
      const max = parseFloat(maxPrice);
      if (!isNaN(max)) result = result.filter((e) => e.amount <= max);
    }
    if (validDateFrom) {
      result = result.filter((e) => e.date.split('T')[0] >= validDateFrom);
    }
    if (validDateTo) {
      result = result.filter((e) => e.date.split('T')[0] <= validDateTo);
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
    isCrossMonth,
    selectedDate,
    searchQuery,
    selectedCategories,
    minPrice,
    maxPrice,
    validDateFrom,
    validDateTo,
    sortOption,
  ]);

  // Loans are excluded from spend totals
  const totalFiltered = useMemo(
    () => filtered.reduce((sum, e) => (countsAsSpend(e) ? sum + e.amount : sum), 0),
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
      total: data.reduce((sum, e) => (countsAsSpend(e) ? sum + e.amount : sum), 0),
      showHeader: true,
      data,
    }));
  }, [filtered, isDateSorted]);

  const hasActiveFilters =
    selectedCategories.length > 0 ||
    Boolean(minPrice) ||
    Boolean(maxPrice) ||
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

  const applyLast30Days = useCallback(() => {
    const today = new Date();
    const start = new Date(today);
    start.setDate(start.getDate() - 29);
    setDateFrom(toLocalISODate(start));
    setDateTo(toLocalISODate(today));
  }, []);

  const applyThisMonthRange = useCallback(() => {
    const year = selectedDate.getFullYear();
    const month = selectedDate.getMonth();
    const first = toLocalISODate(new Date(year, month, 1));
    const last = toLocalISODate(new Date(year, month + 1, 0));
    setDateFrom(first);
    setDateTo(last);
  }, [selectedDate]);

  // Multi-select handlers
  const toggleSelectId = useCallback((id: string) => {
    setSelectMode(true);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }, []);

  const toggleSelectMode = useCallback(() => {
    setSelectMode((prev) => {
      if (prev) setSelectedIds([]);
      return !prev;
    });
  }, []);

  const handleBulkSelectAll = useCallback(() => {
    if (selectedIds.length === filtered.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((e) => e.id));
    }
  }, [filtered, selectedIds.length]);

  const handleBulkDelete = useCallback(() => {
    if (selectedIds.length === 0) return;
    Alert.alert(
      `Delete ${selectedIds.length} item${selectedIds.length === 1 ? '' : 's'}?`,
      'You can restore them from the Undo button right after.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void deleteExpensesBulk(selectedIds);
            setSelectedIds([]);
            setSelectMode(false);
          },
        },
      ],
    );
  }, [selectedIds, deleteExpensesBulk]);

  const handleBulkRecategorize = useCallback(
    (category: string) => {
      if (selectedIds.length === 0) return;
      void recategoriseExpensesBulk(selectedIds, category);
      setBulkCategoryModalOpen(false);
      setSelectedIds([]);
      setSelectMode(false);
    },
    [selectedIds, recategoriseExpensesBulk],
  );

  // Export/Import scoped
  const scopedExpenses = transferScope === 'visible' ? filtered : expenses;

  const handleExportJson = useCallback(async () => {
    setShowTransferSheet(false);
    if (scopedExpenses.length === 0 && recurringExpenses.length === 0) {
      showFeedback('Nothing to export.', 'error');
      return;
    }
    try {
      await exportExpensesAsJson(scopedExpenses, recurringExpenses, settings);
    } catch (e) {
      showFeedback(`Export failed: ${e instanceof Error ? e.message : 'Unknown error'}`, 'error');
    }
  }, [scopedExpenses, recurringExpenses, settings, showFeedback]);

  const handleExportCsv = useCallback(async () => {
    setShowTransferSheet(false);
    if (scopedExpenses.length === 0) {
      showFeedback('Nothing to export.', 'error');
      return;
    }
    try {
      await exportExpensesAsCsv(scopedExpenses);
    } catch (e) {
      showFeedback(`Export failed: ${e instanceof Error ? e.message : 'Unknown error'}`, 'error');
    }
  }, [scopedExpenses, showFeedback]);

  const handleExportPdf = useCallback(async () => {
    setShowTransferSheet(false);
    if (scopedExpenses.length === 0) {
      showFeedback('Nothing to export.', 'error');
      return;
    }
    try {
      await exportExpensesAsPdf(scopedExpenses, settings);
    } catch (e) {
      showFeedback(`Export failed: ${e instanceof Error ? e.message : 'Unknown error'}`, 'error');
    }
  }, [scopedExpenses, settings, showFeedback]);

  const handleImportJson = useCallback(async () => {
    setShowTransferSheet(false);
    try {
      const imported = await pickExpensesJson();
      if (!imported) return;
      const count = imported.expenses.length + imported.recurringExpenses.length;
      Alert.alert(
        'Import expenses',
        `${count} item${count === 1 ? '' : 's'} found. How would you like to import them?`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Merge', onPress: () => void importExpenses(imported, 'merge') },
          {
            text: 'Replace',
            style: 'destructive',
            onPress: () => void importExpenses(imported, 'replace'),
          },
        ],
      );
    } catch (e) {
      showFeedback(`Import failed: ${e instanceof Error ? e.message : 'Unknown error'}`, 'error');
    }
  }, [importExpenses, showFeedback]);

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

  const handleRecurringSave = () => {
    const amt = parseFloat(recAmount);
    if (!recDescription.trim()) {
      setRecError('Give the bill a description.');
      return;
    }
    if (!recIsVariable && (isNaN(amt) || amt <= 0)) {
      setRecError('Enter an amount greater than 0.');
      return;
    }
    if (!isCompleteDate(recNextDue)) {
      setRecError('Enter the next due date as YYYY-MM-DD.');
      return;
    }

    const data = {
      description: recDescription.trim(),
      amount: recIsVariable ? 0 : amt,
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

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const renderExpense = useCallback(
    ({ item }: ListRenderItemInfo<Expense>) => (
      <SwipeableExpenseRow
        item={item}
        currency={settings.currency}
        colors={colors}
        isDark={isDark}
        isRecurring={isExpenseRecurring(item)}
        selectMode={selectMode}
        selected={selectedSet.has(item.id)}
        onToggleSelect={toggleSelectId}
        onEdit={setEditingExpense}
        onDelete={(id) => void deleteExpense(id)}
        onViewReceipt={setViewingReceiptUri}
      />
    ),
    [
      settings.currency,
      colors,
      isDark,
      isExpenseRecurring,
      selectMode,
      selectedSet,
      toggleSelectId,
      deleteExpense,
    ],
  );

  const renderRecurring = useCallback(
    ({ item }: ListRenderItemInfo<RecurringExpense>) => (
      <RecurringCard
        item={item}
        currency={settings.currency}
        colors={colors}
        isDark={isDark}
        onEdit={openRecurringForm}
        onDelete={(id) => void deleteRecurringExpense(id)}
      />
    ),
    [settings.currency, colors, isDark, deleteRecurringExpense, openRecurringForm],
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
        setEditingExpense(null);
      } catch {
        announceFailed(() => {
          void handleSaveExpense(updated);
        });
      }
    },
    [saveExpenseWithRecurrence, announceFailed],
  );

  const hasFiltersApplied = hasActiveFilters || searchQuery.length > 0;

  const ExpenseEmpty = useMemo(
    () => (
      <View style={styles.empty}>
        {expenses.length === 0 ? (
          <>
            <IconReceipt size={64} color={colors.surfaceLight} strokeWidth={1} />
            <Text style={[styles.emptyTitle, { color: colors.textMuted }]}>No expenses yet</Text>
            <Text style={[styles.emptySubtitle, { color: colors.textDim }]}>
              Head to the Home tab to add your first expense.
            </Text>
          </>
        ) : filtered.length === 0 && !hasFiltersApplied ? (
          <>
            <IconReceipt size={64} color={colors.surfaceLight} strokeWidth={1} />
            <Text style={[styles.emptyTitle, { color: colors.textMuted }]}>
              Nothing in {getMonthName(selectedDate)}
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.textDim }]}>
              Use the month arrows above to look at another month.
            </Text>
          </>
        ) : (
          <>
            <IconSearch size={64} color={colors.surfaceLight} strokeWidth={1} />
            <Text style={[styles.emptyTitle, { color: colors.textMuted }]}>No results found</Text>
            {hasFiltersApplied && (
              <PressableScale
                onPress={() => {
                  resetFilters();
                  setSearchQuery('');
                }}
                style={[styles.clearFiltersBtn, { borderColor: colors.primary }]}
                accessibilityRole="button"
                accessibilityLabel="Clear all filters"
              >
                <Text style={[styles.clearFiltersText, { color: colors.primary }]}>
                  Clear filters
                </Text>
              </PressableScale>
            )}
          </>
        )}
      </View>
    ),
    [expenses.length, filtered.length, hasFiltersApplied, selectedDate, colors],
  );

  const RecurringEmpty = (
    <View style={styles.empty}>
      <Text style={[styles.emptyTitle, { color: colors.textMuted }]}>No recurring bills yet</Text>
      <Text style={[styles.emptySubtitle, { color: colors.textDim }]}>
        Tap + to add your first recurring bill.
      </Text>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {activeTab !== 2 && (
        <View style={styles.monthWrap}>
          <MonthPill selectedDate={selectedDate} onDateChange={setSelectedDate} />
        </View>
      )}

      {/* Segmented Tab */}
      <View style={styles.segRow}>
        <SegmentedControl
          segments={['Expenses', 'Recurring', 'Loans']}
          selectedIndex={activeTab}
          onChange={(idx) => {
            setActiveTab(idx);
            if (idx !== 0 && selectMode) {
              setSelectMode(false);
              setSelectedIds([]);
            }
          }}
          colors={colors}
          isDark={isDark}
        />
      </View>

      {/* ── Expenses Tab ── */}
      {activeTab === 0 && (
        <>
          <View style={styles.header}>
            <View style={[styles.searchBar, { backgroundColor: glass.card, borderColor: glass.border }]}>
              <IconSearch size={17} color={colors.textDim} strokeWidth={2} style={styles.searchIcon} />
              <TextInput
                style={[styles.searchInput, { color: colors.text }]}
                placeholder="Search description, category, or contact..."
                placeholderTextColor={colors.textDim}
                value={searchQuery}
                onChangeText={setSearchQuery}
                accessibilityLabel="Search expenses"
              />
              {searchQuery.length > 0 && (
                <PressableScale
                  style={styles.clearSearchBtn}
                  onPress={() => setSearchQuery('')}
                  accessibilityLabel="Clear search"
                  accessibilityRole="button"
                >
                  <IconX size={16} color={colors.textDim} strokeWidth={2.5} />
                </PressableScale>
              )}
            </View>
            <PressableScale
              style={[
                styles.headerIconBtn,
                {
                  backgroundColor: selectMode ? colors.primary : glass.card,
                  borderColor: selectMode ? colors.primary : glass.border,
                },
              ]}
              onPress={toggleSelectMode}
              accessibilityLabel={selectMode ? 'Exit multi-select' : 'Select multiple expenses'}
              accessibilityRole="button"
            >
              <IconChecks
                size={19}
                color={selectMode ? colors.onPrimary : colors.textMuted}
                strokeWidth={2}
              />
            </PressableScale>
            <PressableScale
              style={[
                styles.headerIconBtn,
                {
                  backgroundColor: glass.card,
                  borderColor: hasActiveFilters ? colors.primary : glass.border,
                },
              ]}
              onPress={() => setShowFilters(true)}
              accessibilityLabel="Filter"
              accessibilityRole="button"
            >
              <IconFilter
                size={19}
                color={hasActiveFilters ? colors.primary : colors.textMuted}
                strokeWidth={2}
              />
              {hasActiveFilters && (
                <View style={[styles.filterBadge, { backgroundColor: colors.primary }]}>
                  <Text style={[styles.filterBadgeText, { color: colors.onPrimary }]}>
                    {activeFilterCount}
                  </Text>
                </View>
              )}
            </PressableScale>
            <PressableScale
              style={[styles.headerIconBtn, { backgroundColor: glass.card, borderColor: glass.border }]}
              onPress={() => setShowTransferSheet(true)}
              accessibilityLabel="Export or import"
              accessibilityRole="button"
            >
              <IconDotsVertical size={19} color={colors.textMuted} strokeWidth={2} />
            </PressableScale>
          </View>

          {selectMode ? (
            <View
              style={[
                styles.bulkBar,
                cardElevation,
                { backgroundColor: colors.surface, borderColor: colors.surfaceLight },
              ]}
            >
              <PressableScale
                style={styles.bulkActionBtn}
                onPress={handleBulkSelectAll}
                accessibilityRole="button"
                accessibilityLabel={selectedIds.length === filtered.length ? 'Clear selection' : 'Select all'}
              >
                <Text style={[styles.bulkActionText, { color: colors.primary }]}>
                  {selectedIds.length === filtered.length ? 'None' : 'All'} ({selectedIds.length})
                </Text>
              </PressableScale>

              <View style={styles.bulkRight}>
                <PressableScale
                  style={[
                    styles.bulkChipBtn,
                    { backgroundColor: colors.surfaceLight, opacity: selectedIds.length > 0 ? 1 : 0.45 },
                  ]}
                  disabled={selectedIds.length === 0}
                  onPress={() => setBulkCategoryModalOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Recategorize selected items"
                >
                  <IconTag size={15} color={colors.primary} strokeWidth={2.2} />
                  <Text style={[styles.bulkActionText, { color: colors.primary }]}>Category</Text>
                </PressableScale>

                <PressableScale
                  style={[
                    styles.bulkChipBtn,
                    {
                      backgroundColor: tint(colors.danger, '16'),
                      opacity: selectedIds.length > 0 ? 1 : 0.45,
                    },
                  ]}
                  disabled={selectedIds.length === 0}
                  onPress={handleBulkDelete}
                  accessibilityRole="button"
                  accessibilityLabel="Delete selected items"
                >
                  <IconTrash size={15} color={colors.dangerText} strokeWidth={2.2} />
                  <Text style={[styles.bulkActionText, { color: colors.dangerText }]}>Delete</Text>
                </PressableScale>
              </View>
            </View>
          ) : (
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryText, { color: colors.textDim }]}>
                {filtered.length} item{filtered.length !== 1 ? 's' : ''}
                {isCrossMonth ? ' · filtered range' : ` · ${getMonthName(selectedDate)}`}
              </Text>
              <Text style={[styles.summaryAmount, { color: colors.primary }]}>
                {filtered.length > 0 ? formatCurrencyCompact(totalFiltered, settings.currency) : ''}
              </Text>
            </View>
          )}

          <SectionList
            sections={sections}
            keyExtractor={(item) => item.id}
            renderItem={renderExpense}
            renderSectionHeader={({ section }) =>
              section.showHeader ? (
                <View style={[styles.sectionHeader, { backgroundColor: colors.background }]}>
                  <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
                    {section.title}
                  </Text>
                  <Text style={[styles.sectionTotal, { color: colors.textDim }]}>
                    {formatCurrencyCompact(section.total, settings.currency)}
                  </Text>
                </View>
              ) : null
            }
            stickySectionHeadersEnabled
            initialNumToRender={12}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={ExpenseEmpty}
            ListFooterComponent={<View style={{ height: navbarHeight + SPACING.lg }} />}
          />
        </>
      )}

      {/* ── Recurring Tab ── */}
      {activeTab === 1 && (
        <>
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryText, { color: colors.textDim }]}>
              {recurringExpenses.length} recurring bill{recurringExpenses.length !== 1 ? 's' : ''}
            </Text>
          </View>
          <FlatList
            data={recurringExpenses}
            keyExtractor={(item) => item.id}
            renderItem={renderRecurring}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={RecurringEmpty}
            ListFooterComponent={<View style={{ height: navbarHeight + 80 }} />}
          />
          <PressableScale
            style={[
              styles.fab,
              fabElevation,
              { backgroundColor: colors.primary, bottom: navbarHeight + SPACING.lg },
            ]}
            onPress={() => openRecurringForm()}
            accessibilityRole="button"
            accessibilityLabel="Add recurring bill"
          >
            <IconPlus size={24} color={colors.onPrimary} />
          </PressableScale>
        </>
      )}

      {/* ── Loans Tab ── */}
      {activeTab === 2 && (
        <LoansList
          expenses={expenses}
          currency={settings.currency}
          onEdit={setEditingExpense}
          onSettle={(id) => void settleLoan(id)}
          onReopen={(id) => void reopenLoan(id)}
        />
      )}

      {/* Edit sheet */}
      <ExpenseForm
        visible={editingExpense !== null}
        editing={editingExpense}
        onClose={() => setEditingExpense(null)}
        onAdd={handleAdd}
        onSave={handleSaveExpense}
        onDelete={(id) => void deleteExpense(id)}
      />

      {/* Bulk Category Modal */}
      <Modal
        visible={bulkCategoryModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setBulkCategoryModalOpen(false)}
      >
        <View style={[styles.centerOverlay, { backgroundColor: SCRIM_COLOR }]}>
          <View style={[styles.centerCard, { backgroundColor: colors.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Move to category</Text>
              <PressableScale
                style={styles.closeBtn}
                onPress={() => setBulkCategoryModalOpen(false)}
                accessibilityLabel="Close category picker"
                accessibilityRole="button"
              >
                <IconX size={22} color={colors.textDim} />
              </PressableScale>
            </View>
            <ScrollView style={styles.bulkCatList}>
              <View style={styles.catGrid}>
                {settings.categories.map((cat) => (
                  <PressableScale
                    key={cat}
                    style={[styles.catChip, { backgroundColor: colors.surfaceLight }]}
                    onPress={() => handleBulkRecategorize(cat)}
                    accessibilityRole="button"
                    accessibilityLabel={`Move selected to ${cat}`}
                  >
                    <Text style={[styles.catChipText, { color: colors.text }]}>{cat}</Text>
                  </PressableScale>
                ))}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Filter Modal */}
      <Modal
        visible={showFilters}
        animationType="slide"
        transparent
        onRequestClose={() => setShowFilters(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: SCRIM_COLOR }]}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Filter &amp; Sort</Text>
              <PressableScale
                style={styles.closeBtn}
                onPress={() => setShowFilters(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityLabel="Close filters"
                accessibilityRole="button"
              >
                <IconX size={24} color={colors.textDim} />
              </PressableScale>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.modalScroll}>
              <View style={styles.modalSection}>
                <Text style={[styles.modalSectionTitle, { color: colors.textDim }]}>Sort by</Text>
                <View style={styles.sortGrid}>
                  {(['newest', 'oldest', 'high-to-low', 'low-to-high'] as SortOption[]).map((opt) => (
                    <PressableScale
                      key={opt}
                      style={[
                        styles.sortCard,
                        {
                          backgroundColor: colors.surfaceLight,
                          borderColor: sortOption === opt ? colors.primary : 'transparent',
                        },
                      ]}
                      onPress={() => setSortOption(opt)}
                      accessibilityState={{ selected: sortOption === opt }}
                      accessibilityRole="radio"
                      accessibilityLabel={opt.replace(/-/g, ' ')}
                    >
                      {opt === 'high-to-low' ? (
                        <IconTrendingUp
                          size={18}
                          color={sortOption === opt ? colors.primary : colors.textDim}
                        />
                      ) : opt === 'low-to-high' ? (
                        <IconTrendingDown
                          size={18}
                          color={sortOption === opt ? colors.primary : colors.textDim}
                        />
                      ) : (
                        <IconArrowsSort
                          size={18}
                          color={sortOption === opt ? colors.primary : colors.textDim}
                        />
                      )}
                      <Text
                        style={[
                          styles.sortLabel,
                          { color: sortOption === opt ? colors.text : colors.textMuted },
                        ]}
                      >
                        {opt.replace(/-/g, ' ').toUpperCase()}
                      </Text>
                    </PressableScale>
                  ))}
                </View>
              </View>

              <View style={styles.modalSection}>
                <Text style={[styles.modalSectionTitle, { color: colors.textDim }]}>
                  Date range (optional)
                </Text>
                <View style={styles.datePresetRow}>
                  <PressableScale
                    style={[styles.datePresetBtn, { backgroundColor: colors.surfaceLight }]}
                    onPress={applyLast30Days}
                    accessibilityRole="button"
                    accessibilityLabel="Filter last 30 days"
                  >
                    <Text style={[styles.datePresetText, { color: colors.primary }]}>
                      Last 30 days
                    </Text>
                  </PressableScale>
                  <PressableScale
                    style={[styles.datePresetBtn, { backgroundColor: colors.surfaceLight }]}
                    onPress={applyThisMonthRange}
                    accessibilityRole="button"
                    accessibilityLabel="Filter selected month"
                  >
                    <Text style={[styles.datePresetText, { color: colors.primary }]}>
                      This month
                    </Text>
                  </PressableScale>
                </View>
                <View style={styles.rangeRow}>
                  <TextInput
                    style={[styles.modalInput, { backgroundColor: colors.surfaceLight, color: colors.text }]}
                    placeholder="From YYYY-MM-DD"
                    placeholderTextColor={colors.textDim}
                    keyboardType="numeric"
                    maxLength={10}
                    value={dateFrom}
                    onChangeText={(raw) => setDateFrom(maskDate(raw))}
                    accessibilityLabel="From date"
                  />
                  <Text style={{ color: colors.textDim }}>–</Text>
                  <TextInput
                    style={[styles.modalInput, { backgroundColor: colors.surfaceLight, color: colors.text }]}
                    placeholder="To YYYY-MM-DD"
                    placeholderTextColor={colors.textDim}
                    keyboardType="numeric"
                    maxLength={10}
                    value={dateTo}
                    onChangeText={(raw) => setDateTo(maskDate(raw))}
                    accessibilityLabel="To date"
                  />
                </View>
                {dateRangeError && (
                  <Text style={[styles.recError, { color: colors.dangerText }]}>
                    {dateRangeError}
                  </Text>
                )}
              </View>

              <View style={styles.modalSection}>
                <Text style={[styles.modalSectionTitle, { color: colors.textDim }]}>Price range</Text>
                <View style={styles.rangeRow}>
                  <TextInput
                    style={[styles.modalInput, { backgroundColor: colors.surfaceLight, color: colors.text }]}
                    placeholder="Min"
                    placeholderTextColor={colors.textDim}
                    keyboardType="decimal-pad"
                    value={minPrice}
                    onChangeText={setMinPrice}
                    accessibilityLabel="Minimum price"
                  />
                  <Text style={{ color: colors.textDim }}>–</Text>
                  <TextInput
                    style={[styles.modalInput, { backgroundColor: colors.surfaceLight, color: colors.text }]}
                    placeholder="Max"
                    placeholderTextColor={colors.textDim}
                    keyboardType="decimal-pad"
                    value={maxPrice}
                    onChangeText={setMaxPrice}
                    accessibilityLabel="Maximum price"
                  />
                </View>
              </View>

              <View style={styles.modalSection}>
                <Text style={[styles.modalSectionTitle, { color: colors.textDim }]}>Categories</Text>
                <View style={styles.catGrid}>
                  {settings.categories.map((cat) => {
                    const active = selectedCategories.includes(cat);
                    return (
                      <PressableScale
                        key={cat}
                        style={[
                          styles.catChip,
                          { backgroundColor: colors.surfaceLight },
                          active && { backgroundColor: colors.primary },
                        ]}
                        onPress={() => toggleCategory(cat)}
                        accessibilityState={{ selected: active }}
                        accessibilityRole="checkbox"
                        accessibilityLabel={cat}
                      >
                        <Text
                          style={[
                            styles.catChipText,
                            { color: active ? colors.onPrimary : colors.textMuted },
                          ]}
                        >
                          {cat}
                        </Text>
                        {active && (
                          <IconCheck size={14} color={colors.onPrimary} style={styles.catCheck} />
                        )}
                      </PressableScale>
                    );
                  })}
                </View>
              </View>
            </ScrollView>
            <View style={[styles.modalFooter, { borderTopColor: colors.surfaceLight }]}>
              <PressableScale onPress={resetFilters} style={styles.resetBtn}>
                <Text style={[styles.resetText, { color: colors.textDim }]}>Reset All</Text>
              </PressableScale>
              <PressableScale
                onPress={() => setShowFilters(false)}
                style={[styles.applyBtn, { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.applyText, { color: colors.onPrimary }]}>Done</Text>
              </PressableScale>
            </View>
          </View>
        </View>
      </Modal>

      {/* Scoped Transfer Sheet */}
      <Modal
        visible={showTransferSheet}
        animationType="slide"
        transparent
        onRequestClose={() => setShowTransferSheet(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: SCRIM_COLOR }]}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Export &amp; Import</Text>
              <PressableScale
                style={styles.closeBtn}
                onPress={() => setShowTransferSheet(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityLabel="Close export and import sheet"
                accessibilityRole="button"
              >
                <IconX size={24} color={colors.textDim} />
              </PressableScale>
            </View>

            <View style={styles.transferScopeWrap}>
              <View style={[styles.scopeRow, { backgroundColor: colors.surfaceLight }]}>
                {([
                  { key: 'visible', label: `Visible (${filtered.length})` },
                  { key: 'all', label: `All (${expenses.length})` },
                ] as const).map((opt) => {
                  const selected = transferScope === opt.key;
                  return (
                    <PressableScale
                      key={opt.key}
                      style={[
                        styles.scopeBtn,
                        selected && { backgroundColor: colors.primary },
                      ]}
                      onPress={() => setTransferScope(opt.key)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`Export scope ${opt.label}`}
                    >
                      <Text
                        style={[
                          styles.scopeText,
                          { color: selected ? colors.onPrimary : colors.textMuted },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </PressableScale>
                  );
                })}
              </View>
            </View>

            <View style={styles.transferSheetBody}>
              {[
                {
                  icon: <IconFileExport size={22} color={colors.primary} />,
                  title: 'Export JSON',
                  desc: 'Full backup file including loans and settings',
                  onPress: handleExportJson,
                },
                {
                  icon: <IconFileSpreadsheet size={22} color={colors.primary} />,
                  title: 'Export CSV',
                  desc: 'Spreadsheet with contacts and loan columns',
                  onPress: handleExportCsv,
                },
                {
                  icon: <IconFileTypePdf size={22} color={colors.primary} />,
                  title: 'Export PDF',
                  desc: 'Printable report excluding loans from spend total',
                  onPress: handleExportPdf,
                },
                {
                  icon: <IconFileImport size={22} color={colors.primary} />,
                  title: 'Import JSON',
                  desc: 'Merge or replace from a JSON backup file',
                  onPress: handleImportJson,
                },
                {
                  icon: <IconFileSpreadsheet size={22} color={colors.primary} />,
                  title: 'Import Bank CSV',
                  desc: 'Map columns and auto-categorize bank exports',
                  onPress: () => {
                    setShowTransferSheet(false);
                    setCsvImportVisible(true);
                  },
                },
              ].map((row, i, arr) => (
                <PressableScale
                  key={row.title}
                  style={[
                    styles.transferSheetRow,
                    { borderBottomColor: i < arr.length - 1 ? colors.surfaceLight : 'transparent' },
                  ]}
                  onPress={row.onPress}
                  accessibilityLabel={row.title}
                  accessibilityRole="button"
                >
                  {row.icon}
                  <View style={styles.transferSheetText}>
                    <Text style={[styles.transferSheetTitle, { color: colors.text }]}>
                      {row.title}
                    </Text>
                    <Text style={[styles.transferSheetDesc, { color: colors.textDim }]}>
                      {row.desc}
                    </Text>
                  </View>
                </PressableScale>
              ))}
            </View>
          </View>
        </View>
      </Modal>

      <CsvImportSheet
        visible={csvImportVisible}
        onClose={() => setCsvImportVisible(false)}
        onImported={async (imported) => {
          await importExpenses({ expenses: imported, recurringExpenses: [] }, 'merge');
        }}
      />

      {/* Receipt Viewer */}
      <Modal
        visible={!!viewingReceiptUri}
        transparent
        animationType="fade"
        onRequestClose={() => setViewingReceiptUri(null)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: SCRIM_COLOR_OPAQUE }]}>
          <PressableScale
            style={styles.receiptCloseBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel="Close receipt"
            accessibilityRole="button"
            onPress={() => setViewingReceiptUri(null)}
          >
            <IconX size={24} color="#FFFFFF" />
          </PressableScale>
          {viewingReceiptUri && (
            <Image
              source={{ uri: viewingReceiptUri }}
              style={styles.receiptFullImage}
            />
          )}
        </View>
      </Modal>

      {/* Recurring Form Modal */}
      <Modal
        visible={recurringModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setRecurringModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.flex}
        >
          <View style={[styles.modalOverlay, { backgroundColor: SCRIM_COLOR }]}>
            <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  {editingId ? 'Edit Recurring Bill' : 'New Recurring Bill'}
                </Text>
                <PressableScale
                  style={styles.closeBtn}
                  onPress={() => setRecurringModalVisible(false)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityLabel="Close recurring bill form"
                  accessibilityRole="button"
                >
                  <IconX size={24} color={colors.textDim} />
                </PressableScale>
              </View>
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.modalScroll}>
                {!editingId && expenses.length > 0 && (
                  <>
                    <PressableScale
                      style={[styles.useExisting, { backgroundColor: colors.surfaceLight }]}
                      onPress={() => setPickerOpen(true)}
                      accessibilityRole="button"
                      accessibilityLabel="Use an existing expense"
                      accessibilityHint="Opens a list of your expenses to copy one into this form"
                    >
                      <Text style={[styles.useExistingText, { color: colors.text }]} numberOfLines={1}>
                        Use an existing expense
                      </Text>
                      <IconChevronRight size={20} color={colors.textDim} strokeWidth={2.2} />
                    </PressableScale>

                    {prefillFrom && (
                      <View style={styles.prefillRow}>
                        <Text
                          style={[styles.prefillText, { color: colors.textDim }]}
                          numberOfLines={2}
                        >
                          Prefilled from {prefillFrom.description} · {formatDate(prefillFrom.date)}
                        </Text>
                        <PressableScale
                          style={styles.prefillClearBtn}
                          onPress={handleClearPrefill}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          accessibilityRole="button"
                          accessibilityLabel="Clear the prefilled values"
                        >
                          <Text style={[styles.prefillClear, { color: colors.primary }]}>Clear</Text>
                        </PressableScale>
                      </View>
                    )}
                  </>
                )}

                <Text style={[styles.formLabel, { color: colors.textMuted }]}>Description</Text>
                <TextInput
                  style={[styles.formInput, { backgroundColor: colors.surfaceLight, color: colors.text }]}
                  value={recDescription}
                  onChangeText={setRecDescription}
                  placeholder="e.g. Gym Membership"
                  placeholderTextColor={colors.textDim}
                  accessibilityLabel="Recurring bill description"
                />
                <View style={styles.switchRow}>
                  <Text style={[styles.formLabel, { color: colors.textMuted, marginBottom: 0 }]}>
                    Variable Amount?
                  </Text>
                  <Switch
                    value={recIsVariable}
                    onValueChange={setRecIsVariable}
                    trackColor={{ true: colors.primary }}
                  />
                </View>
                {!recIsVariable && (
                  <>
                    <Text style={[styles.formLabel, { color: colors.textMuted }]}>Amount</Text>
                    <TextInput
                      style={[styles.formInput, { backgroundColor: colors.surfaceLight, color: colors.text }]}
                      value={recAmount}
                      onChangeText={setRecAmount}
                      placeholder="0.00"
                      placeholderTextColor={colors.textDim}
                      keyboardType="decimal-pad"
                      accessibilityLabel="Recurring bill amount"
                    />
                  </>
                )}

                <Text style={[styles.formLabel, { color: colors.textMuted }]}>Category</Text>
                <View style={styles.catGrid}>
                  {settings.categories.map((cat) => (
                    <PressableScale
                      key={cat}
                      style={[
                        styles.catChip,
                        { backgroundColor: colors.surfaceLight },
                        recCategory === cat && { backgroundColor: colors.primary },
                      ]}
                      onPress={() => setRecCategory(cat)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: recCategory === cat }}
                      accessibilityLabel={`Category ${cat}`}
                    >
                      <Text
                        style={[
                          styles.catChipText,
                          { color: recCategory === cat ? colors.onPrimary : colors.textMuted },
                        ]}
                      >
                        {cat}
                      </Text>
                    </PressableScale>
                  ))}
                </View>

                <RecurrenceFields
                  frequency={recFrequency}
                  onFrequencyChange={handleFrequencyChange}
                  nextDueDate={recNextDue}
                  onNextDueDateChange={handleDueDateChange}
                  dateError={recError}
                  idPrefix="recurring-bill"
                />

                {recError && (
                  <Text
                    style={[styles.recError, { color: colors.dangerText }]}
                    accessibilityLiveRegion="polite"
                  >
                    {recError}
                  </Text>
                )}

                <PressableScale
                  style={[styles.applyBtn, styles.recSaveBtn, { backgroundColor: colors.primary }]}
                  onPress={handleRecurringSave}
                  accessibilityRole="button"
                  accessibilityLabel="Save recurring bill"
                >
                  <Text style={[styles.applyText, { color: colors.onPrimary }]}>Save</Text>
                </PressableScale>
              </ScrollView>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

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
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1 },
  monthWrap: { paddingHorizontal: GUTTER },
  segRow: {
    paddingHorizontal: GUTTER,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.xs,
  },
  segContainer: {
    flexDirection: 'row',
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: SEG_PAD,
    gap: SEG_GAP,
    position: 'relative',
  },
  segIndicator: {
    position: 'absolute',
    left: SEG_PAD,
    top: SEG_PAD,
    bottom: SEG_PAD,
    borderRadius: RADII.sm,
  },
  segItem: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  segLabel: { ...TEXT.label },
  header: {
    flexDirection: 'row',
    paddingHorizontal: GUTTER,
    paddingTop: SPACING.xs,
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    borderWidth: 1,
    minHeight: 46,
  },
  searchIcon: { marginRight: SPACING.sm },
  searchInput: {
    flex: 1,
    ...TEXT.bodySm,
    paddingVertical: Platform.OS === 'ios' ? SPACING.md : SPACING.sm,
  },
  clearSearchBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIconBtn: {
    width: 46,
    height: 46,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  filterBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    minWidth: 20,
    height: 20,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xs,
  },
  filterBadgeText: { ...TEXT.caption, fontFamily: FONTS.text.bold },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: GUTTER,
    marginBottom: SPACING.sm,
  },
  summaryText: { ...TEXT.caption },
  summaryAmount: { ...TEXT.money },
  bulkBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: GUTTER,
    marginBottom: SPACING.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: SPACING.sm,
  },
  bulkRight: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  bulkActionBtn: {
    minHeight: 44,
    paddingHorizontal: SPACING.xs,
    justifyContent: 'center',
  },
  bulkChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    minHeight: 44,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.sm,
  },
  bulkActionText: { ...TEXT.buttonSm },
  listContent: { paddingHorizontal: GUTTER },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.xs,
  },
  sectionTitle: { ...TEXT.rowTitle },
  sectionTotal: { ...TEXT.moneySm },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADII.lg,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    gap: SPACING.md,
    minHeight: ITEM_MIN_HEIGHT,
  },
  categoryPill: {
    width: 32,
    height: 32,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryDot: { width: 10, height: 10, borderRadius: RADII.pill },
  itemInfo: { flex: 1 },
  itemDesc: { ...TEXT.rowTitle },
  itemMeta: { ...TEXT.caption, marginTop: 2 },
  itemRight: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  itemAmount: { ...TEXT.money },
  recurringActions: { flexDirection: 'row', gap: SPACING.xs },
  recurringActionBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { alignItems: 'center', paddingVertical: SPACING.xxl * 2, gap: SPACING.md },
  emptyTitle: { ...TEXT.subheading },
  emptySubtitle: { ...TEXT.proseSm, textAlign: 'center', paddingHorizontal: SPACING.xxl },
  clearFiltersBtn: {
    marginTop: SPACING.xs,
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: SPACING.lg,
    minHeight: 44,
    justifyContent: 'center',
  },
  clearFiltersText: { ...TEXT.buttonSm },
  fab: {
    position: 'absolute',
    right: GUTTER,
    width: 56,
    height: 56,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  centerOverlay: { flex: 1, justifyContent: 'center', padding: SPACING.xl },
  centerCard: { borderRadius: RADII.xl, paddingVertical: SPACING.xl, maxHeight: '75%' },
  bulkCatList: { paddingHorizontal: SPACING.xl },
  modalContent: {
    borderTopLeftRadius: RADII.xxl,
    borderTopRightRadius: RADII.xxl,
    maxHeight: '88%',
    paddingTop: SPACING.xl,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
    marginBottom: SPACING.lg,
  },
  modalTitle: { ...TEXT.heading, flex: 1 },
  closeBtn: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  modalScroll: { paddingHorizontal: SPACING.xl, paddingBottom: SPACING.xxl },
  modalSection: { marginBottom: SPACING.xl },
  modalSectionTitle: { ...TEXT.labelSm, marginBottom: SPACING.md },
  sortGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  sortCard: {
    width: '48.5%',
    padding: SPACING.md,
    minHeight: 56,
    borderRadius: RADII.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
  },
  sortLabel: { ...TEXT.caption, fontFamily: FONTS.text.semibold },
  datePresetRow: { flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.sm },
  datePresetBtn: {
    minHeight: 44,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.pill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  datePresetText: { ...TEXT.label },
  rangeRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  modalInput: { flex: 1, borderRadius: RADII.sm, padding: SPACING.md, minHeight: 48, ...TEXT.bodySm },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    minHeight: 44,
    borderRadius: RADII.pill,
  },
  catChipText: { ...TEXT.labelSm },
  catCheck: { marginLeft: SPACING.xs },
  modalFooter: {
    flexDirection: 'row',
    padding: SPACING.xl,
    borderTopWidth: 1,
    gap: SPACING.lg,
  },
  resetBtn: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  resetText: { ...TEXT.buttonSm },
  applyBtn: {
    flex: 2,
    minHeight: 48,
    justifyContent: 'center',
    borderRadius: RADII.md,
    alignItems: 'center',
  },
  applyText: { ...TEXT.button },
  transferScopeWrap: { paddingHorizontal: SPACING.xl, marginBottom: SPACING.md },
  scopeRow: {
    flexDirection: 'row',
    borderRadius: RADII.sm,
    padding: SPACING.xs,
    gap: SPACING.xs,
  },
  scopeBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scopeText: { ...TEXT.label },
  transferSheetBody: { paddingHorizontal: SPACING.xl, paddingBottom: SPACING.xxl },
  transferSheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.lg,
    paddingVertical: SPACING.lg,
    minHeight: 60,
    borderBottomWidth: 1,
  },
  transferSheetText: { flex: 1 },
  transferSheetTitle: { ...TEXT.rowTitle, marginBottom: 2 },
  transferSheetDesc: { ...TEXT.caption },
  receiptCloseBtn: {
    position: 'absolute',
    top: SPACING.xxl,
    right: GUTTER,
    zIndex: 10,
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: RADII.pill,
  },
  receiptFullImage: { width: '100%', height: '100%', resizeMode: 'contain' },
  formLabel: { ...TEXT.labelSm, marginBottom: SPACING.sm, marginTop: SPACING.md },
  formInput: { borderRadius: RADII.sm, padding: SPACING.md, minHeight: 48, ...TEXT.bodySm },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SPACING.md,
    minHeight: 48,
  },
  useExisting: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    minHeight: 52,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.sm,
  },
  useExistingText: { ...TEXT.rowTitle, flex: 1 },
  prefillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    marginTop: SPACING.sm,
  },
  prefillText: { ...TEXT.caption, flex: 1 },
  prefillClearBtn: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  prefillClear: { ...TEXT.buttonSm },
  recError: { ...TEXT.caption, marginTop: SPACING.md },
  recSaveBtn: { marginTop: SPACING.xl },
});

export default React.memo(RecentExpensesScreen);
