import type { Frequency } from './recurrence';
import type { ExpenseContact, ExpenseLoan } from './loans';
import { normalizeExpenseRecord, parseNonNegativeMoney } from './expenseRules';

export interface Expense {
  id: string;
  description: string;
  amount: number;
  category: string;
  date: string;
  receiptUri?: string;
  recurringId?: string;
  /** Snapshot of tagged contact (name is displayed; id is device-only handle) */
  contact?: ExpenseContact;
  /** Optional loan tracking metadata; requires contact */
  loan?: ExpenseLoan;
}

export interface RecurringExpense {
  id: string;
  description: string;
  amount: number;
  category: string;
  frequency: Frequency;
  nextDueDate: string;
  isVariableAmount: boolean;
  sourceExpenseId?: string;
}

export type ThemePreference = 'system' | 'light' | 'dark';

export interface Settings {
  income: string;
  budget: string;
  savingsGoal?: string;
  currency: string;
  theme?: ThemePreference;
  hasSeenOnboarding: boolean;
  categories: string[];
  categoryBudgets?: Record<string, number>;
  categoryGroups?: Record<string, string>;
  lastBackupAt?: string;
  categorizationRules?: Record<string, string>;
}

export const defaultCategories = [
  'Food',
  'Transport',
  'Shopping',
  'Bills',
  'Entertainment',
  'Health',
  'Other',
];

export const defaultSettings: Settings = {
  income: '5000',
  budget: '2000',
  savingsGoal: '',
  currency: '₹',
  theme: 'system',
  hasSeenOnboarding: false,
  categories: defaultCategories,
};

const EXPENSES_KEY = '@expenses_v1';
const SETTINGS_KEY = '@settings_v1';
const RECURRING_EXPENSES_KEY = '@recurring_expenses_v1';
const SCHEMA_VERSION_KEY = '@schema_version';

/**
 * Schema v3: adds optional Expense.contact and Expense.loan fields.
 * Storage keys remain unchanged for backward compatibility.
 */
export const SCHEMA_VERSION = 3;

const stampSchemaVersion = (): void => {
  try {
    const stored = localStorage.getItem(SCHEMA_VERSION_KEY);
    if (stored !== String(SCHEMA_VERSION)) {
      localStorage.setItem(SCHEMA_VERSION_KEY, String(SCHEMA_VERSION));
    }
  } catch {
    // Ignore storage quota / private mode issues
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
  const jsonValue = localStorage.getItem(EXPENSES_KEY);
  if (jsonValue == null) return [];
  const parsed = JSON.parse(jsonValue) as unknown;
  if (!Array.isArray(parsed)) {
    throw new Error('Stored expenses data is not a valid list.');
  }
  stampSchemaVersion();
  return parsed
    .map(normalizeExpenseRecord)
    .filter((expense): expense is Expense => Boolean(expense));
};

export const loadRecurringExpenses = async (): Promise<RecurringExpense[]> => {
  const jsonValue = localStorage.getItem(RECURRING_EXPENSES_KEY);
  if (jsonValue == null) return [];
  const parsed = JSON.parse(jsonValue) as unknown;
  if (!Array.isArray(parsed)) {
    throw new Error('Stored recurring bills data is not a valid list.');
  }
  return parsed.filter(isValidStoredRecurring);
};

export const saveExpenses = async (expenses: Expense[]): Promise<void> => {
  localStorage.setItem(EXPENSES_KEY, JSON.stringify(expenses));
};

export const saveRecurringExpenses = async (recurringExpenses: RecurringExpense[]): Promise<void> => {
  localStorage.setItem(RECURRING_EXPENSES_KEY, JSON.stringify(recurringExpenses));
};

export const loadSettings = async (): Promise<Settings> => {
  try {
    const jsonValue = localStorage.getItem(SETTINGS_KEY);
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
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
};

export const clearAllData = async (): Promise<void> => {
  localStorage.removeItem(EXPENSES_KEY);
  localStorage.removeItem(SETTINGS_KEY);
  localStorage.removeItem(RECURRING_EXPENSES_KEY);
  localStorage.removeItem(SCHEMA_VERSION_KEY);
};

export const getMonthName = (date: Date): string => {
  return date.toLocaleString('default', { month: 'long', year: 'numeric' });
};
