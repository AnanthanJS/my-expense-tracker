import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AccessibilityInfo,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated from 'react-native-reanimated';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { File, Paths } from 'expo-file-system';
import {
  IconCalendar,
  IconCamera,
  IconCheck,
  IconChevronDown,
  IconChevronUp,
  IconPhoto,
  IconPlus,
  IconTrash,
  IconUser,
  IconX,
} from '@tabler/icons-react-native';
import {
  contentExiting,
  listLayout,
  revealEntering,
  revealExiting,
  rowEntering,
} from '../constants/motion';
import {
  RADII,
  SCRIM_COLOR,
  SPACING,
  TEXT,
  getCategoryColor,
  tint,
} from '../constants/theme';
import { useAppTheme } from '../hooks/useAppTheme';
import { useApp } from '../context/AppContext';
import type { RecurrenceInput } from '../context/AppContext';
import type { Expense } from '../utils/storage';
import type { Frequency } from '../utils/recurrence';
import { nextDueAfter } from '../utils/recurrence';
import { isCompleteDate, maskDate, validateDate } from '../utils/dateInput';
import { parseExpenseDate, toLocalISODate } from '../utils/formatDate';
import type { ExpenseContact, ExpenseLoan } from '../utils/loans';
import { addDaysISO, addMonthsISO } from '../utils/loans';
import type { WidgetAddPrefill } from '../utils/widgetSnapshot';
import ContactPickerSheet from './ContactPickerSheet';
import PressableScale from './PressableScale';
import RecurrenceFields from './RecurrenceFields';

export interface ExpenseDraft {
  description: string;
  amount: number;
  category: string;
  date: string;
  receiptUri?: string;
  contact?: ExpenseContact;
  loan?: ExpenseLoan;
  /**
   * Set only while the repeat toggle is on. Null clears any rule the expense
   * had, so a toggle switched back off never leaves stale values behind.
   */
  recurrence?: RecurrenceInput | null;
}

interface ExpenseFormProps {
  visible: boolean;
  onClose: () => void;
  onAdd: (expense: ExpenseDraft) => void;
  editing?: Expense | null;
  prefill?: WidgetAddPrefill | null;
  onSave?: (expense: Expense) => void;
  onDelete?: (id: string) => void;
}

type LoanMode = 'none' | 'lent' | 'borrowed';

const INITIAL_CATEGORY_CAP = 8;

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

const LOAN_OPTIONS: { mode: LoanMode; label: string }[] = [
  { mode: 'none', label: 'Just tag' },
  { mode: 'lent', label: 'I lent' },
  { mode: 'borrowed', label: 'I borrowed' },
];

const DUE_SHORTCUTS: { label: string; resolve: (baseYmd: string) => string }[] = [
  { label: '1 week', resolve: (base) => addDaysISO(base, 7) },
  { label: '2 weeks', resolve: (base) => addDaysISO(base, 14) },
  { label: '1 month', resolve: (base) => addMonthsISO(base, 1) },
];

