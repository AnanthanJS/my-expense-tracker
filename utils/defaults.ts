import type { Frequency } from './recurrence';
import type { ExpenseContact, ExpenseLoan } from './loans';

export interface Expense {
  id: string;
  description: string;
  amount: number;
  category: string;
  date: string;
  receiptUri?: string;
  recurringId?: string;
  contact?: ExpenseContact;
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
