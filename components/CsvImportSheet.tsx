import React, { useMemo, useState } from 'react';
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { IconCheck, IconFileSpreadsheet, IconX } from '@tabler/icons-react-native';
import { ELEVATION, GLASS, RADII, SCRIM_COLOR, SPACING, TEXT, tint } from '../constants/theme';
import { useAppTheme } from '../hooks/useAppTheme';
import { useApp } from '../context/AppContext';
import {
  buildExpensesFromCsv,
  detectCsvMapping,
  parseCsvRows,
  type CsvColumnMapping,
  type CsvDateFormat,
} from '../utils/csvImport';
import { dedupeExpensesForImport } from '../utils/expenseRules';
import { formatCurrency } from '../utils/formatCurrency';
import { pickCsvFile } from '../utils/expenseTransfer';
import type { Expense } from '../utils/storage';
import PressableScale from './PressableScale';

interface CsvImportSheetProps {
  visible: boolean;
  onClose: () => void;
  onImported: (expenses: Expense[]) => Promise<void>;
}

const DATE_FORMATS: { value: CsvDateFormat; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'dmy', label: 'DD/MM' },
  { value: 'mdy', label: 'MM/DD' },
  { value: 'ymd', label: 'YYYY-MM-DD' },
];

const CsvImportSheet: React.FC<CsvImportSheetProps> = ({ visible, onClose, onImported }) => {
  const { colors, isDark } = useAppTheme();
  const glass = isDark ? GLASS.dark : GLASS.light;
  const { expenses: existingExpenses, settings, showFeedback } = useApp();

  const [rawText, setRawText] = useState('');
  const [filename, setFilename] = useState<string | null>(null);
  const [mapping, setMapping] = useState<CsvColumnMapping | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const rows = useMemo(() => (rawText ? parseCsvRows(rawText) : []), [rawText]);
  const colCount = rows[0]?.length ?? 0;

  const colOptions = useMemo(() => {
    const header = rows[0] ?? [];
    return Array.from({ length: colCount }, (_, idx) => ({
      idx,
      label: mapping?.hasHeader && header[idx] ? `${idx + 1}: ${header[idx]}` : `Col ${idx + 1}`,
    }));
  }, [rows, colCount, mapping?.hasHeader]);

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
  }, [rows, mapping, settings.categories, settings.categorizationRules]);

  const dedupePreview = useMemo(() => {
    if (!buildResult) return null;
    return dedupeExpensesForImport(buildResult.expenses, existingExpenses, 'merge');
  }, [buildResult, existingExpenses]);

  const handlePickFile = async () => {
    try {
      const picked = await pickCsvFile();
      if (!picked) return;
      setFilename(picked.filename);
      setRawText(picked.content);
      const parsed = parseCsvRows(picked.content);
      if (parsed.length === 0) {
        setError('This CSV file appears to be empty.');
        setMapping(null);
        return;
      }
      setError(null);
      setMapping(detectCsvMapping(parsed));
    } catch (e) {
      setError(`Could not read CSV file: ${e instanceof Error ? e.message : 'Unknown error'}`);
    }
  };

  const handleResetAndClose = () => {
    setRawText('');
    setFilename(null);
    setMapping(null);
    setError(null);
    onClose();
  };

  const handleConfirm = async () => {
    if (!buildResult || buildResult.expenses.length === 0) {
      showFeedback('No valid debit/expense rows found to import.', 'error');
      return;
    }
    setImporting(true);
    try {
      await onImported(buildResult.expenses);
      handleResetAndClose();
    } finally {
      setImporting(false);
    }
  };

  const cycleColumn = (currentIdx: number) => (colCount > 0 ? (currentIdx + 1) % colCount : 0);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleResetAndClose}>
      <View style={[styles.overlay, { backgroundColor: SCRIM_COLOR }]}>
        <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: glass.border }]}>
          <View style={[styles.grabber, { backgroundColor: colors.surfaceLight }]} />

          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.text }]}>Import Bank CSV</Text>
            <PressableScale
              onPress={handleResetAndClose}
              style={styles.closeBtn}
              accessibilityLabel="Close CSV import"
              accessibilityRole="button"
            >
              <IconX size={22} color={colors.textDim} />
            </PressableScale>
          </View>

          <ScrollView
            style={styles.bodyScroll}
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <PressableScale
              style={[styles.pickBtn, { backgroundColor: tint(colors.primary, '18') }]}
              onPress={() => void handlePickFile()}
              accessibilityRole="button"
              accessibilityLabel="Choose CSV file"
            >
              <IconFileSpreadsheet size={20} color={colors.primary} strokeWidth={2} />
              <Text style={[styles.pickBtnText, { color: colors.primary }]} numberOfLines={1}>
                {filename ? `Selected: ${filename}` : 'Choose CSV file'}
              </Text>
            </PressableScale>

            <View style={styles.pasteWrap}>
              <Text style={[styles.label, { color: colors.textMuted }]}>
                Or paste bank statement CSV rows
              </Text>
              <TextInput
                style={[styles.textArea, { backgroundColor: colors.surfaceLight, color: colors.text }]}
                value={rawText}
                onChangeText={(v) => {
                  setRawText(v);
                  const parsed = parseCsvRows(v);
                  if (parsed.length > 0) {
                    setMapping(detectCsvMapping(parsed));
                    setError(null);
                  } else {
                    setMapping(null);
                  }
                }}
                multiline
                numberOfLines={3}
                placeholder={'Date,Description,Amount\n2026-09-10,Coffee Shop,-120.00'}
                placeholderTextColor={colors.textDim}
                accessibilityLabel="Paste CSV rows"
              />
            </View>

            {error && <Text style={[styles.errorText, { color: colors.dangerText }]}>{error}</Text>}

            {mapping && colCount > 0 && (
              <>
                <View
                  style={[
                    styles.mappingCard,
                    { backgroundColor: colors.surfaceLight, borderColor: glass.border },
                  ]}
                >
                  <View style={styles.mappingHeader}>
                    <Text style={[styles.mappingTitle, { color: colors.text }]}>Column mapping</Text>
                    <View style={styles.headerSwitchWrap}>
                      <Text style={[styles.switchLabel, { color: colors.textMuted }]}>
                        First row header
                      </Text>
                      <Switch
                        value={mapping.hasHeader}
                        onValueChange={(val) => setMapping({ ...mapping, hasHeader: val })}
                        trackColor={{ true: colors.primary }}
                        accessibilityLabel="First row is header"
                      />
                    </View>
                  </View>

                  <Text style={[styles.tapHint, { color: colors.textDim }]}>
                    Tap a column button to cycle columns
                  </Text>

                  <View style={styles.mappingRow}>
                    <PressableScale
                      style={[styles.colChip, { backgroundColor: colors.surface }]}
                      onPress={() =>
                        setMapping({ ...mapping, dateCol: cycleColumn(mapping.dateCol) })
                      }
                      accessibilityRole="button"
                      accessibilityLabel="Cycle date column"
                    >
                      <Text style={[styles.colChipLabel, { color: colors.textDim }]}>Date</Text>
                      <Text style={[styles.colChipValue, { color: colors.text }]} numberOfLines={1}>
                        {colOptions[mapping.dateCol]?.label ?? `Col ${mapping.dateCol + 1}`}
                      </Text>
                    </PressableScale>

                    <PressableScale
                      style={[styles.colChip, { backgroundColor: colors.surface }]}
                      onPress={() =>
                        setMapping({ ...mapping, descriptionCol: cycleColumn(mapping.descriptionCol) })
                      }
                      accessibilityRole="button"
                      accessibilityLabel="Cycle description column"
                    >
                      <Text style={[styles.colChipLabel, { color: colors.textDim }]}>Description</Text>
                      <Text style={[styles.colChipValue, { color: colors.text }]} numberOfLines={1}>
                        {colOptions[mapping.descriptionCol]?.label ?? `Col ${mapping.descriptionCol + 1}`}
                      </Text>
                    </PressableScale>
                  </View>

                  <View style={styles.mappingRow}>
                    <PressableScale
                      style={[styles.colChip, { backgroundColor: colors.surface }]}
                      onPress={() => {
                        if (mapping.debitCol !== null) {
                          const next = cycleColumn(mapping.debitCol);
                          setMapping({ ...mapping, debitCol: next, amountCol: next });
                        } else {
                          setMapping({ ...mapping, amountCol: cycleColumn(mapping.amountCol) });
                        }
                      }}
                      accessibilityRole="button"
                      accessibilityLabel="Cycle amount column"
                    >
                      <Text style={[styles.colChipLabel, { color: colors.textDim }]}>
                        {mapping.debitCol !== null ? 'Debit col' : 'Amount col'}
                      </Text>
                      <Text style={[styles.colChipValue, { color: colors.text }]} numberOfLines={1}>
                        {colOptions[mapping.debitCol ?? mapping.amountCol]?.label ?? 'Col'}
                      </Text>
                    </PressableScale>
                  </View>

                  <View style={styles.dateFmtRow}>
                    {DATE_FORMATS.map((fmt) => {
                      const active = mapping.dateFormat === fmt.value;
                      return (
                        <PressableScale
                          key={fmt.value}
                          style={[
                            styles.fmtChip,
                            {
                              backgroundColor: active ? colors.primary : colors.surface,
                              borderColor: active ? colors.primary : glass.border,
                            },
                          ]}
                          onPress={() => setMapping({ ...mapping, dateFormat: fmt.value })}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: active }}
                        >
                          <Text
                            style={[
                              styles.fmtChipText,
                              { color: active ? colors.onPrimary : colors.textMuted },
                            ]}
                          >
                            {fmt.label}
                          </Text>
                        </PressableScale>
                      );
                    })}
                  </View>
                </View>

                {buildResult && dedupePreview && (
                  <View style={styles.previewSection}>
                    <View style={styles.previewHeader}>
                      <Text style={[styles.previewSummary, { color: colors.text }]}>
                        {dedupePreview.addedCount} new · {dedupePreview.skippedCount} duplicate
                        {dedupePreview.skippedCount === 1 ? '' : 's'} skipped
                      </Text>
                      {(buildResult.skippedRows > 0 || buildResult.skippedCreditRows > 0) && (
                        <Text style={[styles.previewSkip, { color: colors.textDim }]}>
                          {buildResult.skippedCreditRows > 0
                            ? `${buildResult.skippedCreditRows} credits`
                            : ''}
                          {buildResult.skippedCreditRows > 0 && buildResult.skippedRows > 0
                            ? ' · '
                            : ''}
                          {buildResult.skippedRows > 0 ? `${buildResult.skippedRows} invalid` : ''}
                        </Text>
                      )}
                    </View>

                    {buildResult.expenses.slice(0, 5).map((item) => (
                      <View
                        key={item.id}
                        style={[
                          styles.previewRow,
                          { backgroundColor: colors.surface, borderColor: glass.border },
                        ]}
                      >
                        <View style={styles.previewInfo}>
                          <Text style={[styles.previewDesc, { color: colors.text }]} numberOfLines={1}>
                            {item.description}
                          </Text>
                          <Text style={[styles.previewMeta, { color: colors.textDim }]}>
                            {item.date} · {item.category}
                          </Text>
                        </View>
                        <Text style={[styles.previewAmt, { color: colors.text }]}>
                          {formatCurrency(item.amount, settings.currency)}
                        </Text>
                      </View>
                    ))}
                    {buildResult.expenses.length > 5 && (
                      <Text style={[styles.moreRows, { color: colors.textDim }]}>
                        +{buildResult.expenses.length - 5} more rows
                      </Text>
                    )}
                  </View>
                )}
              </>
            )}
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: colors.surfaceLight }]}>
            <PressableScale
              style={[
                styles.confirmBtn,
                { backgroundColor: colors.primary },
                (!dedupePreview || dedupePreview.addedCount === 0 || importing) && { opacity: 0.45 },
              ]}
              disabled={!dedupePreview || dedupePreview.addedCount === 0 || importing}
              onPress={() => void handleConfirm()}
              accessibilityRole="button"
              accessibilityLabel="Import CSV expenses"
            >
              <IconCheck size={18} color={colors.onPrimary} strokeWidth={2.4} />
              <Text style={[styles.confirmText, { color: colors.onPrimary }]}>
                {dedupePreview && dedupePreview.addedCount > 0
                  ? `Import ${dedupePreview.addedCount} expense${
                      dedupePreview.addedCount === 1 ? '' : 's'
                    }`
                  : 'No new expenses to import'}
              </Text>
            </PressableScale>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: RADII.xxl,
    borderTopRightRadius: RADII.xxl,
    borderWidth: 1,
    maxHeight: '88%',
    paddingTop: SPACING.md,
    ...ELEVATION.lg,
  },
  grabber: {
    width: 44,
    height: 5,
    borderRadius: RADII.pill,
    alignSelf: 'center',
    marginBottom: SPACING.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.md,
  },
  title: { ...TEXT.heading },
  closeBtn: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  bodyScroll: { flexGrow: 0 },
  body: { paddingHorizontal: SPACING.xl, gap: SPACING.lg, paddingBottom: SPACING.lg },
  pickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    minHeight: 48,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.lg,
  },
  pickBtnText: { ...TEXT.button, flexShrink: 1 },
  pasteWrap: { gap: SPACING.sm },
  label: { ...TEXT.labelSm },
  textArea: {
    borderRadius: RADII.md,
    padding: SPACING.md,
    minHeight: 84,
    textAlignVertical: 'top',
    ...TEXT.caption,
  },
  errorText: { ...TEXT.caption },
  mappingCard: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  mappingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  mappingTitle: { ...TEXT.labelSm },
  headerSwitchWrap: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  switchLabel: { ...TEXT.caption },
  tapHint: { ...TEXT.caption },
  mappingRow: { flexDirection: 'row', gap: SPACING.sm },
  colChip: {
    flex: 1,
    borderRadius: RADII.sm,
    padding: SPACING.md,
    minHeight: 48,
    justifyContent: 'center',
    gap: 2,
  },
  colChipLabel: { ...TEXT.caption },
  colChipValue: { ...TEXT.labelSm },
  dateFmtRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  fmtChip: {
    minHeight: 44,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fmtChipText: { ...TEXT.labelSm },
  previewSection: { gap: SPACING.sm },
  previewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  previewSummary: { ...TEXT.labelSm },
  previewSkip: { ...TEXT.caption },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    padding: SPACING.md,
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
  previewInfo: { flex: 1, gap: 2 },
  previewDesc: { ...TEXT.label },
  previewMeta: { ...TEXT.caption },
  previewAmt: { ...TEXT.money },
  moreRows: { ...TEXT.caption, textAlign: 'center' },
  footer: {
    borderTopWidth: 1,
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.md,
    paddingBottom: Platform.OS === 'ios' ? SPACING.xxl : SPACING.lg,
  },
  confirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    minHeight: 52,
    borderRadius: RADII.md,
  },
  confirmText: { ...TEXT.button },
});

export default React.memo(CsvImportSheet);
