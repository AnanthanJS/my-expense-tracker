import React, { createContext, useContext, useReducer, useEffect, useCallback, useRef } from 'react';
import type { ReactNode } from 'react';
import { AppState as RNAppState } from 'react-native';
import {
  defaultSettings,
  loadExpenses,
  saveExpenses,
  loadSettings,
  saveSettings,
  loadRecurringExpenses,
  saveRecurringExpenses,
  clearAllData,
} from '../utils/storage';
import type { Expense, Settings, RecurringExpense } from '../utils/storage';
import type { ExportedSettings, ImportedBackup } from '../utils/expenseTransfer';
import type { Frequency } from '../utils/recurrence';
import { parseExpenseDate, toLocalISODate } from '../utils/formatDate';
import {
  createUniqueId,
  dedupeExpensesForImport,
  dedupeRecurringForImport,
  remapRulesForCategory,
  resolveCategoryByRules,
} from '../utils/expenseRules';
import { triggerHaptic } from '../hooks/useMotion';
import { syncAllWidgets } from '../widgets/widgetSync';

/** What the repeat toggle on an expense form hands back. */
export interface RecurrenceInput {
  frequency: Frequency;
  nextDueDate: string;
}

/**
 * Tone of a feedback message, mapped straight onto a toast variant.
 */
export type FeedbackTone = 'success' | 'warning' | 'destructive' | 'error';

interface AppState {
  expenses: Expense[];
  recurringExpenses: RecurringExpense[];
  settings: Settings;
  selectedDate: Date;
  isLoading: boolean;
  feedback: {
    message: string;
    visible: boolean;
    type: FeedbackTone;
    onUndo?: () => void;
  };
}

type AppAction =
  | { type: 'SET_INITIAL_DATA'; expenses: Expense[]; settings: Settings; recurringExpenses: RecurringExpense[] }
  | { type: 'SET_SELECTED_DATE'; date: Date }
  | { type: 'SET_EXPENSES'; expenses: Expense[] }
  | { type: 'SET_RECURRING_EXPENSES'; recurringExpenses: RecurringExpense[] }
  | { type: 'SET_ALL_DATA'; expenses: Expense[]; recurringExpenses: RecurringExpense[]; settings: Settings }
  | { type: 'SET_LOAN_SETTLED'; id: string; settledOn?: string }
  | { type: 'UPDATE_SETTINGS'; settings: Settings }
  | { type: 'SET_LOADING'; isLoading: boolean }
  | { type: 'SHOW_FEEDBACK'; message: string; feedbackType: FeedbackTone; onUndo?: () => void }
  | { type: 'HIDE_FEEDBACK' }
  | { type: 'ERASE_ALL' };

const sortExpensesDesc = (list: Expense[]): Expense[] =>
  [...list].sort((a, b) => parseExpenseDate(b.date).getTime() - parseExpenseDate(a.date).getTime());

/**
 * Pure reducer — no storage side effects inside the reducer.
 * All AsyncStorage writes are awaited inside async action creators before dispatch.
 */
function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'SET_INITIAL_DATA':
      return {
        ...state,
        expenses: sortExpensesDesc(action.expenses),
        recurringExpenses: action.recurringExpenses,
        settings: action.settings,
        isLoading: false,
      };
    case 'SET_SELECTED_DATE':
      return { ...state, selectedDate: action.date };
    case 'SET_EXPENSES':
      return { ...state, expenses: action.expenses };
    case 'SET_RECURRING_EXPENSES':
      return { ...state, recurringExpenses: action.recurringExpenses };
    case 'SET_ALL_DATA':
      return {
        ...state,
        expenses: action.expenses,
        recurringExpenses: action.recurringExpenses,
        settings: action.settings,
      };
    case 'SET_LOAN_SETTLED':
      return {
        ...state,
        expenses: state.expenses.map((e) => {
          if (e.id !== action.id || !e.loan) return e;
          const nextLoan = { ...e.loan };
          if (action.settledOn) {
            nextLoan.settledOn = action.settledOn;
          } else {
            delete nextLoan.settledOn;
          }
          return { ...e, loan: nextLoan };
        }),
      };
    case 'UPDATE_SETTINGS':
      return { ...state, settings: action.settings };
    case 'ERASE_ALL':
      return {
        ...state,
        expenses: [],
        recurringExpenses: [],
        settings: { ...defaultSettings, hasSeenOnboarding: true },
      };
    case 'SET_LOADING':
      return { ...state, isLoading: action.isLoading };
    case 'SHOW_FEEDBACK':
      return {
        ...state,
        feedback: {
          message: action.message,
          visible: true,
          type: action.feedbackType,
          onUndo: action.onUndo,
        },
      };
    case 'HIDE_FEEDBACK':
      return { ...state, feedback: { ...state.feedback, visible: false } };
    default:
      return state;
  }
}

