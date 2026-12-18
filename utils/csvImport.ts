import type { Expense } from './storage';
import { createUniqueId, MAX_EXPENSE_AMOUNT, resolveCategoryByRules } from './expenseRules';
import { toLocalISODate } from './formatDate';

export type CsvDateFormat = 'auto' | 'ymd' | 'dmy' | 'mdy';

export interface CsvColumnMapping {
  hasHeader: boolean;
  dateCol: number;
  descriptionCol: number;
  amountCol: number;
  debitCol: number | null;
  creditCol: number | null;
  categoryCol: number | null;
  dateFormat: CsvDateFormat;
}

const MONTH_NAMES: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

export function parseCsvRows(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r') {
      if (clean[i + 1] === '\n') i++;
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field !== '' || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell !== '')) rows.push(row);
  }

  return rows;
}

export function parseCsvAmount(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-' || trimmed === '--') return null;

  const isParenNegative = /^\(.*\)$/.test(trimmed);
  const hasDr = /\bdr\b/i.test(trimmed);
  const hasCr = /\bcr\b/i.test(trimmed);

  const stripped = trimmed
    .replace(/[()]/g, '')
    .replace(/\b(dr|cr|inr|usd|eur|gbp|rs\.?)\b/gi, '')
    .replace(/[₹$€£¥,\s]/g, '');

  if (!stripped || stripped === '-' || stripped === '+') return null;

  const parsed = Number(stripped);
  if (!Number.isFinite(parsed)) return null;

  let value = parsed;
  if (isParenNegative && value > 0) value = -value;
  if (hasDr && value > 0) value = -value;
  if (hasCr && value < 0) value = Math.abs(value);
  return value;
}

function makeValidDate(year: number, monthIndex: number, day: number): string | null {
  if (year < 1970 || year > 2100 || monthIndex < 0 || monthIndex > 11 || day < 1 || day > 31) {
    return null;
  }
  const d = new Date(year, monthIndex, day);
  if (d.getFullYear() !== year || d.getMonth() !== monthIndex || d.getDate() !== day) {
    return null;
  }
  return toLocalISODate(d);
}

export function parseCsvDate(raw: string, format: CsvDateFormat = 'auto'): string | null {
  const cleaned = raw.trim().replace(/\s+\d{1,2}:\d{2}(:\d{2})?(\s*[ap]m)?$/i, '').trim();
  if (!cleaned) return null;

  // ISO YYYY-MM-DD or YYYY/MM/DD
  const ymd = cleaned.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (ymd) {
    return makeValidDate(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]));
  }

  // Named month: 12 Sep 2026 or 12-Sep-2026 or Sep 12, 2026
  const dMyNamed = cleaned.match(/^(\d{1,2})[\s-]+([a-zA-Z]+)[\s,-]+(\d{2,4})$/);
  if (dMyNamed) {
    const month = MONTH_NAMES[dMyNamed[2].toLowerCase()];
    if (month !== undefined) {
      const yRaw = Number(dMyNamed[3]);
      const year = yRaw < 100 ? 2000 + yRaw : yRaw;
      return makeValidDate(year, month, Number(dMyNamed[1]));
    }
  }
  const mDyNamed = cleaned.match(/^([a-zA-Z]+)\s+(\d{1,2}),?\s+(\d{2,4})$/);
  if (mDyNamed) {
    const month = MONTH_NAMES[mDyNamed[1].toLowerCase()];
    if (month !== undefined) {
      const yRaw = Number(mDyNamed[3]);
      const year = yRaw < 100 ? 2000 + yRaw : yRaw;
      return makeValidDate(year, month, Number(mDyNamed[2]));
    }
  }

  // Slash or hyphen numeric dates: A/B/YYYY
  const slash = cleaned.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
  if (slash) {
    const a = Number(slash[1]);
    const b = Number(slash[2]);
    const yRaw = Number(slash[3]);
    const year = yRaw < 100 ? 2000 + yRaw : yRaw;

    if (format === 'ymd') return null;
    if (format === 'mdy') return makeValidDate(year, a - 1, b);
    if (format === 'dmy') return makeValidDate(year, b - 1, a);

    // Auto: disambiguate when one side > 12, default to DD/MM/YYYY if both <= 12
    if (a > 12) return makeValidDate(year, b - 1, a);
    if (b > 12) return makeValidDate(year, a - 1, b);
    return makeValidDate(year, b - 1, a);
  }

  return null;
}

