import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import type { Expense, Settings, RecurringExpense } from './storage';
import { parseExpenseDate, toLocalISODate } from './formatDate';
import {
  buildExpensesPdfHtml,
  readExpensesFromJson,
  type ExpenseExportFile,
  type ExportedSettings,
  type ImportedBackup,
} from './expenseTransferPure';

export { buildExpensesPdfHtml, readExpensesFromJson, type ExportedSettings, type ImportedBackup };

/**
 * 2 added the settings block. Version 1 files still import — they simply bring
 * no settings, and any category named by their expenses is recovered from the
 * expenses themselves on the way in.
 */
const EXPORT_VERSION = 2;

const sanitizeFilePart = (value: string) =>
  value.replace(/[^a-z0-9-]/gi, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').toLowerCase();

const getExportName = (extension: 'json' | 'pdf' | 'csv') => {
  const date = toLocalISODate(new Date());
  return `expense-export-${sanitizeFilePart(date)}.${extension}`;
};

const assertCanShare = async () => {
  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error('Sharing is not available on this device.');
  }
};

export const exportExpensesAsJson = async (
  expenses: Expense[],
  recurringExpenses: RecurringExpense[] = [],
  settings?: Settings,
) => {
  await assertCanShare();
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

  const exportFile = new File(Paths.cache, getExportName('json'));
  if (exportFile.exists) {
    exportFile.delete();
  }
  exportFile.create({ overwrite: true });
  exportFile.write(JSON.stringify(file, null, 2));

  await Sharing.shareAsync(exportFile.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Export expenses as JSON',
  });
};

const csvCell = (value: string | number): string => {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export const exportExpensesAsCsv = async (expenses: Expense[]) => {
  await assertCanShare();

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

  const exportFile = new File(Paths.cache, getExportName('csv'));
  if (exportFile.exists) {
    exportFile.delete();
  }
  exportFile.create({ overwrite: true });
  exportFile.write(csv);

  await Sharing.shareAsync(exportFile.uri, {
    mimeType: 'text/csv',
    dialogTitle: 'Export expenses as CSV',
  });
};

export const exportExpensesAsPdf = async (
  expenses: Expense[],
  settings: Settings,
  scopeLabel?: string,
) => {
  await assertCanShare();
  const { uri } = await Print.printToFileAsync({
    html: buildExpensesPdfHtml(expenses, settings, scopeLabel),
    base64: false,
  });

  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    dialogTitle: 'Export expenses as PDF',
    UTI: 'com.adobe.pdf',
  });
};

export const pickExpensesJson = async (): Promise<ImportedBackup | null> => {
  const result = await DocumentPicker.getDocumentAsync({
    type: 'application/json',
    copyToCacheDirectory: true,
  });

  if (result.canceled) {
    return null;
  }

  const asset = result.assets[0];
  const contents = await new File(asset.uri).text();

  return readExpensesFromJson(contents);
};

export const pickCsvFile = async (): Promise<{ filename: string; content: string } | null> => {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['text/csv', 'text/comma-separated-values', 'text/plain'],
    copyToCacheDirectory: true,
  });

  if (result.canceled) {
    return null;
  }

  const asset = result.assets[0];
  const content = await new File(asset.uri).text();
  return { filename: asset.name ?? 'import.csv', content };
};
