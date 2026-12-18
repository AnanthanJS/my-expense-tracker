import React, { useState, useCallback, useMemo } from 'react';
import {
  IconCoin,
  IconLock,
  IconDownload,
  IconDatabase,
  IconRefresh,
  IconTrash,
  IconChevronLeft,
  IconChevronRight,
  IconTrendingUp,
  IconCalendar,
  IconTarget,
  IconSearch,
  IconCurrencyDollar,
  IconCloudOff,
} from '@tabler/icons-react';
import type { TablerIconComponent } from '../../constants/categories';
import { SCRIM_COLOR, tint, calloutTint, calloutBorder } from '../../constants/theme';
import { useApp } from '../../context/AppContext';
import { useAppTheme } from '../../hooks/useAppTheme';
import {
  exportExpensesAsCsv,
  exportExpensesAsJson,
  pickExpensesJson,
} from '../../utils/expenseTransfer';
import type { ImportedBackup } from '../../utils/expenseTransfer';
import { formatDate } from '../../utils/formatDate';
import ConfirmDialog from '../ConfirmDialog';
import ModalPortal from '../ModalPortal';
import appConfig from '../../../app.json';

const FEATURES: { icon: TablerIconComponent; label: string }[] = [
  { icon: IconTrendingUp, label: 'Category breakdowns' },
  { icon: IconCalendar, label: 'Month-by-month history' },
  { icon: IconTarget, label: 'Income & budget goals' },
  { icon: IconSearch, label: 'Search & filters' },
  { icon: IconCurrencyDollar, label: 'Any currency you like' },
  { icon: IconCloudOff, label: 'Works fully offline' },
];

const BUILT_WITH = ['React', 'Vite', 'TypeScript', 'localStorage', 'Sora', 'Inter'];
const ERASE_WORD = 'ERASE';

interface AboutScreenProps {
  onBack?: () => void;
}