export function detectCsvMapping(rows: string[][]): CsvColumnMapping {
  if (rows.length === 0) {
    return {
      hasHeader: true,
      dateCol: 0,
      descriptionCol: 1,
      amountCol: 2,
      debitCol: null,
      creditCol: null,
      categoryCol: null,
      dateFormat: 'auto',
    };
  }

  const first = rows[0].map((c) => c.toLowerCase());
  const looksLikeHeader = first.some((cell) =>
    /(date|posted|description|narration|merchant|particulars|memo|details|amount|debit|credit|withdrawal|deposit|category)/i.test(
      cell,
    ),
  );

  const findCol = (pattern: RegExp): number => first.findIndex((c) => pattern.test(c));

  let dateCol = looksLikeHeader ? findCol(/date|posted|txn/) : -1;
  let descriptionCol = looksLikeHeader
    ? findCol(/desc|narration|merchant|particulars|memo|payee|details|name/)
    : -1;
  let debitColNum = looksLikeHeader ? findCol(/debit|withdrawal|outflow|spent/) : -1;
  let creditColNum = looksLikeHeader ? findCol(/credit|deposit|inflow/) : -1;
  let amountCol = looksLikeHeader ? findCol(/^amount$|value|amt|total/) : -1;
  let categoryColNum = looksLikeHeader ? findCol(/category|tag|group/) : -1;

  const colCount = rows[0].length;
  if (dateCol === -1) dateCol = 0;
  if (descriptionCol === -1) descriptionCol = colCount > 1 ? 1 : 0;
  if (amountCol === -1 && debitColNum === -1) {
    amountCol = colCount > 2 ? 2 : colCount - 1;
  }
  if (amountCol === -1 && debitColNum !== -1) {
    amountCol = debitColNum;
  }

  // Detect MDY vs DMY from sample values if unambiguous
  const dataRows = looksLikeHeader ? rows.slice(1, 25) : rows.slice(0, 25);
  let detectedDateFormat: CsvDateFormat = 'auto';
  for (const r of dataRows) {
    const raw = (r[dateCol] ?? '').trim();
    const m = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
    if (m) {
      const a = Number(m[1]);
      const b = Number(m[2]);
      if (a <= 12 && b > 12) {
        detectedDateFormat = 'mdy';
        break;
      }
      if (a > 12 && b <= 12) {
        detectedDateFormat = 'dmy';
        break;
      }
    }
  }

  return {
    hasHeader: looksLikeHeader,
    dateCol,
    descriptionCol,
    amountCol,
    debitCol: debitColNum >= 0 ? debitColNum : null,
    creditCol: creditColNum >= 0 ? creditColNum : null,
    categoryCol: categoryColNum >= 0 ? categoryColNum : null,
    dateFormat: detectedDateFormat,
  };
}

export interface CsvBuildResult {
  expenses: Expense[];
  skippedRows: number;
  skippedCreditRows: number;
}

export function buildExpensesFromCsv(params: {
  rows: string[][];
  mapping: CsvColumnMapping;
  rules?: Record<string, string>;
  categories: string[];
  defaultCategory: string;
}): CsvBuildResult {
  const { rows, mapping, rules, categories, defaultCategory } = params;
  const dataRows = mapping.hasHeader ? rows.slice(1) : rows;
  const expenses: Expense[] = [];
  let skippedRows = 0;
  let skippedCreditRows = 0;

  // Determine whether single-column signed amounts use negative values for expenses (bank statement convention)
  const usesSignedConvention =
    mapping.debitCol === null &&
    dataRows.some((r) => {
      const n = parseCsvAmount(r[mapping.amountCol] ?? '');
      return n !== null && n < 0;
    });

  for (const row of dataRows) {
    const rawDate = row[mapping.dateCol] ?? '';
    const date = parseCsvDate(rawDate, mapping.dateFormat);
    if (!date) {
      skippedRows++;
      continue;
    }

    const rawDesc = (row[mapping.descriptionCol] ?? '').trim();
    if (!rawDesc) {
      skippedRows++;
      continue;
    }

    let finalAmount: number | null = null;

    if (mapping.debitCol !== null) {
      const debitVal = parseCsvAmount(row[mapping.debitCol] ?? '');
      const creditVal =
        mapping.creditCol !== null ? parseCsvAmount(row[mapping.creditCol] ?? '') : null;

      if (debitVal !== null && Math.abs(debitVal) > 0) {
        finalAmount = Math.abs(debitVal);
      } else if (creditVal !== null && Math.abs(creditVal) > 0) {
        skippedCreditRows++;
        continue;
      } else {
        skippedRows++;
        continue;
      }
    } else {
      const rawAmt = parseCsvAmount(row[mapping.amountCol] ?? '');
      if (rawAmt === null || rawAmt === 0) {
        skippedRows++;
        continue;
      }
      if (usesSignedConvention) {
        if (rawAmt > 0) {
          skippedCreditRows++;
          continue;
        }
        finalAmount = Math.abs(rawAmt);
      } else {
        if (rawAmt < 0) {
          skippedCreditRows++;
          continue;
        }
        finalAmount = rawAmt;
      }
    }

    if (!Number.isFinite(finalAmount) || finalAmount <= 0 || finalAmount > MAX_EXPENSE_AMOUNT) {
      skippedRows++;
      continue;
    }

    const csvCat =
      mapping.categoryCol !== null ? (row[mapping.categoryCol] ?? '').trim() : '';
    const matchedCsvCat = csvCat
      ? categories.find((c) => c.toLowerCase() === csvCat.toLowerCase())
      : undefined;
    const category =
      matchedCsvCat ??
      resolveCategoryByRules(rawDesc, rules, categories, defaultCategory);

    expenses.push({
      id: createUniqueId('csv'),
      description: rawDesc,
      amount: Math.round(finalAmount * 100) / 100,
      category,
      date,
    });
  }

  return { expenses, skippedRows, skippedCreditRows };
}