function buildImportSettings(
  currentSettings: Settings,
  updatedExpenses: Expense[],
  updatedRecurring: RecurringExpense[],
  incoming: ExportedSettings | undefined,
  mode: 'merge' | 'replace',
): Settings {
  const namedCategories = new Set<string>();
  updatedExpenses.forEach((e) => {
    if (e.category) namedCategories.add(e.category);
  });
  updatedRecurring.forEach((r) => {
    if (r.category) namedCategories.add(r.category);
  });

  const isReplace = mode === 'replace';
  const mergedCategories = Array.from(
    new Set([
      ...(isReplace && incoming?.categories ? incoming.categories : currentSettings.categories),
      ...(!isReplace && incoming?.categories ? incoming.categories : []),
      ...namedCategories,
    ]),
  );

  const fillMap = <T,>(
    mine: Record<string, T> | undefined,
    theirs: Record<string, T> | undefined,
  ) => {
    if (!theirs) return mine;
    return isReplace ? theirs : { ...theirs, ...mine };
  };

  return {
    ...currentSettings,
    categories: mergedCategories,
    categoryBudgets: fillMap(currentSettings.categoryBudgets, incoming?.categoryBudgets),
    categoryGroups: fillMap(currentSettings.categoryGroups, incoming?.categoryGroups),
    categorizationRules: fillMap(currentSettings.categorizationRules, incoming?.categorizationRules),
    ...(isReplace && incoming
      ? {
          currency: incoming.currency ?? currentSettings.currency,
          income: incoming.income ?? currentSettings.income,
          budget: incoming.budget ?? currentSettings.budget,
          savingsGoal: incoming.savingsGoal ?? currentSettings.savingsGoal,
          theme: incoming.theme ?? currentSettings.theme,
        }
      : {}),
  };
}

