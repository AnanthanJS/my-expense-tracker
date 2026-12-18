import React, { useState, useMemo } from 'react';
import { IconX, IconFileSpreadsheet, IconCheck } from '@tabler/icons-react';
import { SCRIM_COLOR, tint } from '../constants/theme';
import { useAppTheme } from '../hooks/useAppTheme';
import { useSheetDrag } from '../hooks/useMotion';
import { formatCurrency } from '../utils/formatCurrency';
import { dedupeExpensesForImport } from '../utils/expenseRules';
import {
  parseCsvRows,
  detectCsvMapping,
  buildExpensesFromCsv,
} from '../utils/csvImport';
import type { CsvColumnMapping, CsvDateFormat } from '../utils/csvImport';
import { pickCsvFile } from '../utils/expenseTransfer';
import type { Expense, Settings } from '../utils/storage';
import ModalPortal from './ModalPortal';

interface CsvImportSheetProps {
  visible: boolean;
  existingExpenses: Expense[];
  settings: Settings;
  onImport: (expenses: Expense[]) => Promise<void>;
  onClose: () => void;
}

const CsvImportSheet: React.FC<CsvImportSheetProps> = ({
  visible,
  existingExpenses,
  settings,
  onImport,
  onClose,
}) => {
  const { colors, glass } = useAppTheme();
  const { dragHandlers, sheetDragStyle } = useSheetDrag(onClose);
  const [filename, setFilename] = useState('');
  const [rawText, setRawText] = useState('');
  const [mapping, setMapping] = useState<CsvColumnMapping | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const rows = useMemo(() => (rawText ? parseCsvRows(rawText) : []), [rawText]);

  const loadCsvText = (name: string, text: string) => {
    setError(null);
    const parsed = parseCsvRows(text);
    if (parsed.length === 0) {
      setError('No rows found in this CSV.');
      setRawText('');
      setMapping(null);
      return;
    }
    setFilename(name);
    setRawText(text);
    setMapping(detectCsvMapping(parsed));
  };

  const handlePickFile = async () => {
    setError(null);
    try {
      const file = await pickCsvFile();
      if (!file) return;
      loadCsvText(file.filename, file.content);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to read CSV file.');
    }
  };

  const buildResult = useMemo(() => {
    if (!mapping || rows.length === 0) return null;
    return buildExpensesFromCsv({
      rows,
      mapping,
      rules: settings.categorizationRules,
      categories: settings.categories,
      defaultCategory: settings.categories.includes('Other')
        ? 'Other'
        : settings.categories[0] || 'Other',
    });
  }, [mapping, rows, settings.categorizationRules, settings.categories]);

  const dedupePreview = useMemo(() => {
    if (!buildResult) return null;
    return dedupeExpensesForImport(buildResult.expenses, existingExpenses, 'merge');
  }, [buildResult, existingExpenses]);

  if (!visible) return null;

  const colCount = rows[0]?.length ?? 0;
  const colOptions = Array.from({ length: colCount }, (_, idx) => {
    const headerLabel = mapping?.hasHeader && rows[0]?.[idx] ? rows[0][idx] : `Col ${idx + 1}`;
    return { idx, label: `${idx + 1}: ${headerLabel}` };
  });

  const handleConfirm = async () => {
    if (!buildResult || buildResult.expenses.length === 0) return;
    setImporting(true);
    try {
      await onImport(buildResult.expenses);
      setRawText('');
      setFilename('');
      setMapping(null);
      onClose();
    } finally {
      setImporting(false);
    }
  };

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-6 animate-scrim-in"
      style={{ backgroundColor: SCRIM_COLOR }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Import Bank CSV"
        className="w-full max-w-[540px] max-h-[88vh] flex flex-col rounded-t-[28px] sm:rounded-[28px] overflow-hidden pb-6 animate-sheet-up"
        style={{
          backgroundColor: colors.surface,
          boxShadow: glass.shadowLg,
          ...sheetDragStyle,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          {...dragHandlers}
          className="flex flex-col pt-3 pb-3.5 px-6 border-b shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
          style={{
            backgroundColor: glass.floating,
            borderColor: glass.border,
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
          }}
        >
          <div
            className="w-11 h-[5px] rounded-full self-center mb-3"
            style={{ backgroundColor: colors.surfaceLight }}
          />
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[20px] font-semibold m-0" style={{ color: colors.text }}>
              Import Bank CSV
            </h2>
            <button
              type="button"
              onClick={onClose}
              onPointerDown={(e) => e.stopPropagation()}
              aria-label="Close CSV import"
              className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center cursor-pointer pressable-scale"
            >
              <IconX size={22} color={colors.textDim} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 pt-4 flex flex-col gap-4">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void handlePickFile()}
              className="flex-1 min-h-[48px] rounded-[14px] flex items-center justify-center gap-2 text-[15px] font-semibold cursor-pointer pressable-scale"
              style={{ backgroundColor: tint(colors.primary, '18'), color: colors.primary }}
            >
              <IconFileSpreadsheet size={18} stroke={2} />
              <span>{filename ? `Selected: ${filename}` : 'Choose CSV file'}</span>
            </button>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="csv-paste-area" className="text-[12px] font-medium" style={{ color: colors.textMuted }}>
              Or paste bank statement CSV rows
            </label>
            <textarea
              id="csv-paste-area"
              rows={3}
              value={rawText}
              onChange={(e) => {
                const v = e.target.value;
                setRawText(v);
                const parsed = parseCsvRows(v);
                if (parsed.length > 0) {
                  setMapping(detectCsvMapping(parsed));
                  setError(null);
                } else {
                  setMapping(null);
                }
              }}
              placeholder="Date,Description,Amount&#10;2026-09-10,Coffee Shop,-120.00"
              className="w-full rounded-[14px] p-3 text-[12px] font-mono outline-none resize-y"
              style={{ backgroundColor: colors.surfaceLight, color: colors.text }}
            />
          </div>

          {error && (
            <p className="text-[12px] m-0" style={{ color: colors.dangerText }}>
              {error}
            </p>
          )}

          {mapping && colCount > 0 && (
            <>
              <div
                className="rounded-[16px] border p-4 flex flex-col gap-3"
                style={{ backgroundColor: colors.surfaceLight, borderColor: glass.border }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold" style={{ color: colors.text }}>
                    Column mapping
                  </span>
                  <label className="flex items-center gap-2 min-h-[44px] text-[12px] cursor-pointer" style={{ color: colors.textMuted }}>
                    <input
                      type="checkbox"
                      checked={mapping.hasHeader}
                      onChange={(e) => setMapping({ ...mapping, hasHeader: e.target.checked })}
                    />
                    <span>First row is header</span>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-[12px]" style={{ color: colors.textDim }}>Date column</label>
                    <select
                      value={mapping.dateCol}
                      onChange={(e) => setMapping({ ...mapping, dateCol: Number(e.target.value) })}
                      className="rounded-[10px] px-3 min-h-[44px] text-[12px] outline-none"
                      style={{ backgroundColor: colors.surface, color: colors.text }}
                    >
                      {colOptions.map((o) => (
                        <option key={o.idx} value={o.idx}>{o.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-[12px]" style={{ color: colors.textDim }}>Description column</label>
                    <select
                      value={mapping.descriptionCol}
                      onChange={(e) => setMapping({ ...mapping, descriptionCol: Number(e.target.value) })}
                      className="rounded-[10px] px-3 min-h-[44px] text-[12px] outline-none"
                      style={{ backgroundColor: colors.surface, color: colors.text }}
                    >
                      {colOptions.map((o) => (
                        <option key={o.idx} value={o.idx}>{o.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-[12px]" style={{ color: colors.textDim }}>
                      {mapping.debitCol !== null ? 'Debit / Withdrawal col' : 'Amount column'}
                    </label>
                    <select
                      value={mapping.debitCol ?? mapping.amountCol}
                      onChange={(e) => {
                        const col = Number(e.target.value);
                        setMapping(
                          mapping.debitCol !== null
                            ? { ...mapping, debitCol: col, amountCol: col }
                            : { ...mapping, amountCol: col },
                        );
                      }}
                      className="rounded-[10px] px-3 min-h-[44px] text-[12px] outline-none"
                      style={{ backgroundColor: colors.surface, color: colors.text }}
                    >
                      {colOptions.map((o) => (
                        <option key={o.idx} value={o.idx}>{o.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-[12px]" style={{ color: colors.textDim }}>Date format</label>
                    <select
                      value={mapping.dateFormat}
                      onChange={(e) =>
                        setMapping({ ...mapping, dateFormat: e.target.value as CsvDateFormat })
                      }
                      className="rounded-[10px] px-3 min-h-[44px] text-[12px] outline-none"
                      style={{ backgroundColor: colors.surface, color: colors.text }}
                    >
                      <option value="auto">Auto detect</option>
                      <option value="dmy">DD/MM/YYYY</option>
                      <option value="mdy">MM/DD/YYYY</option>
                      <option value="ymd">YYYY-MM-DD</option>
                    </select>
                  </div>
                </div>
              </div>

              {buildResult && dedupePreview && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-[12px] px-1">
                    <span className="font-semibold" style={{ color: colors.text }}>
                      {dedupePreview.addedCount} new · {dedupePreview.skippedCount} duplicate{dedupePreview.skippedCount === 1 ? '' : 's'} skipped
                    </span>
                    {(buildResult.skippedRows > 0 || buildResult.skippedCreditRows > 0) && (
                      <span style={{ color: colors.textDim }}>
                        {buildResult.skippedCreditRows > 0 ? `${buildResult.skippedCreditRows} credits` : ''}
                        {buildResult.skippedCreditRows > 0 && buildResult.skippedRows > 0 ? ' · ' : ''}
                        {buildResult.skippedRows > 0 ? `${buildResult.skippedRows} invalid` : ''}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col gap-2">
                    {buildResult.expenses.slice(0, 5).map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-[12px] border"
                        style={{ backgroundColor: colors.surface, borderColor: glass.border }}
                      >
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium truncate m-0" style={{ color: colors.text }}>
                            {item.description}
                          </p>
                          <p className="text-[12px] m-0" style={{ color: colors.textDim }}>
                            {item.date} · {item.category}
                          </p>
                        </div>
                        <span className="text-[13px] font-semibold tabular-nums shrink-0" style={{ color: colors.text }}>
                          {formatCurrency(item.amount, settings.currency)}
                        </span>
                      </div>
                    ))}
                    {buildResult.expenses.length > 5 && (
                      <p className="text-[12px] text-center m-0" style={{ color: colors.textDim }}>
                        +{buildResult.expenses.length - 5} more rows
                      </p>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="px-6 pt-4 shrink-0">
          <button
            type="button"
            disabled={!dedupePreview || dedupePreview.addedCount === 0 || importing}
            onClick={() => void handleConfirm()}
            className={`w-full min-h-[50px] rounded-[14px] flex items-center justify-center gap-2 text-[15px] font-semibold transition-transform ${
              !dedupePreview || dedupePreview.addedCount === 0 || importing
                ? 'opacity-45 cursor-not-allowed'
                : 'cursor-pointer pressable-scale'
            }`}
            style={{
              background: glass.primaryGradient,
              color: colors.onPrimary,
              boxShadow:
                !dedupePreview || dedupePreview.addedCount === 0 || importing ? undefined : glass.shadowMd,
            }}
          >
            <IconCheck size={18} stroke={2.4} />
            <span>
              {dedupePreview && dedupePreview.addedCount > 0
                ? `Import ${dedupePreview.addedCount} expense${dedupePreview.addedCount === 1 ? '' : 's'}`
                : 'No new expenses to import'}
            </span>
          </button>
        </div>
      </div>
      </div>
    </ModalPortal>
  );
};

export default React.memo(CsvImportSheet);