const ExpenseForm: React.FC<ExpenseFormProps> = ({
  visible,
  onClose,
  onAdd,
  editing = null,
  prefill = null,
  onSave,
  onDelete,
}) => {
  const isEditing = Boolean(editing);
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const {
    expenses,
    showFeedback,
    settings,
    updateSettings,
    recurringExpenses,
  } = useApp();

  const [description, setDescription] = useState('');
  const [descError, setDescError] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [amountError, setAmountError] = useState<string | null>(null);
  const [category, setCategory] = useState(settings.categories[0] || 'Other');
  const [showAllCategories, setShowAllCategories] = useState(false);

  const [date, setDate] = useState(() => toLocalISODate(new Date()));
  const [dateError, setDateError] = useState<string | null>(null);
  const [showEntryDatePicker, setShowEntryDatePicker] = useState(false);

  // Secondary options disclosure
  const [showMoreOptions, setShowMoreOptions] = useState(false);

  // Contact & loan state
  const [contact, setContact] = useState<ExpenseContact | null>(null);
  const [contactPickerVisible, setContactPickerVisible] = useState(false);
  const [loanMode, setLoanMode] = useState<LoanMode>('none');
  const [loanDueDate, setLoanDueDate] = useState('');
  const [loanDueError, setLoanDueError] = useState<string | null>(null);
  const [showDueDatePicker, setShowDueDatePicker] = useState(false);

  // Receipt
  const [receiptUri, setReceiptUri] = useState<string | null>(null);
  const [isPickingImage, setIsPickingImage] = useState(false);

  // Recurrence
  const [repeat, setRepeat] = useState(false);
  const [repeatFrequency, setRepeatFrequency] = useState<Frequency>('monthly');
  const [repeatNextDue, setRepeatNextDue] = useState('');
  const [repeatError, setRepeatError] = useState<string | null>(null);
  const [repeatDueDirty, setRepeatDueDirty] = useState(false);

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
      setRepeat(Boolean(rule));
      setRepeatFrequency(rule?.frequency ?? 'monthly');
      setRepeatNextDue(rule?.nextDueDate ?? '');
      setRepeatDueDirty(Boolean(rule));

      const hasSecondary = Boolean(
        editing.contact || editing.loan || editing.receiptUri || rule,
      );
      setShowMoreOptions(hasSecondary);
    } else {
      const prefillCategory =
        prefill?.category && settings.categories.includes(prefill.category)
          ? prefill.category
          : settings.categories[0] || 'Other';
      setDescription(prefill?.description ?? '');
      setAmount(prefill?.amount ?? '');
      setCategory(prefillCategory);
      setDate(prefill?.date ?? toLocalISODate(new Date()));
      setReceiptUri(null);
      setContact(null);
      setLoanMode(prefill?.loanMode ?? 'none');
      setLoanDueDate('');
      setRepeat(false);
      setRepeatFrequency('monthly');
      setRepeatNextDue('');
      setRepeatDueDirty(false);
      setShowMoreOptions(Boolean(prefill?.loanMode || prefill));
    }
    setShowAllCategories(false);
    setDescError(null);
    setAmountError(null);
    setDateError(null);
    setLoanDueError(null);
    setRepeatError(null);
    setShowEntryDatePicker(false);
    setShowDueDatePicker(false);
  }, [visible, editing, prefill, settings.categories, recurringExpenses]);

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

  /**
   * Show at most 8 categories initially while guaranteeing the currently selected
   * category stays visible, with a "More (+N)" toggle for the rest.
   */
  const { visibleCategories, hiddenCategoryCount } = useMemo(() => {
    if (showAllCategories || categoryOptions.length <= INITIAL_CATEGORY_CAP) {
      return { visibleCategories: categoryOptions, hiddenCategoryCount: 0 };
    }
    const head = categoryOptions.slice(0, INITIAL_CATEGORY_CAP);
    if (!head.includes(category) && categoryOptions.includes(category)) {
      head[INITIAL_CATEGORY_CAP - 1] = category;
    }
    return {
      visibleCategories: head,
      hiddenCategoryCount: categoryOptions.length - head.length,
    };
  }, [categoryOptions, category, showAllCategories]);

  useEffect(() => {
    if (isEditing) return;
    const rules = settings.categorizationRules || {};
    const descLower = description.trim().toLowerCase();
    if (rules[descLower] && settings.categories.includes(rules[descLower])) {
      setCategory(rules[descLower]);
    }
  }, [isEditing, description, settings.categorizationRules, settings.categories]);

  const baseDateYmd = isCompleteDate(date) ? date : toLocalISODate(new Date());

  const handleDateChange = useCallback(
    (raw: string) => {
      const masked = maskDate(raw);
      setDate(masked);
      if (masked.length === 10) {
        const err = validateDate(masked);
        setDateError(err);
        if (!err && loanDueDate && isCompleteDate(loanDueDate) && loanDueDate < masked) {
          setLoanDueError('Due date cannot be earlier than the entry date.');
        } else if (loanDueError && loanDueDate >= masked) {
          setLoanDueError(validateDate(loanDueDate));
        }
      } else {
        setDateError(null);
      }
    },
    [loanDueDate, loanDueError],
  );

  const handleEntryPickerChange = useCallback(
    (event: DateTimePickerEvent, selected?: Date) => {
      if (Platform.OS === 'android') {
        setShowEntryDatePicker(false);
      }
      if (event.type === 'dismissed' || !selected) return;
      const iso = toLocalISODate(selected);
      setDate(iso);
      setDateError(null);
      if (loanDueDate && isCompleteDate(loanDueDate) && loanDueDate < iso) {
        setLoanDueError('Due date cannot be earlier than the entry date.');
      } else {
        setLoanDueError(null);
      }
    },
    [loanDueDate],
  );

  const handleDuePickerChange = useCallback(
    (event: DateTimePickerEvent, selected?: Date) => {
      if (Platform.OS === 'android') {
        setShowDueDatePicker(false);
      }
      if (event.type === 'dismissed' || !selected) return;
      const iso = toLocalISODate(selected);
      setLoanDueDate(iso);
      if (isCompleteDate(date) && iso < date) {
        setLoanDueError('Due date cannot be earlier than the entry date.');
      } else {
        setLoanDueError(null);
      }
    },
    [date],
  );

  const handleSelectContact = useCallback((picked: ExpenseContact) => {
    setContact(picked);
    setContactPickerVisible(false);
  }, []);

  const handleClearContact = useCallback(() => {
    setContact(null);
    setLoanMode('none');
    setLoanDueDate('');
    setLoanDueError(null);
    setShowDueDatePicker(false);
  }, []);

  const handleLoanModeChange = useCallback((next: LoanMode) => {
    setLoanMode(next);
    if (next === 'none') {
      setLoanDueDate('');
      setLoanDueError(null);
      setShowDueDatePicker(false);
    } else {
      // Loans never repeat
      setRepeat(false);
      setRepeatError(null);
    }
  }, []);

  const handleLoanDueChange = useCallback(
    (raw: string) => {
      const masked = maskDate(raw);
      setLoanDueDate(masked);
      if (masked.length === 10) {
        const formatErr = validateDate(masked);
        if (formatErr) {
          setLoanDueError(formatErr);
        } else if (isCompleteDate(date) && masked < date) {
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

  const handleToggleRepeat = useCallback(
    (next: boolean) => {
      setRepeatError(null);
      if (next && loanMode !== 'none') {
        return;
      }

      if (!next) {
        if (existingRule) {
          Alert.alert(
            'Stop repeating?',
            'This deletes the recurring bill for this expense. The expense itself is kept.',
            [
              { text: 'Keep repeating', style: 'cancel' },
              {
                text: 'Delete rule',
                style: 'destructive',
                onPress: () => {
                  setRepeat(false);
                  setRepeatDueDirty(false);
                },
              },
            ],
          );
          return;
        }
        setRepeat(false);
        setRepeatDueDirty(false);
        return;
      }

      setRepeat(true);
      if (!repeatDueDirty) setRepeatNextDue(nextDueAfter(baseDateYmd, repeatFrequency));
      AccessibilityInfo.announceForAccessibility('Frequency and next due date added');
    },
    [existingRule, loanMode, repeatDueDirty, baseDateYmd, repeatFrequency],
  );

  const handleRepeatFrequencyChange = useCallback(
    (frequency: Frequency) => {
      setRepeatFrequency(frequency);
      setRepeatError(null);
      if (!repeatDueDirty) setRepeatNextDue(nextDueAfter(baseDateYmd, frequency));
    },
    [repeatDueDirty, baseDateYmd],
  );

  const handleRepeatDueChange = useCallback((value: string) => {
    setRepeatDueDirty(true);
    setRepeatNextDue(value);
    setRepeatError(null);
  }, []);

  const handlePickImage = async () => {
    try {
      setIsPickingImage(true);
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.7,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setReceiptUri(result.assets[0].uri);
      }
    } catch {
      showFeedback('Failed to pick image.', 'error');
    } finally {
      setIsPickingImage(false);
    }
  };

  const handleTakePhoto = async () => {
    try {
      setIsPickingImage(true);
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        showFeedback('Camera permission required.', 'error');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        quality: 0.7,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setReceiptUri(result.assets[0].uri);
      }
    } catch {
      showFeedback('Failed to take photo.', 'error');
    } finally {
      setIsPickingImage(false);
    }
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
    setShowEntryDatePicker(false);
    setShowDueDatePicker(false);
    setShowMoreOptions(false);
    setShowAllCategories(false);
  }, []);

  const handleClose = useCallback(() => {
    resetForm();
    onClose();
  }, [onClose, resetForm]);

  const handleDeletePress = useCallback(() => {
    if (!editing || !onDelete) return;
    Alert.alert(
      editing.loan ? 'Delete loan?' : 'Delete expense?',
      `Remove "${editing.description}"? You can undo from the toast.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            onDelete(editing.id);
            resetForm();
            onClose();
          },
        },
      ],
    );
  }, [editing, onDelete, onClose, resetForm]);

  const handleSubmit = useCallback(async () => {
    let hasError = false;
    if (!description.trim()) {
      setDescError('Please enter a description.');
      hasError = true;
    }
    const parsedAmount = parseFloat(amount);
    if (!amount || isNaN(parsedAmount) || parsedAmount <= 0) {
      setAmountError('Enter an amount greater than 0.');
      hasError = true;
    }
    if (!isCompleteDate(date)) {
      const err = validateDate(date) ?? 'Enter a valid date in YYYY-MM-DD format.';
      setDateError(err);
      hasError = true;
    }
    if (hasError) return;

    const isLoanActive = Boolean(contact) && loanMode !== 'none' && !repeat;
    if (isLoanActive && loanDueDate.trim().length > 0) {
      if (!isCompleteDate(loanDueDate)) {
        setLoanDueError(validateDate(loanDueDate) ?? 'Enter due date in YYYY-MM-DD format.');
        setShowMoreOptions(true);
        return;
      }
      if (loanDueDate < date) {
        setLoanDueError('Due date cannot be earlier than the entry date.');
        setShowMoreOptions(true);
        return;
      }
    }

    if (repeat && !isLoanActive) {
      if (!isCompleteDate(repeatNextDue)) {
        setRepeatError('Enter the next due date as YYYY-MM-DD.');
        setShowMoreOptions(true);
        return;
      }
      if (repeatNextDue === date) {
        setRepeatError(
          'The next due date must be after this expense. This one is already recorded.',
        );
        setShowMoreOptions(true);
        return;
      }
      const due = parseExpenseDate(repeatNextDue);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (due <= today) {
        setRepeatError('The next due date must be in the future.');
        setShowMoreOptions(true);
        return;
      }
      if (due <= parseExpenseDate(date)) {
        setRepeatError('The next due date must be after this expense.');
        setShowMoreOptions(true);
        return;
      }
    }

    let finalReceiptUri: string | undefined;
    if (receiptUri && receiptUri !== editing?.receiptUri) {
      try {
        const filename = receiptUri.split('/').pop() || `receipt-${Date.now()}.jpg`;
        const destFile = new File(Paths.document, filename);
        const srcFile = new File(receiptUri);
        await srcFile.copy(destFile);
        finalReceiptUri = destFile.uri;
      } catch (e) {
        console.warn('Failed to save receipt image', e);
      }
    }

    const loanDraft: ExpenseLoan | undefined = isLoanActive
      ? {
          direction: loanMode as 'lent' | 'borrowed',
          ...(loanDueDate.trim() ? { dueDate: loanDueDate.trim() } : {}),
          ...(editing?.loan?.settledOn ? { settledOn: editing.loan.settledOn } : {}),
        }
      : undefined;

    const draft: ExpenseDraft = {
      description: description.trim(),
      amount: parsedAmount,
      category,
      date,
      receiptUri: finalReceiptUri ?? (receiptUri ?? undefined),
      contact: contact ?? undefined,
      loan: loanDraft,
      recurrence:
        repeat && !isLoanActive
          ? { frequency: repeatFrequency, nextDueDate: repeatNextDue }
          : null,
    };

    if (editing && onSave) {
      onSave({ ...editing, ...draft });
    } else {
      onAdd(draft);
    }

    const descLower = description.trim().toLowerCase();
    const rules = settings.categorizationRules || {};
    if (rules[descLower] !== category) {
      void updateSettings({
        ...settings,
        categorizationRules: {
          ...rules,
          [descLower]: category,
        },
      });
    }

    resetForm();
    onClose();
  }, [
    description,
    amount,
    date,
    contact,
    loanMode,
    loanDueDate,
    repeat,
    repeatNextDue,
    repeatFrequency,
    receiptUri,
    category,
    editing,
    onSave,
    onAdd,
    settings,
    updateSettings,
    resetForm,
    onClose,
  ]);

  const moreSummary = useMemo(() => {
    const parts: string[] = [];
    if (contact) {
      if (loanMode === 'lent') parts.push(`Lent to ${contact.name}`);
      else if (loanMode === 'borrowed') parts.push(`Borrowed from ${contact.name}`);
      else parts.push(`With ${contact.name}`);
    }
    if (receiptUri) parts.push('Receipt');
    if (repeat && loanMode === 'none') parts.push(`Repeats ${repeatFrequency}`);
    return parts.length > 0 ? parts.join(' · ') : 'Person, loan, receipt, or repeat';
  }, [contact, loanMode, receiptUri, repeat, repeatFrequency]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.avoidingView}
      >
        <View style={[styles.modalOverlay, { backgroundColor: SCRIM_COLOR }]}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.surfaceLight }]}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {isEditing ? 'Edit Expense' : 'Add Expense'}
              </Text>
              <PressableScale
                style={styles.closeBtn}
                onPress={handleClose}
                accessibilityLabel={isEditing ? 'Close edit expense sheet' : 'Close add expense sheet'}
                accessibilityRole="button"
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <IconX size={24} color={colors.textDim} />
              </PressableScale>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
            >
              {/* Description */}
              <View style={styles.inputGroup}>
                <Text style={[styles.label, { color: colors.textMuted }]}>Description</Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.surfaceLight,
                      color: colors.text,
                      borderWidth: descError ? 1.5 : 0,
                      borderColor: descError ? colors.danger : 'transparent',
                    },
                  ]}
                  placeholder="What was it for?"
                  placeholderTextColor={colors.textDim}
                  value={description}
                  onChangeText={(text) => {
                    setDescription(text);
                    if (descError) setDescError(null);
                  }}
                  accessibilityLabel="Expense description"
                  autoFocus={!isEditing}
                />
                {descError && (
                  <Text style={[styles.errorText, { color: colors.dangerText }]}>{descError}</Text>
                )}
              </View>

              {/* Amount */}
              <View style={styles.inputGroup}>
                <Text style={[styles.label, { color: colors.textMuted }]}>Amount</Text>
                <View
                  style={[
                    styles.amountWrap,
                    {
                      backgroundColor: colors.surfaceLight,
                      borderWidth: amountError ? 1.5 : 0,
                      borderColor: amountError ? colors.danger : 'transparent',
                    },
                  ]}
                >
                  <Text style={[styles.currencyPrefix, { color: colors.textDim }]}>
                    {settings.currency}
                  </Text>
                  <TextInput
                    style={[styles.amountInput, { color: colors.text }]}
                    placeholder="0.00"
                    placeholderTextColor={colors.textDim}
                    keyboardType="decimal-pad"
                    value={amount}
                    onChangeText={(text) => {
                      setAmount(text);
                      if (amountError) setAmountError(null);
                    }}
                    accessibilityLabel={`Amount in ${settings.currency}`}
                  />
                </View>
                {amountError && (
                  <Text style={[styles.errorText, { color: colors.dangerText }]}>
                    {amountError}
                  </Text>
                )}
              </View>

              {/* Category (max 8 visible + More toggle) */}
              <View style={styles.inputGroup}>
                <Text style={[styles.label, { color: colors.textMuted }]}>Category</Text>
                <View style={styles.catGrid}>
                  {visibleCategories.map((cat) => {
                    const isSelected = category === cat;
                    const catColor = getCategoryColor(cat);
                    return (
                      <PressableScale
                        key={cat}
                        style={[
                          styles.catChip,
                          {
                            backgroundColor: isSelected ? colors.primary : colors.surfaceLight,
                            borderColor: isSelected ? colors.primary : colors.surfaceLight,
                          },
                        ]}
                        onPress={() => setCategory(cat)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: isSelected }}
                        accessibilityLabel={`Category ${cat}`}
                      >
                        <View
                          style={[
                            styles.catChipDot,
                            { backgroundColor: isSelected ? colors.onPrimary : catColor },
                          ]}
                        />
                        <Text
                          style={[
                            styles.catChipText,
                            { color: isSelected ? colors.onPrimary : colors.text },
                          ]}
                        >
                          {cat}
                        </Text>
                      </PressableScale>
                    );
                  })}

                  {(hiddenCategoryCount > 0 || (showAllCategories && categoryOptions.length > INITIAL_CATEGORY_CAP)) && (
                    <PressableScale
                      style={[
                        styles.catChip,
                        {
                          backgroundColor: 'transparent',
                          borderColor: colors.primary,
                        },
                      ]}
                      onPress={() => setShowAllCategories((v) => !v)}
                      accessibilityRole="button"
                      accessibilityLabel={
                        showAllCategories
                          ? 'Show fewer categories'
                          : `Show ${hiddenCategoryCount} more categories`
                      }
                    >
                      <Text style={[styles.catChipText, { color: colors.primary }]}>
                        {showAllCategories ? 'Show fewer' : `More (+${hiddenCategoryCount})`}
                      </Text>
                    </PressableScale>
                  )}
                </View>
              </View>

              {/* Date */}
              <View style={styles.inputGroup}>
                <Text style={[styles.label, { color: colors.textMuted }]}>Date</Text>
                <View style={styles.dateChips}>
                  {DATE_SHORTCUTS.map((shortcut) => {
                    const value = shortcut.resolve();
                    const isSelected = date === value;
                    return (
                      <PressableScale
                        key={shortcut.label}
                        style={[
                          styles.dateChip,
                          {
                            backgroundColor: isSelected ? colors.primary : colors.surfaceLight,
                            borderColor: isSelected ? colors.primary : colors.surfaceLight,
                          },
                        ]}
                        onPress={() => {
                          setDate(value);
                          setDateError(null);
                        }}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: isSelected }}
                        accessibilityLabel={`Set date to ${shortcut.label}`}
                      >
                        <Text
                          style={[
                            styles.dateChipText,
                            { color: isSelected ? colors.onPrimary : colors.textMuted },
                          ]}
                        >
                          {shortcut.label}
                        </Text>
                      </PressableScale>
                    );
                  })}
                  <PressableScale
                    style={[
                      styles.dateChip,
                      styles.pickDateBtn,
                      {
                        backgroundColor: showEntryDatePicker ? colors.primary : colors.surfaceLight,
                        borderColor: showEntryDatePicker ? colors.primary : colors.surfaceLight,
                      },
                    ]}
                    onPress={() => setShowEntryDatePicker((v) => !v)}
                    accessibilityRole="button"
                    accessibilityLabel="Pick entry date from calendar"
                  >
                    <IconCalendar
                      size={16}
                      color={showEntryDatePicker ? colors.onPrimary : colors.primary}
                      strokeWidth={2.2}
                    />
                    <Text
                      style={[
                        styles.dateChipText,
                        { color: showEntryDatePicker ? colors.onPrimary : colors.primary },
                      ]}
                    >
                      Pick date
                    </Text>
                  </PressableScale>
                </View>

                {showEntryDatePicker && (
                  <View style={[styles.pickerBox, { backgroundColor: colors.surfaceLight }]}>
                    <DateTimePicker
                      value={parseExpenseDate(baseDateYmd)}
                      mode="date"
                      display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                      onChange={handleEntryPickerChange}
                    />
                    {Platform.OS === 'ios' && (
                      <PressableScale
                        style={[styles.pickerDoneBtn, { backgroundColor: colors.primary }]}
                        onPress={() => setShowEntryDatePicker(false)}
                        accessibilityRole="button"
                        accessibilityLabel="Done picking date"
                      >
                        <Text style={[styles.pickerDoneText, { color: colors.onPrimary }]}>
                          Done
                        </Text>
                      </PressableScale>
                    )}
                  </View>
                )}

                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.surfaceLight,
                      color: colors.text,
                      borderWidth: dateError ? 1.5 : 0,
                      borderColor: dateError ? colors.danger : 'transparent',
                    },
                  ]}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={colors.textDim}
                  value={date}
                  onChangeText={handleDateChange}
                  keyboardType="numeric"
                  maxLength={10}
                  accessibilityLabel="Date in YYYY-MM-DD format"
                />
                {dateError && (
                  <Animated.Text
                    entering={rowEntering()}
                    exiting={contentExiting()}
                    style={[styles.errorText, { color: colors.dangerText }]}
                  >
                    {dateError}
                  </Animated.Text>
                )}
              </View>

              {/* More options collapsible disclosure */}
              <Animated.View layout={listLayout()} style={styles.moreSection}>
                <PressableScale
                  style={[styles.moreHeader, { backgroundColor: colors.surfaceLight }]}
                  onPress={() => setShowMoreOptions((v) => !v)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: showMoreOptions }}
                  accessibilityLabel="More options: contact, loan, receipt, or repeat"
                >
                  <View style={styles.moreHeaderCopy}>
                    <Text style={[styles.moreTitle, { color: colors.text }]}>More options</Text>
                    <Text style={[styles.moreSummary, { color: colors.textDim }]} numberOfLines={1}>
                      {moreSummary}
                    </Text>
                  </View>
                  {showMoreOptions ? (
                    <IconChevronUp size={20} color={colors.textMuted} strokeWidth={2.2} />
                  ) : (
                    <IconChevronDown size={20} color={colors.textMuted} strokeWidth={2.2} />
                  )}
                </PressableScale>

                {showMoreOptions && (
                  <Animated.View
                    entering={revealEntering()}
                    exiting={revealExiting()}
                    style={styles.moreBody}
                  >
                    {/* With (Optional) — Contact & Loan */}
                    <View style={styles.inputGroup}>
                      <Text style={[styles.label, { color: colors.textMuted }]}>
                        With (Optional)
                      </Text>

                      {!contact ? (
                        <PressableScale
                          style={[styles.contactTagBtn, { backgroundColor: colors.surfaceLight }]}
                          onPress={() => setContactPickerVisible(true)}
                          accessibilityRole="button"
                          accessibilityLabel="Tag a contact"
                        >
                          <IconUser size={18} color={colors.primary} strokeWidth={2.2} />
                          <Text style={[styles.contactTagText, { color: colors.text }]}>
                            Tag a contact
                          </Text>
                        </PressableScale>
                      ) : (
                        <View
                          style={[
                            styles.contactChipCard,
                            {
                              backgroundColor: tint(colors.primary, '14'),
                              borderColor: colors.primary,
                            },
                          ]}
                        >
                          <View style={styles.contactChipLeft}>
                            <IconUser size={18} color={colors.primary} strokeWidth={2.2} />
                            <Text
                              style={[styles.contactChipName, { color: colors.text }]}
                              numberOfLines={1}
                            >
                              {contact.name}
                            </Text>
                          </View>
                          <View style={styles.contactChipActions}>
                            <PressableScale
                              style={[styles.contactActionBtn, { backgroundColor: colors.surface }]}
                              onPress={() => setContactPickerVisible(true)}
                              accessibilityRole="button"
                              accessibilityLabel="Change contact"
                            >
                              <Text style={[styles.contactActionText, { color: colors.primary }]}>
                                Change
                              </Text>
                            </PressableScale>
                            <PressableScale
                              style={[styles.contactRemoveBtn, { backgroundColor: colors.surface }]}
                              onPress={handleClearContact}
                              accessibilityRole="button"
                              accessibilityLabel="Remove contact"
                            >
                              <IconX size={16} color={colors.dangerText} strokeWidth={2.4} />
                            </PressableScale>
                          </View>
                        </View>
                      )}

                      {contact && (
                        <Animated.View
                          entering={revealEntering()}
                          exiting={revealExiting()}
                          style={styles.loanSubBlock}
                        >
                          {repeat ? (
                            <Text style={[styles.hintText, { color: colors.textDim }]}>
                              Loans cannot repeat. Turn off &ldquo;Repeat this expense&rdquo; below to mark this entry as a loan.
                            </Text>
                          ) : (
                            <>
                              <Text style={[styles.label, { color: colors.textMuted }]}>
                                Is this a loan?
                              </Text>
                              <View style={styles.loanChipRow} accessibilityRole="radiogroup">
                                {LOAN_OPTIONS.map((opt) => {
                                  const selected = loanMode === opt.mode;
                                  return (
                                    <PressableScale
                                      key={opt.mode}
                                      style={[
                                        styles.loanChip,
                                        {
                                          backgroundColor: selected
                                            ? colors.primary
                                            : colors.surfaceLight,
                                          borderColor: selected
                                            ? colors.primary
                                            : colors.surfaceLight,
                                        },
                                      ]}
                                      onPress={() => handleLoanModeChange(opt.mode)}
                                      accessibilityRole="radio"
                                      accessibilityState={{ selected }}
                                      accessibilityLabel={opt.label}
                                    >
                                      <Text
                                        style={[
                                          styles.loanChipText,
                                          { color: selected ? colors.onPrimary : colors.textMuted },
                                        ]}
                                      >
                                        {opt.label}
                                      </Text>
                                    </PressableScale>
                                  );
                                })}
                              </View>

                              {loanMode !== 'none' && (
                                <Animated.View
                                  entering={revealEntering()}
                                  exiting={revealExiting()}
                                  style={styles.dueBlock}
                                >
                                  <Text style={[styles.label, { color: colors.textMuted }]}>
                                    Due Date (Optional)
                                  </Text>
                                  <View style={styles.dateChips}>
                                    {DUE_SHORTCUTS.map((s) => {
                                      const target = s.resolve(baseDateYmd);
                                      const selected = loanDueDate === target;
                                      return (
                                        <PressableScale
                                          key={s.label}
                                          style={[
                                            styles.dateChip,
                                            {
                                              backgroundColor: selected
                                                ? colors.primary
                                                : colors.surfaceLight,
                                              borderColor: selected
                                                ? colors.primary
                                                : colors.surfaceLight,
                                            },
                                          ]}
                                          onPress={() => {
                                            setLoanDueDate(target);
                                            setLoanDueError(null);
                                          }}
                                          accessibilityRole="radio"
                                          accessibilityState={{ selected }}
                                          accessibilityLabel={`Due in ${s.label}`}
                                        >
                                          <Text
                                            style={[
                                              styles.dateChipText,
                                              {
                                                color: selected
                                                  ? colors.onPrimary
                                                  : colors.textMuted,
                                              },
                                            ]}
                                          >
                                            {s.label}
                                          </Text>
                                        </PressableScale>
                                      );
                                    })}
                                    <PressableScale
                                      style={[
                                        styles.dateChip,
                                        styles.pickDateBtn,
                                        {
                                          backgroundColor: showDueDatePicker
                                            ? colors.primary
                                            : colors.surfaceLight,
                                          borderColor: showDueDatePicker
                                            ? colors.primary
                                            : colors.surfaceLight,
                                        },
                                      ]}
                                      onPress={() => setShowDueDatePicker((v) => !v)}
                                      accessibilityRole="button"
                                      accessibilityLabel="Pick due date from calendar"
                                    >
                                      <IconCalendar
                                        size={16}
                                        color={
                                          showDueDatePicker ? colors.onPrimary : colors.primary
                                        }
                                        strokeWidth={2.2}
                                      />
                                      <Text
                                        style={[
                                          styles.dateChipText,
                                          {
                                            color: showDueDatePicker
                                              ? colors.onPrimary
                                              : colors.primary,
                                          },
                                        ]}
                                      >
                                        Pick
                                      </Text>
                                    </PressableScale>
                                  </View>

                                  {showDueDatePicker && (
                                    <View
                                      style={[
                                        styles.pickerBox,
                                        { backgroundColor: colors.surfaceLight },
                                      ]}
                                    >
                                      <DateTimePicker
                                        value={parseExpenseDate(
                                          isCompleteDate(loanDueDate) ? loanDueDate : baseDateYmd,
                                        )}
                                        minimumDate={parseExpenseDate(baseDateYmd)}
                                        mode="date"
                                        display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                                        onChange={handleDuePickerChange}
                                      />
                                      {Platform.OS === 'ios' && (
                                        <PressableScale
                                          style={[
                                            styles.pickerDoneBtn,
                                            { backgroundColor: colors.primary },
                                          ]}
                                          onPress={() => setShowDueDatePicker(false)}
                                          accessibilityRole="button"
                                          accessibilityLabel="Done picking due date"
                                        >
                                          <Text
                                            style={[
                                              styles.pickerDoneText,
                                              { color: colors.onPrimary },
                                            ]}
                                          >
                                            Done
                                          </Text>
                                        </PressableScale>
                                      )}
                                    </View>
                                  )}

                                  <View style={styles.dueInputRow}>
                                    <TextInput
                                      style={[
                                        styles.input,
                                        styles.flexInput,
                                        {
                                          backgroundColor: colors.surfaceLight,
                                          color: colors.text,
                                          borderWidth: loanDueError ? 1.5 : 0,
                                          borderColor: loanDueError ? colors.danger : 'transparent',
                                        },
                                      ]}
                                      placeholder="YYYY-MM-DD (optional)"
                                      placeholderTextColor={colors.textDim}
                                      value={loanDueDate}
                                      onChangeText={handleLoanDueChange}
                                      keyboardType="numeric"
                                      maxLength={10}
                                      accessibilityLabel="Loan due date in YYYY-MM-DD format"
                                    />
                                    {loanDueDate.length > 0 && (
                                      <PressableScale
                                        style={[
                                          styles.clearDueBtn,
                                          { backgroundColor: colors.surfaceLight },
                                        ]}
                                        onPress={() => {
                                          setLoanDueDate('');
                                          setLoanDueError(null);
                                        }}
                                        accessibilityRole="button"
                                        accessibilityLabel="Clear due date"
                                      >
                                        <IconX size={18} color={colors.textDim} />
                                      </PressableScale>
                                    )}
                                  </View>

                                  {loanDueError && (
                                    <Text style={[styles.errorText, { color: colors.dangerText }]}>
                                      {loanDueError}
                                    </Text>
                                  )}
                                  <Text style={[styles.hintText, { color: colors.textDim }]}>
                                    Loans are tracked separately and excluded from monthly spending.
                                  </Text>
                                </Animated.View>
                              )}
                            </>
                          )}
                        </Animated.View>
                      )}
                    </View>

                    {/* Receipt Image */}
                    <View style={styles.inputGroup}>
                      <Text style={[styles.label, { color: colors.textMuted }]}>
                        Receipt Image (Optional)
                      </Text>
                      <View style={styles.receiptActions}>
                        <PressableScale
                          style={[styles.receiptBtn, { backgroundColor: colors.surfaceLight }]}
                          onPress={handleTakePhoto}
                          disabled={isPickingImage}
                          accessibilityRole="button"
                          accessibilityLabel="Take receipt photo"
                        >
                          <IconCamera size={20} color={colors.text} />
                          <Text style={[styles.receiptBtnText, { color: colors.text }]}>
                            Camera
                          </Text>
                        </PressableScale>
                        <PressableScale
                          style={[styles.receiptBtn, { backgroundColor: colors.surfaceLight }]}
                          onPress={handlePickImage}
                          disabled={isPickingImage}
                          accessibilityRole="button"
                          accessibilityLabel="Pick receipt from gallery"
                        >
                          <IconPhoto size={20} color={colors.text} />
                          <Text style={[styles.receiptBtnText, { color: colors.text }]}>
                            Gallery
                          </Text>
                        </PressableScale>
                      </View>
                      {receiptUri && (
                        <Animated.View
                          entering={rowEntering()}
                          exiting={contentExiting()}
                          style={styles.receiptAttached}
                        >
                          <Text style={[styles.receiptStatus, { color: colors.primary }]}>
                            ✓ Receipt attached
                          </Text>
                          <PressableScale
                            style={styles.receiptRemoveBtn}
                            onPress={() => setReceiptUri(null)}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            accessibilityLabel="Remove attached receipt"
                            accessibilityRole="button"
                          >
                            <IconX size={18} color={colors.dangerText} />
                          </PressableScale>
                        </Animated.View>
                      )}
                    </View>

                    {/* Repeat this expense (hidden when a loan is selected) */}
                    {loanMode !== 'none' ? (
                      <Text style={[styles.hintText, { color: colors.textDim }]}>
                        Loans never repeat — switch to &ldquo;Just tag&rdquo; to set up a recurring expense.
                      </Text>
                    ) : (
                      <View style={styles.inputGroup}>
                        <View style={styles.repeatRow}>
                          <View style={styles.repeatCopy}>
                            <Text
                              style={[styles.label, styles.repeatLabel, { color: colors.text }]}
                              nativeID="repeat-expense-label"
                            >
                              Repeat this expense
                            </Text>
                            <Text
                              style={[styles.repeatHint, { color: colors.textDim }]}
                              nativeID="repeat-expense-hint"
                            >
                              We&apos;ll remind you when it&apos;s next due.
                            </Text>
                          </View>
                          <Switch
                            value={repeat}
                            onValueChange={handleToggleRepeat}
                            trackColor={{ true: colors.primary }}
                            accessibilityRole="switch"
                            accessibilityState={{ checked: repeat }}
                            accessibilityLabel="Repeat this expense"
                            accessibilityHint="We'll remind you when it's next due"
                            accessibilityLabelledBy="repeat-expense-label"
                          />
                        </View>

                        {repeat && (
                          <Animated.View
                            entering={revealEntering()}
                            exiting={revealExiting()}
                            style={styles.repeatFields}
                          >
                            <RecurrenceFields
                              frequency={repeatFrequency}
                              onFrequencyChange={handleRepeatFrequencyChange}
                              nextDueDate={repeatNextDue}
                              onNextDueDateChange={handleRepeatDueChange}
                              dateError={repeatError}
                              idPrefix="expense-repeat"
                            />
                          </Animated.View>
                        )}
                      </View>
                    )}
                  </Animated.View>
                )}
              </Animated.View>
            </ScrollView>

            {/* Pinned footer outside ScrollView */}
            <View
              style={[
                styles.footer,
                {
                  borderTopColor: colors.surfaceLight,
                  paddingBottom: Math.max(insets.bottom, SPACING.lg),
                },
              ]}
            >
              {isEditing && onDelete && (
                <PressableScale
                  style={[
                    styles.deleteBtn,
                    {
                      backgroundColor: tint(colors.danger, '16'),
                      borderColor: colors.danger,
                    },
                  ]}
                  onPress={handleDeletePress}
                  accessibilityRole="button"
                  accessibilityLabel={editing?.loan ? 'Delete loan' : 'Delete expense'}
                >
                  <IconTrash size={18} color={colors.dangerText} strokeWidth={2.2} />
                  <Text style={[styles.deleteBtnText, { color: colors.dangerText }]}>Delete</Text>
                </PressableScale>
              )}

              <PressableScale
                style={[styles.submitButton, { backgroundColor: colors.primary }]}
                onPress={handleSubmit}
                accessibilityLabel={isEditing ? 'Save changes' : 'Add expense'}
                accessibilityRole="button"
              >
                {isEditing ? (
                  <IconCheck size={20} color={colors.onPrimary} strokeWidth={2.5} />
                ) : (
                  <IconPlus size={20} color={colors.onPrimary} strokeWidth={2.5} />
                )}
                <Text style={[styles.submitButtonText, { color: colors.onPrimary }]}>
                  {isEditing ? 'Save Changes' : 'Add Expense'}
                </Text>
              </PressableScale>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* Nested inside ExpenseForm Modal for iOS */}
      <ContactPickerSheet
        visible={contactPickerVisible}
        expenses={expenses}
        onSelect={handleSelectContact}
        onClose={() => setContactPickerVisible(false)}
      />
    </Modal>
  );
};

const styles = StyleSheet.create({
  avoidingView: {
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: RADII.xxl,
    borderTopRightRadius: RADII.xxl,
    maxHeight: '90%',
    paddingTop: SPACING.xl,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.md,
    borderBottomWidth: 1,
  },
  modalTitle: {
    ...TEXT.heading,
    flex: 1,
  },
  closeBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.xl,
    gap: SPACING.lg,
  },
  inputGroup: {
    gap: SPACING.sm,
  },
  label: {
    ...TEXT.labelSm,
    marginLeft: SPACING.xs,
  },
  input: {
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: Platform.OS === 'ios' ? SPACING.md : SPACING.sm,
    ...TEXT.body,
    minHeight: 48,
  },
  flexInput: {
    flex: 1,
  },
  amountWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADII.md,
    paddingLeft: SPACING.lg,
    paddingRight: SPACING.md,
    minHeight: 48,
  },
  currencyPrefix: {
    ...TEXT.moneyLg,
    marginRight: SPACING.xs,
  },
  amountInput: {
    flex: 1,
    ...TEXT.moneyLg,
    paddingVertical: Platform.OS === 'ios' ? SPACING.md : SPACING.sm,
  },
  errorText: {
    ...TEXT.caption,
    marginLeft: SPACING.xs,
  },
  hintText: {
    ...TEXT.caption,
    marginLeft: SPACING.xs,
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    minHeight: 44,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: SPACING.xs,
  },
  catChipDot: {
    width: 8,
    height: 8,
    borderRadius: RADII.pill,
  },
  catChipText: {
    ...TEXT.label,
  },
  dateChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  dateChip: {
    paddingHorizontal: SPACING.md,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  pickDateBtn: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
  dateChipText: {
    ...TEXT.label,
  },
  pickerBox: {
    borderRadius: RADII.md,
    padding: SPACING.sm,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  pickerDoneBtn: {
    minHeight: 44,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADII.pill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pickerDoneText: {
    ...TEXT.buttonSm,
  },
  moreSection: {
    gap: SPACING.md,
  },
  moreHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderRadius: RADII.md,
    minHeight: 56,
  },
  moreHeaderCopy: {
    flex: 1,
    gap: 2,
  },
  moreTitle: {
    ...TEXT.rowTitle,
  },
  moreSummary: {
    ...TEXT.caption,
  },
  moreBody: {
    gap: SPACING.lg,
  },
  contactTagBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: 48,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.lg,
  },
  contactTagText: {
    ...TEXT.rowTitle,
  },
  contactChipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    minHeight: 52,
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingLeft: SPACING.md,
    paddingRight: SPACING.xs,
    paddingVertical: SPACING.xs,
  },
  contactChipLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    flex: 1,
  },
  contactChipName: {
    ...TEXT.rowTitle,
    flex: 1,
  },
  contactChipActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  contactActionBtn: {
    minHeight: 44,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactActionText: {
    ...TEXT.buttonSm,
  },
  contactRemoveBtn: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loanSubBlock: {
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  loanChipRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  loanChip: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.sm,
  },
  loanChipText: {
    ...TEXT.label,
  },
  dueBlock: {
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  dueInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  clearDueBtn: {
    minWidth: 44,
    minHeight: 48,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  receiptActions: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  receiptBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    borderRadius: RADII.md,
    gap: SPACING.xs,
  },
  receiptBtnText: {
    ...TEXT.buttonSm,
  },
  receiptAttached: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.sm,
    minHeight: 44,
  },
  receiptStatus: {
    ...TEXT.label,
  },
  receiptRemoveBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  repeatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    minHeight: 48,
  },
  repeatCopy: { flex: 1, gap: 2 },
  repeatLabel: { marginBottom: 0 },
  repeatHint: { ...TEXT.caption },
  repeatFields: { marginTop: SPACING.xs },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    minHeight: 48,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  deleteBtnText: {
    ...TEXT.button,
  },
  submitButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADII.md,
    gap: SPACING.sm,
  },
  submitButtonText: {
    ...TEXT.button,
  },
});

export default React.memo(ExpenseForm);