const AboutScreen: React.FC<AboutScreenProps> = ({ onBack }) => {
  const { colors, isDark, glass } = useAppTheme();
  const {
    expenses,
    recurringExpenses,
    settings,
    updateSettings,
    importExpenses,
    showFeedback,
    eraseAllData,
  } = useApp();

  const [eraseOpen, setEraseOpen] = useState(false);
  const [eraseConfirm, setEraseConfirm] = useState('');
  const [pendingRestore, setPendingRestore] = useState<ImportedBackup | null>(null);

  const lastBackup = useMemo(
    () => (settings.lastBackupAt ? formatDate(settings.lastBackupAt) : 'never'),
    [settings.lastBackupAt],
  );

  const handleCsv = useCallback(async () => {
    if (expenses.length === 0) {
      showFeedback('Nothing to export yet.', 'error');
      return;
    }
    try {
      await exportExpensesAsCsv(expenses);
      showFeedback('CSV exported.');
    } catch (e) {
      showFeedback(`Export failed: ${e instanceof Error ? e.message : 'Unknown error'}`, 'error');
    }
  }, [expenses, showFeedback]);

  const handleBackup = useCallback(async () => {
    if (expenses.length === 0 && recurringExpenses.length === 0) {
      showFeedback('Nothing to back up yet.', 'error');
      return;
    }
    try {
      await exportExpensesAsJson(expenses, recurringExpenses, settings);
      void updateSettings({ ...settings, lastBackupAt: new Date().toISOString() }, { silent: true });
      showFeedback(`Backup exported (${expenses.length} entries).`);
    } catch (e) {
      showFeedback(`Backup failed: ${e instanceof Error ? e.message : 'Unknown error'}`, 'error');
    }
  }, [expenses, recurringExpenses, settings, updateSettings, showFeedback]);

  const handleRestore = useCallback(async () => {
    try {
      const imported = await pickExpensesJson();
      if (!imported) return;
      setPendingRestore(imported);
    } catch (e) {
      showFeedback(`Restore failed: ${e instanceof Error ? e.message : 'Unknown error'}`, 'error');
    }
  }, [showFeedback]);

  const confirmErase = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (eraseConfirm.trim().toUpperCase() !== ERASE_WORD) return;
      void eraseAllData();
      setEraseOpen(false);
      setEraseConfirm('');
    },
    [eraseConfirm, eraseAllData],
  );

  const dataRows = [
    {
      icon: IconDownload,
      label: 'Export all as CSV',
      sub: `${expenses.length} entr${expenses.length === 1 ? 'y' : 'ies'}`,
      onPress: handleCsv,
      danger: false,
    },
    {
      icon: IconDatabase,
      label: 'Back up all data (JSON)',
      sub: `${expenses.length} entries · Last backup: ${lastBackup}`,
      onPress: handleBackup,
      danger: false,
    },
    { icon: IconRefresh, label: 'Restore from a backup', sub: null, onPress: handleRestore, danger: false },
    {
      icon: IconTrash,
      label: 'Erase all data',
      sub: null,
      onPress: () => setEraseOpen(true),
      danger: true,
    },
  ];

  const restoreCount = pendingRestore
    ? pendingRestore.expenses.length + pendingRestore.recurringExpenses.length
    : 0;

  return (
    <div className={`w-full max-w-[640px] mx-auto px-5 ${onBack ? 'pt-3' : 'pt-2'} pb-32 animate-fade-up`}>
      {onBack && (
        <div className="flex items-center gap-2 pb-4">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to settings"
            className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center cursor-pointer pressable-scale"
          >
            <IconChevronLeft size={26} color={colors.text} stroke={2.2} />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="font-display text-[20px] leading-[26px] font-bold truncate m-0" style={{ color: colors.text }}>
              About &amp; backups
            </h1>
          </div>
        </div>
      )}
      {/* App Card */}
      <div
        className="flex items-center gap-4 p-4 rounded-[20px] border mb-4"
        style={{
          backgroundColor: glass.card,
          borderColor: glass.border,
          boxShadow: glass.shadow,
        }}
      >
        <div
          className="w-14 h-14 rounded-[16px] flex items-center justify-center shrink-0"
          style={{ backgroundColor: tint(colors.primary, '1A') }}
        >
          <IconCoin size={30} color={colors.primary} stroke={1.8} />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="font-display text-[17px] leading-[22px] font-semibold truncate m-0" style={{ color: colors.text }}>
            My Expense Tracker
          </h2>
          <p className="text-[15px] leading-[22px] m-0 mt-1" style={{ color: colors.textMuted }}>
            Your personal finance companion — simple, fast and private.
          </p>
        </div>
      </div>

      {/* Privacy Callout */}
      <div
        className="flex items-center gap-4 p-4 rounded-[20px] border mb-4"
        style={{
          backgroundColor: calloutTint(colors.primary, isDark),
          borderColor: calloutBorder(colors.primary, isDark),
        }}
      >
        <div
          className="w-14 h-14 rounded-[16px] flex items-center justify-center shrink-0"
          style={{ backgroundColor: tint(colors.primary, '3D') }}
        >
          <IconLock size={26} color={colors.primary} stroke={1.8} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[15px] font-medium m-0" style={{ color: colors.text }}>
            Everything stays in your browser
          </p>
          <p className="text-[15px] leading-[22px] m-0 mt-1" style={{ color: colors.textMuted }}>
            No account, no cloud, no tracking. Keep a JSON backup before clearing browser storage.
          </p>
        </div>
      </div>

      {/* Your data */}
      <div
        className="rounded-[20px] border px-4 pb-2 mb-4"
        style={{
          backgroundColor: glass.card,
          borderColor: glass.border,
          boxShadow: glass.shadow,
        }}
      >
        <p className="text-[12px] font-medium pt-4 pb-1 m-0" style={{ color: colors.textDim }}>
          Your data
        </p>
        {dataRows.map((row, index) => {
          const Icon = row.icon;
          const tone = row.danger ? colors.dangerText : colors.text;
          return (
            <button
              key={row.label}
              type="button"
              onClick={() => void row.onPress()}
              className="w-full flex items-center gap-3 min-h-[60px] text-left cursor-pointer pressable-scale"
              style={
                index > 0 ? { borderTop: `1px solid ${colors.surfaceLight}` } : undefined
              }
            >
              <Icon size={22} color={row.danger ? colors.danger : colors.textMuted} stroke={2} />
              <div className="flex-1 min-w-0">
                <p className="text-[15px] truncate m-0" style={{ color: tone }}>
                  {row.label}
                </p>
                {row.sub && (
                  <p className="text-[12px] truncate m-0 mt-0.5" style={{ color: colors.textDim }}>
                    {row.sub}
                  </p>
                )}
              </div>
              <IconChevronRight size={18} color={row.danger ? colors.danger : colors.textDim} stroke={2} />
            </button>
          );
        })}
      </div>

      {/* What it does */}
      <p className="text-[12px] font-medium mb-3 ml-1 m-0" style={{ color: colors.textDim }}>
        What it does
      </p>
      <div className="grid grid-cols-2 gap-3 mb-4">
        {FEATURES.map(({ icon: Icon, label }) => (
          <div
            key={label}
            className="min-h-[108px] rounded-[20px] border p-4 flex flex-col justify-between"
            style={{
              backgroundColor: glass.card,
              borderColor: glass.border,
              boxShadow: glass.shadow,
            }}
          >
            <Icon size={22} color={colors.primary} stroke={2} />
            <span className="text-[15px] font-medium" style={{ color: colors.text }}>
              {label}
            </span>
          </div>
        ))}
      </div>

      {/* Built with */}
      <p className="text-[12px] font-medium mb-3 ml-1 m-0" style={{ color: colors.textDim }}>
        Built with
      </p>
      <div className="flex flex-wrap gap-2">
        {BUILT_WITH.map((name) => (
          <div
            key={name}
            className="rounded-full border px-4 py-2"
            style={{ backgroundColor: glass.card, borderColor: glass.border }}
          >
            <span className="text-[13px] font-medium" style={{ color: colors.textMuted }}>
              {name}
            </span>
          </div>
        ))}
      </div>

      <p className="text-[12px] text-center mt-5 m-0" style={{ color: colors.textDim }}>
        Version {appConfig.expo.version}
      </p>

      {/* Erase Confirmation Modal */}
      {eraseOpen && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-6 animate-scrim-in"
          style={{ backgroundColor: SCRIM_COLOR }}
          onClick={() => {
            setEraseOpen(false);
            setEraseConfirm('');
          }}
        >
          <form
            onSubmit={confirmErase}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[400px] rounded-[24px] border p-6 flex flex-col gap-3 animate-fade-up"
            style={{
              backgroundColor: colors.surface,
              borderColor: glass.border,
              boxShadow: glass.shadowLg,
            }}
          >
            <div
              className="w-14 h-14 rounded-[16px] flex items-center justify-center self-center"
              style={{ backgroundColor: tint(colors.danger, '1A') }}
            >
              <IconTrash size={26} color={colors.danger} stroke={2} />
            </div>
            <h3 className="font-display text-[20px] font-semibold text-center m-0" style={{ color: colors.text }}>
              Erase all data?
            </h3>
            <p className="text-[15px] leading-[22px] text-center m-0" style={{ color: colors.textMuted }}>
              This removes every expense, recurring bill and setting stored locally. It cannot be undone,
              and a backup taken now is the only way back.
            </p>
            <label className="text-[12px] font-medium mt-2" style={{ color: colors.textDim }}>
              Type {ERASE_WORD} to confirm
            </label>
            <input
              type="text"
              value={eraseConfirm}
              onChange={(e) => setEraseConfirm(e.target.value)}
              placeholder={ERASE_WORD}
              autoFocus
              className="w-full border rounded-[16px] px-4 min-h-[52px] text-[15px] uppercase outline-none"
              style={{ borderColor: colors.surfaceLight, color: colors.text, backgroundColor: 'transparent' }}
            />
            <div className="flex gap-3 mt-2">
              <button
                type="button"
                onClick={() => {
                  setEraseOpen(false);
                  setEraseConfirm('');
                }}
                className="flex-1 min-h-[52px] rounded-[16px] border text-[15px] font-semibold cursor-pointer pressable-scale"
                style={{ borderColor: colors.surfaceLight, color: colors.textMuted }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={eraseConfirm.trim().toUpperCase() !== ERASE_WORD}
                className={`flex-1 min-h-[52px] rounded-[16px] text-[15px] font-semibold ${
                  eraseConfirm.trim().toUpperCase() !== ERASE_WORD
                    ? 'opacity-45 cursor-not-allowed'
                    : 'cursor-pointer pressable-scale'
                }`}
                style={{
                  backgroundColor: isDark ? colors.danger : colors.dangerText,
                  color: colors.onDanger,
                  boxShadow:
                    eraseConfirm.trim().toUpperCase() !== ERASE_WORD ? undefined : glass.shadowMd,
                }}
              >
                Erase
              </button>
            </div>
          </form>
        </div>
        </ModalPortal>
      )}

      <ConfirmDialog
        visible={pendingRestore !== null}
        title="Restore backup"
        message={`${restoreCount} item${restoreCount === 1 ? '' : 's'} found. Merge with what you have, or replace it?`}
        onClose={() => setPendingRestore(null)}
        actions={[
          { label: 'Cancel', onPress: () => setPendingRestore(null) },
          {
            label: 'Merge',
            tone: 'primary',
            onPress: () => {
              if (pendingRestore) void importExpenses(pendingRestore, 'merge');
            },
          },
          {
            label: 'Replace',
            tone: 'danger',
            onPress: () => {
              if (pendingRestore) void importExpenses(pendingRestore, 'replace');
            },
          },
        ]}
      />
    </div>
  );
};

export default React.memo(AboutScreen);