interface AppContextType extends AppState {
  setSelectedDate: (date: Date) => void;
  addExpense: (expense: Omit<Expense, 'id'>) => Promise<void>;
  editExpense: (expense: Expense) => Promise<void>;
  recategoriseExpenses: (from: string, to: string) => Promise<void>;
  recategoriseExpensesBulk: (ids: string[], toCategory: string) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  deleteExpensesBulk: (ids: string[]) => Promise<void>;
  settleLoan: (id: string) => Promise<void>;
  reopenLoan: (id: string) => Promise<void>;
  saveExpenseWithRecurrence: (
    expense: Omit<Expense, 'id'> | Expense,
    recurrence: RecurrenceInput | null,
  ) => Promise<void>;
  addRecurringExpense: (expense: Omit<RecurringExpense, 'id'>) => Promise<void>;
  editRecurringExpense: (expense: RecurringExpense) => Promise<void>;
  deleteRecurringExpense: (id: string) => Promise<void>;
  importExpenses: (
    data: ImportedBackup,
    mode: 'merge' | 'replace',
  ) => Promise<{ addedCount: number; skippedCount: number }>;
  applyCategorizationRulesToExpenses: (rules: Record<string, string>) => Promise<number>;
  updateSettings: (settings: Settings, options?: { silent?: boolean }) => Promise<void>;
  showFeedback: (message: string, type?: FeedbackTone, onUndo?: () => void) => void;
  hideFeedback: () => void;
  eraseAllData: () => Promise<void>;
  completeOnboarding: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

/**
 * Non-throwing accessor for components outside the provider (splash, error boundary).
 */
export const useAppOptional = () => useContext(AppContext);

const initialState: AppState = {
  expenses: [],
  recurringExpenses: [],
  settings: defaultSettings,
  selectedDate: new Date(),
  isLoading: true,
  feedback: { message: '', visible: false, type: 'success' },
};

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(appReducer, initialState);

  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    async function prepare() {
      try {
        const [loadedExpenses, loadedSettings, loadedRecurring] = await Promise.all([
          loadExpenses(),
          loadSettings(),
          loadRecurringExpenses(),
        ]);
        dispatch({
          type: 'SET_INITIAL_DATA',
          expenses: loadedExpenses,
          recurringExpenses: loadedRecurring,
          settings: loadedSettings,
        });
      } catch (e) {
        console.warn('Failed to load data', e);
        dispatch({
          type: 'SHOW_FEEDBACK',
          message: 'Failed to load your data.',
          feedbackType: 'error',
        });
        dispatch({ type: 'SET_LOADING', isLoading: false });
      }
    }
    void prepare();
  }, []);

  useEffect(() => {
    if (state.isLoading) return;
    void syncAllWidgets(state.expenses, state.recurringExpenses, state.settings);
  }, [state.isLoading, state.expenses, state.recurringExpenses, state.settings]);

  useEffect(() => {
    if (state.isLoading) return;
    const sub = RNAppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') return;
      void Promise.all([loadExpenses(), loadRecurringExpenses()])
        .then(([freshExpenses, freshRecurring]) => {
          const sortedFresh = sortExpensesDesc(freshExpenses);
          if (JSON.stringify(sortedFresh) !== JSON.stringify(stateRef.current.expenses)) {
            dispatch({ type: 'SET_EXPENSES', expenses: sortedFresh });
          }
          if (
            JSON.stringify(freshRecurring) !== JSON.stringify(stateRef.current.recurringExpenses)
          ) {
            dispatch({ type: 'SET_RECURRING_EXPENSES', recurringExpenses: freshRecurring });
          }
        })
        .catch(() => {
          // Keep current in-memory state if reload fails
        });
    });
    return () => sub.remove();
  }, [state.isLoading]);

  const showFeedback = useCallback(
    (message: string, type: FeedbackTone = 'success', onUndo?: () => void) => {
      dispatch({ type: 'SHOW_FEEDBACK', message, feedbackType: type, onUndo });
    },
    [],
  );

  const hideFeedback = useCallback(() => {
    dispatch({ type: 'HIDE_FEEDBACK' });
  }, []);

  const setSelectedDate = useCallback((date: Date) => {
    dispatch({ type: 'SET_SELECTED_DATE', date });
  }, []);

  const addExpense = useCallback(
    async (newExp: Omit<Expense, 'id'>) => {
      try {
        const expense: Expense = { ...newExp, id: createUniqueId('exp') };
        const updated = sortExpensesDesc([expense, ...stateRef.current.expenses]);
        await saveExpenses(updated);
        dispatch({ type: 'SET_EXPENSES', expenses: updated });
        triggerHaptic('light');
        showFeedback('Expense added successfully!');
      } catch {
        showFeedback('Failed to save expense. Storage may be full.', 'error');
      }
    },
    [showFeedback],
  );

  const editExpense = useCallback(
    async (expense: Expense) => {
      try {
        const updated = sortExpensesDesc(
          stateRef.current.expenses.map((e) => (e.id === expense.id ? expense : e)),
        );
        await saveExpenses(updated);
        dispatch({ type: 'SET_EXPENSES', expenses: updated });
        showFeedback('Expense updated.');
      } catch {
        showFeedback('Failed to update expense.', 'error');
      }
    },
    [showFeedback],
  );

  const recategoriseExpenses = useCallback(
    async (from: string, to: string) => {
      if (from === to) return;
      try {
        const curExpenses = stateRef.current.expenses;
        const curRecurring = stateRef.current.recurringExpenses;
        const curSettings = stateRef.current.settings;

        const updatedExpenses = curExpenses.map((e) =>
          e.category === from ? { ...e, category: to } : e,
        );
        const updatedRecurring = curRecurring.map((r) =>
          r.category === from ? { ...r, category: to } : r,
        );
        const remappedRules = remapRulesForCategory(curSettings.categorizationRules, from, to);
        const updatedSettings =
          remappedRules !== curSettings.categorizationRules
            ? { ...curSettings, categorizationRules: remappedRules }
            : curSettings;

        await Promise.all([
          saveExpenses(updatedExpenses),
          ...(updatedRecurring.some((r, i) => r !== curRecurring[i])
            ? [saveRecurringExpenses(updatedRecurring)]
            : []),
          ...(updatedSettings !== curSettings ? [saveSettings(updatedSettings)] : []),
        ]);

        dispatch({
          type: 'SET_ALL_DATA',
          expenses: updatedExpenses,
          recurringExpenses: updatedRecurring,
          settings: updatedSettings,
        });
      } catch {
        showFeedback('Failed to update categories.', 'error');
      }
    },
    [showFeedback],
  );

  const recategoriseExpensesBulk = useCallback(
    async (ids: string[], toCategory: string) => {
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      const previous = stateRef.current.expenses;
      const updated = previous.map((e) =>
        idSet.has(e.id) ? { ...e, category: toCategory } : e,
      );
      try {
        await saveExpenses(updated);
        dispatch({ type: 'SET_EXPENSES', expenses: updated });
        showFeedback(
          `Moved ${ids.length} item${ids.length === 1 ? '' : 's'} to ${toCategory}`,
          'success',
          async () => {
            try {
              await saveExpenses(previous);
              dispatch({ type: 'SET_EXPENSES', expenses: previous });
            } catch {
              showFeedback('Failed to undo move.', 'error');
            }
          },
        );
      } catch {
        showFeedback('Failed to update selected expenses.', 'error');
      }
    },
    [showFeedback],
  );

  const deleteExpense = useCallback(
    async (id: string) => {
      const removed = stateRef.current.expenses.find((e) => e.id === id);
      if (!removed) return;
      const updated = stateRef.current.expenses.filter((e) => e.id !== id);
      try {
        await saveExpenses(updated);
        dispatch({ type: 'SET_EXPENSES', expenses: updated });
        triggerHaptic('warning');
        showFeedback(
          removed.loan ? 'Loan deleted.' : 'Expense deleted.',
          'destructive',
          async () => {
            const restored = sortExpensesDesc([removed, ...stateRef.current.expenses]);
            try {
              await saveExpenses(restored);
              dispatch({ type: 'SET_EXPENSES', expenses: restored });
            } catch {
              showFeedback('Failed to restore item.', 'error');
            }
          },
        );
      } catch {
        showFeedback('Failed to delete expense.', 'error');
      }
    },
    [showFeedback],
  );

  const deleteExpensesBulk = useCallback(
    async (ids: string[]) => {
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      const removedItems = stateRef.current.expenses.filter((e) => idSet.has(e.id));
      if (removedItems.length === 0) return;
      const updated = stateRef.current.expenses.filter((e) => !idSet.has(e.id));
      try {
        await saveExpenses(updated);
        dispatch({ type: 'SET_EXPENSES', expenses: updated });
        triggerHaptic('warning');
        showFeedback(
          `Deleted ${removedItems.length} item${removedItems.length === 1 ? '' : 's'}.`,
          'destructive',
          async () => {
            const existingIds = new Set(stateRef.current.expenses.map((e) => e.id));
            const restored = sortExpensesDesc([
              ...removedItems.filter((item) => !existingIds.has(item.id)),
              ...stateRef.current.expenses,
            ]);
            try {
              await saveExpenses(restored);
              dispatch({ type: 'SET_EXPENSES', expenses: restored });
            } catch {
              showFeedback('Failed to restore items.', 'error');
            }
          },
        );
      } catch {
        showFeedback('Failed to delete selected items.', 'error');
      }
    },
    [showFeedback],
  );

  const settleLoan = useCallback(
    async (id: string) => {
      const target = stateRef.current.expenses.find((e) => e.id === id);
      if (!target || !target.loan) return;
      const settledOn = toLocalISODate(new Date());
      const updated = stateRef.current.expenses.map((e) =>
        e.id === id && e.loan ? { ...e, loan: { ...e.loan, settledOn } } : e,
      );
      try {
        await saveExpenses(updated);
        dispatch({ type: 'SET_LOAN_SETTLED', id, settledOn });
        triggerHaptic('success');
        const contactName = target.contact?.name ?? 'contact';
        showFeedback(
          target.loan.direction === 'lent'
            ? `Got it back from ${contactName}`
            : `Paid back ${contactName}`,
          'success',
          async () => {
            const reopened = stateRef.current.expenses.map((e) => {
              if (e.id !== id || !e.loan) return e;
              const nextLoan = { ...e.loan };
              delete nextLoan.settledOn;
              return { ...e, loan: nextLoan };
            });
            try {
              await saveExpenses(reopened);
              dispatch({ type: 'SET_LOAN_SETTLED', id, settledOn: undefined });
            } catch {
              showFeedback('Failed to undo settle.', 'error');
            }
          },
        );
      } catch {
        showFeedback('Failed to settle loan.', 'error');
      }
    },
    [showFeedback],
  );

  const reopenLoan = useCallback(
    async (id: string) => {
      const target = stateRef.current.expenses.find((e) => e.id === id);
      if (!target || !target.loan) return;
      const previousSettledOn = target.loan.settledOn;
      const updated = stateRef.current.expenses.map((e) => {
        if (e.id !== id || !e.loan) return e;
        const nextLoan = { ...e.loan };
        delete nextLoan.settledOn;
        return { ...e, loan: nextLoan };
      });
      try {
        await saveExpenses(updated);
        dispatch({ type: 'SET_LOAN_SETTLED', id, settledOn: undefined });
        showFeedback(
          'Marked loan open again',
          'warning',
          previousSettledOn
            ? async () => {
                const resettled = stateRef.current.expenses.map((e) =>
                  e.id === id && e.loan
                    ? { ...e, loan: { ...e.loan, settledOn: previousSettledOn } }
                    : e,
                );
                try {
                  await saveExpenses(resettled);
                  dispatch({ type: 'SET_LOAN_SETTLED', id, settledOn: previousSettledOn });
                } catch {
                  showFeedback('Failed to undo reopen.', 'error');
                }
              }
            : undefined,
        );
      } catch {
        showFeedback('Failed to reopen loan.', 'error');
      }
    },
    [showFeedback],
  );

  const saveExpenseWithRecurrence = useCallback(
    async (expense: Omit<Expense, 'id'> | Expense, recurrence: RecurrenceInput | null) => {
      try {
        const existingId = 'id' in expense ? expense.id : undefined;
        const previousRuleId = 'recurringId' in expense ? expense.recurringId : undefined;
        const expenseId = existingId ?? createUniqueId('exp');
        // Loans never repeat
        const effectiveRecurrence = expense.loan ? null : recurrence;
        const ruleId = effectiveRecurrence
          ? previousRuleId ?? createUniqueId('rec')
          : undefined;

        const saved: Expense = {
          ...expense,
          id: expenseId,
          recurringId: ruleId,
        };

        const rule: RecurringExpense | null =
          effectiveRecurrence && ruleId
            ? {
                id: ruleId,
                description: saved.description,
                amount: saved.amount,
                category: saved.category,
                frequency: effectiveRecurrence.frequency,
                nextDueDate: effectiveRecurrence.nextDueDate,
                isVariableAmount: false,
                sourceExpenseId: expenseId,
              }
            : null;

        const isExisting = stateRef.current.expenses.some((e) => e.id === saved.id);
        const updatedExpenses = sortExpensesDesc(
          isExisting
            ? stateRef.current.expenses.map((e) => (e.id === saved.id ? saved : e))
            : [saved, ...stateRef.current.expenses],
        );

        let updatedRecurring = stateRef.current.recurringExpenses;
        const removedRuleId = !effectiveRecurrence && previousRuleId ? previousRuleId : undefined;
        if (removedRuleId) {
          updatedRecurring = updatedRecurring.filter((r) => r.id !== removedRuleId);
        }
        if (rule) {
          updatedRecurring = updatedRecurring.some((r) => r.id === rule.id)
            ? updatedRecurring.map((r) => (r.id === rule.id ? rule : r))
            : [...updatedRecurring, rule];
        }

        await saveExpenses(updatedExpenses);
        if (updatedRecurring !== stateRef.current.recurringExpenses) {
          await saveRecurringExpenses(updatedRecurring);
        }

        dispatch({
          type: 'SET_ALL_DATA',
          expenses: updatedExpenses,
          recurringExpenses: updatedRecurring,
          settings: stateRef.current.settings,
        });
        triggerHaptic('light');
      } catch {
        showFeedback('Failed to save expense.', 'error');
        throw new Error('save-failed');
      }
    },
    [showFeedback],
  );

  const addRecurringExpense = useCallback(
    async (newExp: Omit<RecurringExpense, 'id'>) => {
      try {
        const recurringExpense: RecurringExpense = { ...newExp, id: createUniqueId('rec') };
        const updated = [...stateRef.current.recurringExpenses, recurringExpense];
        await saveRecurringExpenses(updated);
        dispatch({ type: 'SET_RECURRING_EXPENSES', recurringExpenses: updated });
        showFeedback('Recurring bill added');
      } catch {
        showFeedback('Failed to add recurring bill.', 'error');
      }
    },
    [showFeedback],
  );

  const editRecurringExpense = useCallback(
    async (recurringExpense: RecurringExpense) => {
      try {
        const updated = stateRef.current.recurringExpenses.map((e) =>
          e.id === recurringExpense.id ? recurringExpense : e,
        );
        await saveRecurringExpenses(updated);
        dispatch({ type: 'SET_RECURRING_EXPENSES', recurringExpenses: updated });
      } catch {
        showFeedback('Failed to edit recurring bill.', 'error');
      }
    },
    [showFeedback],
  );

  const deleteRecurringExpense = useCallback(
    async (id: string) => {
      const removed = stateRef.current.recurringExpenses.find((e) => e.id === id);
      if (!removed) return;
      const updated = stateRef.current.recurringExpenses.filter((e) => e.id !== id);
      try {
        await saveRecurringExpenses(updated);
        dispatch({ type: 'SET_RECURRING_EXPENSES', recurringExpenses: updated });
        triggerHaptic('warning');
        showFeedback(
          'Recurring bill deleted.',
          'destructive',
          async () => {
            const restored = [...stateRef.current.recurringExpenses, removed];
            try {
              await saveRecurringExpenses(restored);
              dispatch({ type: 'SET_RECURRING_EXPENSES', recurringExpenses: restored });
            } catch {
              showFeedback('Failed to restore recurring bill.', 'error');
            }
          },
        );
      } catch {
        showFeedback('Failed to delete recurring bill.', 'error');
      }
    },
    [showFeedback],
  );

  const importExpenses = useCallback(
    async (data: ImportedBackup, mode: 'merge' | 'replace') => {
      try {
        const {
          expenses: mergedExpenses,
          addedCount,
          skippedCount,
        } = dedupeExpensesForImport(data.expenses, stateRef.current.expenses, mode);

        let updatedRecurring = stateRef.current.recurringExpenses;
        if (data.recurringExpenses && data.recurringExpenses.length > 0) {
          updatedRecurring = dedupeRecurringForImport(
            data.recurringExpenses,
            stateRef.current.recurringExpenses,
            mode,
          );
        } else if (mode === 'replace') {
          updatedRecurring = [];
        }

        const updatedSettings = buildImportSettings(
          stateRef.current.settings,
          mergedExpenses,
          updatedRecurring,
          data.settings,
          mode,
        );

        await Promise.all([
          saveExpenses(mergedExpenses),
          saveRecurringExpenses(updatedRecurring),
          saveSettings(updatedSettings),
        ]);

        dispatch({
          type: 'SET_ALL_DATA',
          expenses: mergedExpenses,
          recurringExpenses: updatedRecurring,
          settings: updatedSettings,
        });

        const msg =
          skippedCount > 0
            ? `${addedCount} imported · ${skippedCount} duplicate${skippedCount === 1 ? '' : 's'} skipped`
            : `${addedCount} expense${addedCount === 1 ? '' : 's'} imported.`;
        showFeedback(msg, addedCount === 0 && skippedCount > 0 ? 'warning' : 'success');
        return { addedCount, skippedCount };
      } catch {
        showFeedback('Failed to import expenses.', 'error');
        return { addedCount: 0, skippedCount: 0 };
      }
    },
    [showFeedback],
  );

  const applyCategorizationRulesToExpenses = useCallback(
    async (rules: Record<string, string>) => {
      const categories = stateRef.current.settings.categories;
      let changed = 0;
      const updated = stateRef.current.expenses.map((e) => {
        const nextCat = resolveCategoryByRules(e.description, rules, categories, e.category);
        if (nextCat !== e.category) {
          changed++;
          return { ...e, category: nextCat };
        }
        return e;
      });
      if (changed > 0) {
        try {
          await saveExpenses(updated);
          dispatch({ type: 'SET_EXPENSES', expenses: updated });
          showFeedback(`Updated ${changed} expense${changed === 1 ? '' : 's'}.`);
        } catch {
          showFeedback('Failed to apply categorization rules.', 'error');
          return 0;
        }
      } else {
        showFeedback('All existing expenses already match your rules.');
      }
      return changed;
    },
    [showFeedback],
  );

  const updateSettings = useCallback(
    async (newSettings: Settings, options?: { silent?: boolean }) => {
      try {
        await saveSettings(newSettings);
        dispatch({ type: 'UPDATE_SETTINGS', settings: newSettings });
        if (!options?.silent) {
          showFeedback('Settings saved!');
        }
      } catch {
        showFeedback('Failed to save settings.', 'error');
      }
    },
    [showFeedback],
  );

  const eraseAllData = useCallback(async () => {
    try {
      await clearAllData();
      dispatch({ type: 'ERASE_ALL' });
      showFeedback('All data erased.', 'destructive');
    } catch {
      showFeedback('Failed to clear stored data.', 'error');
    }
  }, [showFeedback]);

  const completeOnboarding = useCallback(async () => {
    const newSettings = { ...stateRef.current.settings, hasSeenOnboarding: true };
    try {
      await saveSettings(newSettings);
      dispatch({ type: 'UPDATE_SETTINGS', settings: newSettings });
    } catch {
      dispatch({ type: 'UPDATE_SETTINGS', settings: newSettings });
    }
  }, []);

  return (
    <AppContext.Provider
      value={{
        ...state,
        setSelectedDate,
        addExpense,
        editExpense,
        recategoriseExpenses,
        recategoriseExpensesBulk,
        deleteExpense,
        deleteExpensesBulk,
        settleLoan,
        reopenLoan,
        saveExpenseWithRecurrence,
        addRecurringExpense,
        editRecurringExpense,
        deleteRecurringExpense,
        importExpenses,
        applyCategorizationRulesToExpenses,
        updateSettings,
        showFeedback,
        hideFeedback,
        eraseAllData,
        completeOnboarding,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
