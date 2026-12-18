import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  defaultCategories,
  defaultSettings,
  type Expense,
  type RecurringExpense,
  type Settings,
  type ThemePreference,
} from './defaults';
import { normalizeExpenseRecord, parseNonNegativeMoney } from './expenseRules';

export {
  defaultCategories,
  defaultSettings,
  type Expense,
  type RecurringExpense,
  type Settings,
  type ThemePreference,
};

const EXPENSES_KEY = '@expenses_v1';
const SETTINGS_KEY = '@settings_v1';
const RECURRING_EXPENSES_KEY = '@recurring_expenses_v1';
const SCHEMA_VERSION_KEY = '@schema_version';

/**
 * Current shape of everything under the keys above.
 *
 * 1 — the original records.
 * 2 — Expense.recurringId and RecurringExpense.sourceExpenseId, both optional.
 * 3 — optional Expense.contact and Expense.loan fields (loans & contact tags).
 *
 * The keys themselves stay on their _v1 names deliberately: renaming them
 * would orphan every existing install's data. The version is tracked
 * separately so a migration can be told apart from a first run.
 */
export const SCHEMA_VERSION = 3;

/** Records the version once the data has been read successfully. */
const stampSchemaVersion = async (): Promise<void> => {
  try {
    const stored = await AsyncStorage.getItem(SCHEMA_VERSION_KEY);
    if (stored !== String(SCHEMA_VERSION)) {
      await AsyncStorage.setItem(SCHEMA_VERSION_KEY, String(SCHEMA_VERSION));
    }
  } catch {
    // A version stamp that fails to write costs nothing: the migration is a
    // no-op either way, and it will be retried on the next launch.
  }
};

const isValidStoredRecurring = (item: unknown): item is RecurringExpense => {
  if (!item || typeof item !== 'object') return false;
  const r = item as Partial<RecurringExpense>;
  if (typeof r.id !== 'string' || !r.id) return false;
  if (typeof r.description !== 'string' || !r.description.trim()) return false;
  if (typeof r.category !== 'string' || !r.category.trim()) return false;
  if (typeof r.frequency !== 'string' || !r.frequency) return false;
  if (typeof r.nextDueDate !== 'string' || !r.nextDueDate) return false;
  if (typeof r.amount !== 'number' || !Number.isFinite(r.amount) || r.amount < 0) return false;
  return true;
};

export const loadExpenses = async (): Promise<Expense[]> => {
  const jsonValue = await AsyncStorage.getItem(EXPENSES_KEY);
  if (jsonValue == null) return [];
  const parsed = JSON.parse(jsonValue) as unknown;
  if (!Array.isArray(parsed)) {
    throw new Error('Stored expenses data is not a valid list.');
  }
  void stampSchemaVersion();
  return parsed
    .map(normalizeExpenseRecord)
    .filter((expense): expense is Expense => Boolean(expense));
};

export const loadRecurringExpenses = async (): Promise<RecurringExpense[]> => {
  const jsonValue = await AsyncStorage.getItem(RECURRING_EXPENSES_KEY);
  if (jsonValue == null) return [];
  const parsed = JSON.parse(jsonValue) as unknown;
  if (!Array.isArray(parsed)) {
    throw new Error('Stored recurring bills data is not a valid list.');
  }
  return parsed.filter(isValidStoredRecurring);
};

export const saveExpenses = async (expenses: Expense[]): Promise<void> => {
  const jsonValue = JSON.stringify(expenses);
  await AsyncStorage.setItem(EXPENSES_KEY, jsonValue);
};

export const saveRecurringExpenses = async (recurringExpenses: RecurringExpense[]): Promise<void> => {
  const jsonValue = JSON.stringify(recurringExpenses);
  await AsyncStorage.setItem(RECURRING_EXPENSES_KEY, jsonValue);
};

export const loadSettings = async (): Promise<Settings> => {
  try {
    const jsonValue = await AsyncStorage.getItem(SETTINGS_KEY);
    if (jsonValue == null) return defaultSettings;
    const settings = JSON.parse(jsonValue) as Partial<Settings>;
    if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
      return defaultSettings;
    }
    const validIncome =
      typeof settings.income === 'string' && parseNonNegativeMoney(settings.income) !== null
        ? settings.income
        : defaultSettings.income;
    const validBudget =
      typeof settings.budget === 'string' && parseNonNegativeMoney(settings.budget) !== null
        ? settings.budget
        : defaultSettings.budget;
    const validSavingsGoal =
      typeof settings.savingsGoal === 'string' &&
      parseNonNegativeMoney(settings.savingsGoal) !== null
        ? settings.savingsGoal
        : defaultSettings.savingsGoal;
    return {
      ...defaultSettings,
      ...settings,
      income: validIncome,
      budget: validBudget,
      savingsGoal: validSavingsGoal,
      categories:
        Array.isArray(settings.categories) && settings.categories.length > 0
          ? settings.categories
          : defaultCategories,
    };
  } catch (e) {
    console.error('Error loading settings', e);
    return defaultSettings;
  }
};

export const saveSettings = async (settings: Settings): Promise<void> => {
  const jsonValue = JSON.stringify(settings);
  await AsyncStorage.setItem(SETTINGS_KEY, jsonValue);
};

/**
 * Removes every key this app owns. Used by "Erase all data", which is a
 * factory reset rather than a data-only clear — a wipe that kept your budget
 * and categories would not be the promise the button makes.
 */
export const clearAllData = async (): Promise<void> => {
  await AsyncStorage.multiRemove([
    EXPENSES_KEY,
    SETTINGS_KEY,
    RECURRING_EXPENSES_KEY,
    SCHEMA_VERSION_KEY,
  ]);
};

export const getMonthName = (date: Date): string => {
  return date.toLocaleString('default', { month: 'long', year: 'numeric' });
};
