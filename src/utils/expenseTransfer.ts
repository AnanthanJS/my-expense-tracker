import type { Expense, Settings, RecurringExpense } from './storage';
import { formatDate, parseExpenseDate, toLocalISODate } from './formatDate';
import type { Frequency } from './recurrence';
import { createUniqueId, normalizeExpenseRecord } from './expenseRules';

export type ExportedSettings = Pick<
  Settings,
  | 'categories'
  | 'categoryBudgets'
  | 'categoryGroups'
  | 'currency'
  | 'income'
  | 'budget'
  | 'savingsGoal'
  | 'theme'
  | 'categorizationRules'
>;

interface ExpenseExportFile {
  app: 'my-expense-tracker';
  version: number;
  exportedAt: string;
  settings?: ExportedSettings;
  expenses: Expense[];
  recurringExpenses?: RecurringExpense[];
}

export interface ImportedBackup {
  expenses: Expense[];
  recurringExpenses: RecurringExpense[];
  settings?: ExportedSettings;
}

const EXPORT_VERSION = 2;

const sanitizeFilePart = (value: string) =>
  value.replace(/[^a-z0-9-]/gi, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').toLowerCase();

const getExportName = (extension: 'json' | 'pdf' | 'csv') => {
  const date = toLocalISODate(new Date());
  return `expense-export-${sanitizeFilePart(date)}.${extension}`;
};

const triggerDownload = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const normalizeRecurring = (value: unknown): RecurringExpense | null => {
  if (!value || typeof value !== 'object') return null;
  const c = value as Partial<RecurringExpense>;
  if (!c.description || !c.category || !c.frequency || !c.nextDueDate) return null;
  const amt = Number(c.amount);
  return {
    id: typeof c.id === 'string' && c.id ? c.id : createUniqueId('rec'),
    description: c.description,
    amount: Number.isFinite(amt) && amt >= 0 ? amt : 0,
    category: c.category,
    frequency: c.frequency as Frequency,
    nextDueDate: c.nextDueDate,
    isVariableAmount: Boolean(c.isVariableAmount),
  };
};

const normalizeSettings = (value: unknown): ExportedSettings | undefined => {
  if (!value || typeof value !== 'object') return undefined;
  const c = value as Partial<ExportedSettings>;
  const out: ExportedSettings = {} as ExportedSettings;

  if (Array.isArray(c.categories)) {
    const names = c.categories
      .filter((n): n is string => typeof n === 'string')
      .map((n) => n.trim())
      .filter(Boolean);
    if (names.length > 0) out.categories = Array.from(new Set(names));
  }

  const numberMap = (m: unknown): Record<string, number> | undefined => {
    if (!m || typeof m !== 'object') return undefined;
    const entries = Object.entries(m as Record<string, unknown>)
      .map(([k, v]) => [k, Number(v)] as const)
      .filter(([, v]) => Number.isFinite(v) && v > 0);
    return entries.length > 0 ? Object.fromEntries(entries) : undefined;
  };

  const stringMap = (m: unknown): Record<string, string> | undefined => {
    if (!m || typeof m !== 'object') return undefined;
    const entries = Object.entries(m as Record<string, unknown>)
      .filter(([, v]) => typeof v === 'string' && v);
    return entries.length > 0 ? (Object.fromEntries(entries) as Record<string, string>) : undefined;
  };

  const budgets = numberMap(c.categoryBudgets);
  if (budgets) out.categoryBudgets = budgets;

  const groups = stringMap(c.categoryGroups);
  if (groups) out.categoryGroups = groups;

  const rules = stringMap(c.categorizationRules);
  if (rules) out.categorizationRules = rules;

  if (typeof c.currency === 'string' && c.currency) out.currency = c.currency;
  if (typeof c.income === 'string' && c.income) out.income = c.income;
  if (typeof c.budget === 'string' && c.budget) out.budget = c.budget;
  if (typeof c.savingsGoal === 'string') out.savingsGoal = c.savingsGoal;
  if (c.theme === 'system' || c.theme === 'light' || c.theme === 'dark') out.theme = c.theme;

  return Object.keys(out).length > 0 ? out : undefined;
};

export const readExpensesFromJson = (contents: string): ImportedBackup => {
  const parsed = JSON.parse(contents) as unknown;
  let sourceExpenses: unknown[] | null = null;
  let sourceRecurring: unknown[] | null = null;
  let settings: ExportedSettings | undefined;

  if (Array.isArray(parsed)) {
    sourceExpenses = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const file = parsed as ExpenseExportFile;
    sourceExpenses = Array.isArray(file.expenses) ? file.expenses : null;
    sourceRecurring = Array.isArray(file.recurringExpenses) ? file.recurringExpenses : null;
    settings = normalizeSettings(file.settings);
  }

  if (!sourceExpenses) {
    throw new Error('This file does not contain an expenses array.');
  }

  const expenses = sourceExpenses
    .map(normalizeExpenseRecord)
    .filter((expense): expense is Expense => Boolean(expense));
  const recurringExpenses = sourceRecurring
    ? sourceRecurring.map(normalizeRecurring).filter((r): r is RecurringExpense => Boolean(r))
    : [];

  if (expenses.length === 0 && recurringExpenses.length === 0) {
    throw new Error('No valid expenses or recurring expenses were found in this file.');
  }

  return { expenses, recurringExpenses, settings };
};

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

export const buildExpensesPdfHtml = (expenses: Expense[], settings: Settings, scopeLabel?: string) => {
  const spendExpenses = expenses.filter((e) => !e.loan);
  const total = spendExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  const loanCount = expenses.length - spendExpenses.length;
  const generatedAt = new Date().toLocaleString();
  const rows = expenses.map((expense) => {
    const contactSuffix = expense.contact
      ? ` <span class="sub">(${expense.loan ? (expense.loan.direction === 'lent' ? 'Lent to ' : 'Borrowed from ') : 'With '}${escapeHtml(expense.contact.name)})</span>`
      : '';
    return `
    <tr>
      <td>${escapeHtml(formatDate(expense.date))}</td>
      <td>${escapeHtml(expense.description)}${contactSuffix}</td>
      <td>${escapeHtml(expense.category)}</td>
      <td class="amount">${escapeHtml(settings.currency)}${expense.amount.toFixed(2)}</td>
    </tr>
  `;
  }).join('');

  return `
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: Arial, sans-serif; color: #0f172a; padding: 24px; }
          h1 { font-size: 24px; margin: 0 0 4px; }
          .meta { color: #64748b; font-size: 12px; margin-bottom: 24px; }
          .summary { background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 10px; padding: 14px; margin-bottom: 18px; }
          .summary strong { font-size: 18px; color: #2563eb; }
          .sub { color: #64748b; font-size: 11px; }
          table { width: 100%; border-collapse: collapse; }
          th { text-align: left; font-size: 11px; letter-spacing: 0.8px; color: #475569; border-bottom: 1px solid #cbd5e1; padding: 10px 8px; }
          td { font-size: 12px; border-bottom: 1px solid #e2e8f0; padding: 10px 8px; }
          .amount { text-align: right; font-weight: 700; }
        </style>
      </head>
      <body>
        <h1>Expense Export${scopeLabel ? ` — ${escapeHtml(scopeLabel)}` : ''}</h1>
        <div class="meta">Generated ${escapeHtml(generatedAt)}</div>
        <div class="summary">
          <div>${spendExpenses.length} spend entr${spendExpenses.length === 1 ? 'y' : 'ies'}${loanCount > 0 ? ` · ${loanCount} loan${loanCount === 1 ? '' : 's'} excluded from spend total` : ''}</div>
          <strong>${escapeHtml(settings.currency)}${total.toFixed(2)}</strong>
        </div>
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Description</th>
              <th>Category</th>
              <th class="amount">Amount</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </body>
    </html>
  `;
};

export const exportExpensesAsJson = async (
  expenses: Expense[],
  recurringExpenses: RecurringExpense[] = [],
  settings?: Settings,
) => {
  const sanitizedExpenses = expenses.map((e) => {
    const { receiptUri, ...rest } = e;
    return {
      ...rest,
      hasReceipt: !!receiptUri,
    } as unknown as Expense;
  });

  const file: ExpenseExportFile = {
    app: 'my-expense-tracker',
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    settings: settings && {
      categories: settings.categories,
      categoryBudgets: settings.categoryBudgets,
      categoryGroups: settings.categoryGroups,
      currency: settings.currency,
      income: settings.income,
      budget: settings.budget,
      savingsGoal: settings.savingsGoal,
      theme: settings.theme,
      categorizationRules: settings.categorizationRules,
    },
    expenses: sanitizedExpenses,
    recurringExpenses,
  };

  const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
  triggerDownload(blob, getExportName('json'));
};

const csvCell = (value: string | number): string => {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export const exportExpensesAsCsv = async (expenses: Expense[]) => {
  const header = ['Date', 'Description', 'Category', 'Amount', 'Contact', 'Loan', 'Due date', 'Settled on'];
  const rows = [...expenses]
    .sort((a, b) => parseExpenseDate(a.date).getTime() - parseExpenseDate(b.date).getTime())
    .map((e) => [
      e.date.split('T')[0],
      e.description,
      e.category,
      e.amount.toFixed(2),
      e.contact?.name ?? '',
      e.loan?.direction ?? '',
      e.loan?.dueDate ?? '',
      e.loan?.settledOn ?? '',
    ]);

  const csv = '\uFEFF' + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  triggerDownload(blob, getExportName('csv'));
};

export const exportExpensesAsPdf = async (
  expenses: Expense[],
  settings: Settings,
  scopeLabel?: string,
) => {
  const html = buildExpensesPdfHtml(expenses, settings, scopeLabel);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        setTimeout(() => {
          document.body.removeChild(iframe);
        }, 1000);
      }
    }, 100);
  }
};

export const pickExpensesJson = (): Promise<ImportedBackup | null> => {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,text/plain,.json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      try {
        const contents = await file.text();
        resolve(readExpensesFromJson(contents));
      } catch (err) {
        reject(err);
      }
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
};

export const pickCsvFile = (): Promise<{ filename: string; content: string } | null> => {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'text/csv,.csv,text/plain';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      try {
        const content = await file.text();
        resolve({ filename: file.name, content });
      } catch (err) {
        reject(err);
      }
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
};
