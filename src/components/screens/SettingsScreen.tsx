import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { IconCheck, IconChevronRight, IconX } from '@tabler/icons-react';
import { SCRIM_COLOR, getBudgetTone, getBudgetTextTone } from '../../constants/theme';
import { useApp } from '../../context/AppContext';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useMotion, triggerHaptic } from '../../hooks/useMotion';
import { DURATION, EASING } from '../../constants/motion';
import { formatCurrencyCompact } from '../../utils/formatCurrency';
import type { ThemePreference, Settings } from '../../utils/storage';
import { cleanNumericInput, parseNonNegativeMoney } from '../../utils/expenseRules';
import CategoryBudgetsScreen from './CategoryBudgetsScreen';
import CategorizationRulesScreen from './CategorizationRulesScreen';
import AboutScreen from './AboutScreen';
import CategoryEditSheet from '../CategoryEditSheet';
import type { CategoryDraft } from '../CategoryEditSheet';
import ModalPortal from '../ModalPortal';

const CURRENCIES = [
  { symbol: '₹', label: 'Indian Rupee', code: 'INR' },
  { symbol: '$', label: 'US Dollar', code: 'USD' },
  { symbol: '€', label: 'Euro', code: 'EUR' },
  { symbol: '£', label: 'British Pound', code: 'GBP' },
  { symbol: '¥', label: 'Japanese Yen', code: 'JPY' },
  { symbol: 'A$', label: 'Australian Dollar', code: 'AUD' },
  { symbol: 'C$', label: 'Canadian Dollar', code: 'CAD' },
  { symbol: 'CHF', label: 'Swiss Franc', code: 'CHF' },
];

const THEMES: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

const SAVE_DEBOUNCE_MS = 600;

const SettingsScreen: React.FC = () => {
  const {
    settings,
    updateSettings,
    expenses,
    recurringExpenses,
    showFeedback,
    recategoriseExpenses,
    applyCategorizationRulesToExpenses,
  } = useApp();
  const { colors, glass } = useAppTheme();
  const { reducedMotion } = useMotion();

  const [income, setIncome] = useState(settings.income);
  const [budget, setBudget] = useState(settings.budget);
  const [savingsGoal, setSavingsGoal] = useState(settings.savingsGoal ?? '');
  const [showCurrency, setShowCurrency] = useState(false);
  const [showCategories, setShowCategories] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingPatchRef = useRef<Partial<Settings>>({});
  const settingsRef = useRef(settings);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [showCategories, showRules, showAbout]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    setIncome(settings.income);
    setBudget(settings.budget);
    setSavingsGoal(settings.savingsGoal ?? '');
  }, [settings.income, settings.budget, settings.savingsGoal]);

  const persist = useCallback(
    (patch: Partial<Settings>, silent = true) => {
      pendingPatchRef.current = {};
      void updateSettings({ ...settingsRef.current, ...patch }, { silent });
      setIsSaving(false);
    },
    [updateSettings],
  );

  const persistDebounced = useCallback(
    (patch: Partial<Settings>) => {
      pendingPatchRef.current = { ...pendingPatchRef.current, ...patch };
      setIsSaving(true);
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        const merged = { ...pendingPatchRef.current };
        persist(merged, true);
      }, SAVE_DEBOUNCE_MS);
    },
    [persist],
  );

  useEffect(
    () => () => {
      if (saveTimer.current) {
        clearTimeout(saveTimer.current);
        saveTimer.current = null;
      }
      if (Object.keys(pendingPatchRef.current).length > 0) {
        const merged = { ...pendingPatchRef.current };
        pendingPatchRef.current = {};
        void updateSettings({ ...settingsRef.current, ...merged }, { silent: true });
      }
    },
    [updateSettings],
  );

  const handleIncome = useCallback(
    (raw: string) => {
      const next = cleanNumericInput(raw);
      if (parseNonNegativeMoney(next) === null) return;
      setIncome(next);
      persistDebounced({ income: next });
    },
    [persistDebounced],
  );

  const handleBudget = useCallback(
    (raw: string) => {
      const next = cleanNumericInput(raw);
      if (parseNonNegativeMoney(next) === null) return;
      setBudget(next);
      persistDebounced({ budget: next });
    },
    [persistDebounced],
  );

  const handleSavingsGoal = useCallback(
    (raw: string) => {
      const next = cleanNumericInput(raw);
      if (parseNonNegativeMoney(next) === null) return;
      setSavingsGoal(next);
      persistDebounced({ savingsGoal: next });
    },
    [persistDebounced],
  );

  const incomeValue = parseNonNegativeMoney(income) ?? 0;
  const budgetValue = parseNonNegativeMoney(budget) ?? 0;
  const goalValue = parseNonNegativeMoney(savingsGoal) ?? 0;
  const projectedSavings = incomeValue - budgetValue;
  const budgetShare = incomeValue > 0 ? Math.round((budgetValue / incomeValue) * 100) : null;

  const limits = useMemo(() => settings.categoryBudgets || {}, [settings.categoryBudgets]);
  const groups = useMemo(() => settings.categoryGroups || {}, [settings.categoryGroups]);
  const rules = useMemo(() => settings.categorizationRules || {}, [settings.categorizationRules]);
  const ruleCount = useMemo(() => Object.keys(rules).length, [rules]);
  const assigned = useMemo(
    () => settings.categories.reduce((sum, c) => sum + (limits[c] > 0 ? limits[c] : 0), 0),
    [settings.categories, limits],
  );
  const unassigned = Math.max(budgetValue - assigned, 0);
  const overAssigned = assigned > budgetValue;
  const assignedTone = getBudgetTone(assigned, budgetValue, colors);
  const assignedTextTone = getBudgetTextTone(assigned, budgetValue, colors);
  const assignedFill = budgetValue > 0 ? Math.min((assigned / budgetValue) * 100, 100) : 0;
  const withLimit = settings.categories.filter((c) => limits[c] > 0).length;

  const currency = useMemo(
    () => CURRENCIES.find((c) => c.symbol === settings.currency),
    [settings.currency],
  );

  const handleCategorySave = useCallback(
    (draft: CategoryDraft) => {
      const current = settingsRef.current;
      const { originalName, name, limit, group } = draft;

      const categories = originalName
        ? current.categories.map((c) => (c === originalName ? name : c))
        : [...current.categories, name];

      const nextLimits = { ...(current.categoryBudgets || {}) };
      const nextGroups = { ...(current.categoryGroups || {}) };
      if (originalName && originalName !== name) {
        delete nextLimits[originalName];
        delete nextGroups[originalName];
      }
      if (limit) nextLimits[name] = limit;
      else delete nextLimits[name];
      nextGroups[name] = group;

      persist({ categories, categoryBudgets: nextLimits, categoryGroups: nextGroups });
      if (originalName && originalName !== name) {
        void recategoriseExpenses(originalName, name);
      }
      setIsSheetOpen(false);
      setEditingCategory(null);
    },
    [persist, recategoriseExpenses],
  );

  const handleCategoryDelete = useCallback(
    (name: string, targetCategory?: string) => {
      const current = settingsRef.current;
      if (current.categories.length <= 1) {
        showFeedback('You need at least one category.', 'error');
        return;
      }
      const nextLimits = { ...(current.categoryBudgets || {}) };
      const nextGroups = { ...(current.categoryGroups || {}) };
      delete nextLimits[name];
      delete nextGroups[name];

      const remaining = current.categories.filter((c) => c !== name);
      const fallback =
        (targetCategory && remaining.includes(targetCategory) ? targetCategory : undefined) ??
        remaining.find((c) => c.toLowerCase() === 'other') ??
        remaining[0];

      persist({
        categories: remaining,
        categoryBudgets: nextLimits,
        categoryGroups: nextGroups,
      });
      setIsSheetOpen(false);
      setEditingCategory(null);

      const affected =
        expenses.filter((e) => e.category === name).length +
        recurringExpenses.filter((r) => r.category === name).length;
      if (fallback) {
        void recategoriseExpenses(name, fallback);
        if (affected > 0) {
          showFeedback(`${affected} item${affected === 1 ? '' : 's'} moved to ${fallback}.`);
        }
      }
    },
    [persist, showFeedback, expenses, recurringExpenses, recategoriseExpenses],
  );

  const takenNames = useMemo(
    () => settings.categories.filter((c) => c !== editingCategory),
    [settings.categories, editingCategory],
  );

  const editingAffectedCount = useMemo(() => {
    if (!editingCategory) return 0;
    const expCount = expenses.filter((e) => e.category === editingCategory).length;
    const recCount = recurringExpenses.filter((r) => r.category === editingCategory).length;
    const ruleCountForCat = Object.values(rules).filter((c) => c === editingCategory).length;
    return expCount + recCount + ruleCountForCat;
  }, [editingCategory, expenses, recurringExpenses, rules]);

  const sheet = (
    <CategoryEditSheet
      visible={isSheetOpen}
      category={editingCategory}
      currency={settings.currency}
      limits={limits}
      groups={groups}
      assigned={assigned}
      budget={budgetValue}
      takenNames={takenNames}
      affectedCount={editingAffectedCount}
      onClose={() => {
        setIsSheetOpen(false);
        setEditingCategory(null);
      }}
      onSave={handleCategorySave}
      onDelete={handleCategoryDelete}
    />
  );

  if (showAbout) {
    return <AboutScreen onBack={() => setShowAbout(false)} />;
  }

  if (showRules) {
    return (
      <CategorizationRulesScreen
        rules={rules}
        categories={settings.categories}
        expenses={expenses}
        onBack={() => setShowRules(false)}
        onSaveRules={(nextRules) => persist({ categorizationRules: nextRules }, true)}
        onApplyRules={applyCategorizationRulesToExpenses}
      />
    );
  }

  if (showCategories) {
    return (
      <>
        <CategoryBudgetsScreen
          categories={settings.categories}
          limits={limits}
          groups={groups}
          currency={settings.currency}
          budget={budgetValue}
          onBack={() => setShowCategories(false)}
          onSelect={(name) => {
            setEditingCategory(name);
            setIsSheetOpen(true);
          }}
          onAdd={() => {
            setEditingCategory(null);
            setIsSheetOpen(true);
          }}
        />
        {sheet}
      </>
    );
  }

  return (
    <div className="w-full max-w-[640px] mx-auto px-5 pt-3 pb-32">
      {/* Title + auto-save chip */}
      <div className="flex items-center justify-between min-h-[48px] mb-6">
        <h1 className="font-display text-[28px] leading-[34px] font-bold tracking-[-0.6px] m-0" style={{ color: colors.text }}>
          Settings
        </h1>
        <div className="flex items-center gap-1.5">
          {!isSaving && <IconCheck size={18} color={colors.success} stroke={2.5} />}
          <span
            className="text-[13px] font-medium"
            style={{ color: isSaving ? colors.textDim : colors.successText }}
          >
            {isSaving ? 'Saving…' : 'Saved'}
          </span>
        </div>
      </div>

      {/* Monthly plan */}
      <section
        className="rounded-[20px] border p-4 mb-4"
        style={{
          backgroundColor: glass.card,
          borderColor: glass.border,
          boxShadow: glass.shadow,
        }}
      >
        <p className="text-[12px] font-medium mb-3 m-0" style={{ color: colors.textDim }}>
          Monthly plan
        </p>

        <div className="flex items-center gap-3 min-h-[56px]">
          <div className="flex-1">
            <label htmlFor="settings-income" className="text-[15px]" style={{ color: colors.text }}>
              Income
            </label>
          </div>
          <span className="text-[15px] font-bold" style={{ color: colors.textDim }}>
            {settings.currency}
          </span>
          <input
            id="settings-income"
            type="text"
            inputMode="decimal"
            value={income}
            onChange={(e) => handleIncome(e.target.value)}
            placeholder="0"
            className="font-display text-[24px] leading-[30px] font-extrabold text-right w-36 bg-transparent py-2 outline-none tabular-nums"
            style={{ color: colors.text }}
          />
        </div>

        <div className="h-[1px] my-1" style={{ backgroundColor: colors.surfaceLight }} />

        <div className="flex items-center gap-3 min-h-[56px]">
          <div className="flex-1">
            <label htmlFor="settings-budget" className="block text-[15px]" style={{ color: colors.text }}>
              Budget
            </label>
            {budgetShare !== null && (
              <span className="text-[12px] block mt-0.5" style={{ color: colors.textDim }}>
                {budgetShare}% of your income
              </span>
            )}
          </div>
          <span className="text-[15px] font-bold" style={{ color: colors.textDim }}>
            {settings.currency}
          </span>
          <input
            id="settings-budget"
            type="text"
            inputMode="decimal"
            value={budget}
            onChange={(e) => handleBudget(e.target.value)}
            placeholder="0"
            className="font-display text-[24px] leading-[30px] font-extrabold text-right w-36 bg-transparent py-2 outline-none tabular-nums"
            style={{ color: colors.text }}
          />
        </div>

        <div className="h-[1px] my-1" style={{ backgroundColor: colors.surfaceLight }} />

        <div className="flex items-center gap-3 min-h-[56px]">
          <div className="flex-1 min-w-0">
            <label htmlFor="settings-savings-goal" className="block text-[15px]" style={{ color: colors.text }}>
              Savings goal
            </label>
            {incomeValue > 0 && (
              <span
                className="text-[12px] block mt-0.5 truncate"
                style={{
                  color:
                    goalValue > 0 && projectedSavings < goalValue ? colors.warningText : colors.textDim,
                }}
              >
                {projectedSavings >= 0
                  ? `${formatCurrencyCompact(projectedSavings, settings.currency)} projected left after budget`
                  : `${formatCurrencyCompact(Math.abs(projectedSavings), settings.currency)} budget exceeds income`}
              </span>
            )}
          </div>
          <span className="text-[15px] font-bold" style={{ color: colors.textDim }}>
            {settings.currency}
          </span>
          <input
            id="settings-savings-goal"
            type="text"
            inputMode="decimal"
            value={savingsGoal}
            onChange={(e) => handleSavingsGoal(e.target.value)}
            placeholder="0"
            className="font-display text-[24px] leading-[30px] font-extrabold text-right w-36 bg-transparent py-2 outline-none tabular-nums"
            style={{ color: colors.text }}
          />
        </div>

        <div className="rounded-[16px] p-4 mt-4" style={{ backgroundColor: colors.surfaceLight }}>
          <div className="flex items-baseline justify-between gap-2 mb-3">
            <span className="text-[15px] font-medium" style={{ color: colors.text }}>
              Assigned to categories
            </span>
            <span className="text-[15px] font-semibold tabular-nums" style={{ color: assignedTextTone }}>
              {formatCurrencyCompact(assigned, settings.currency)}
            </span>
          </div>
          <div className="h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: colors.background }}>
            <div
              className="h-full rounded-full anim-bar"
              style={{ width: `${assignedFill}%`, backgroundColor: assignedTone }}
            />
          </div>
          <p className="text-[12px] mt-3 m-0" style={{ color: colors.textDim }}>
            {overAssigned
              ? `${formatCurrencyCompact(assigned - budgetValue, settings.currency)} over budget`
              : `${formatCurrencyCompact(unassigned, settings.currency)} still unassigned`}
          </p>
        </div>
      </section>

      {/* Preferences */}
      <section
        className="rounded-[20px] border p-4 mb-4"
        style={{
          backgroundColor: glass.card,
          borderColor: glass.border,
          boxShadow: glass.shadow,
        }}
      >
        <p className="text-[12px] font-medium mb-3 m-0" style={{ color: colors.textDim }}>
          Preferences
        </p>

        <button
          type="button"
          onClick={() => setShowCurrency(true)}
          className="w-full flex items-center gap-3 min-h-[56px] text-left cursor-pointer"
        >
          <span className="flex-1 text-[15px]" style={{ color: colors.text }}>
            Currency
          </span>
          <span className="text-[15px] truncate" style={{ color: colors.textMuted }}>
            {settings.currency} {currency ? currency.label : ''}
          </span>
          <IconChevronRight size={20} color={colors.textDim} stroke={2} />
        </button>

        <div className="h-[1px] my-1" style={{ backgroundColor: colors.surfaceLight }} />

        <p className="text-[15px] mt-4 mb-3 m-0" style={{ color: colors.text }}>
          Appearance
        </p>
        <div
          className="relative grid grid-cols-3 rounded-[16px] p-1 gap-1"
          style={{ backgroundColor: colors.surfaceLight }}
          role="radiogroup"
          aria-label="Theme appearance"
        >
          <div
            aria-hidden="true"
            className="absolute top-1 bottom-1 left-1 rounded-[12px] pointer-events-none"
            style={{
              width: 'calc((100% - 16px) / 3)',
              backgroundColor: colors.surface,
              boxShadow: glass.shadow,
              transform: `translateX(calc(${Math.max(
                0,
                THEMES.findIndex((t) => t.value === (settings.theme ?? 'system')),
              ) * 100}% + ${Math.max(
                0,
                THEMES.findIndex((t) => t.value === (settings.theme ?? 'system')),
              ) * 4}px))`,
              transition: reducedMotion ? 'none' : `transform ${DURATION.standard}ms ${EASING.out}`,
            }}
          />
          {THEMES.map((t) => {
            const active = (settings.theme ?? 'system') === t.value;
            return (
              <button
                key={t.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  triggerHaptic('light');
                  persist({ theme: t.value });
                }}
                className="relative z-10 min-h-[48px] rounded-[12px] text-[15px] font-medium flex items-center justify-center cursor-pointer pressable-scale"
                style={{
                  color: active ? colors.text : colors.textMuted,
                }}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Categories & budgets */}
      <button
        type="button"
        onClick={() => setShowCategories(true)}
        className="w-full flex items-center gap-3 rounded-[20px] border p-4 mb-4 text-left cursor-pointer pressable-scale"
        style={{
          backgroundColor: glass.card,
          borderColor: glass.border,
          boxShadow: glass.shadow,
        }}
      >
        <div className="flex-1">
          <h2 className="font-display text-[17px] leading-[22px] font-semibold m-0" style={{ color: colors.text }}>
            Categories &amp; budgets
          </h2>
          <p className="text-[12px] m-0 mt-0.5" style={{ color: colors.textDim }}>
            {settings.categories.length} categor{settings.categories.length === 1 ? 'y' : 'ies'} ·{' '}
            {withLimit} with a limit
          </p>
        </div>
        <IconChevronRight size={22} color={colors.textDim} stroke={2} />
      </button>

      {/* Categorization rules */}
      <button
        type="button"
        onClick={() => setShowRules(true)}
        className="w-full flex items-center gap-3 rounded-[20px] border p-4 mb-4 text-left cursor-pointer pressable-scale"
        style={{
          backgroundColor: glass.card,
          borderColor: glass.border,
          boxShadow: glass.shadow,
        }}
      >
        <div className="flex-1">
          <h2 className="font-display text-[17px] leading-[22px] font-semibold m-0" style={{ color: colors.text }}>
            Categorization rules
          </h2>
          <p className="text-[12px] m-0 mt-0.5" style={{ color: colors.textDim }}>
            {ruleCount === 0
              ? 'No rules yet · auto-assign categories by keyword'
              : `${ruleCount} keyword rule${ruleCount === 1 ? '' : 's'} active`}
          </p>
        </div>
        <IconChevronRight size={22} color={colors.textDim} stroke={2} />
      </button>

      {/* About & backups */}
      <button
        type="button"
        onClick={() => setShowAbout(true)}
        className="w-full flex items-center gap-3 rounded-[20px] border p-4 text-left cursor-pointer pressable-scale"
        style={{
          backgroundColor: glass.card,
          borderColor: glass.border,
          boxShadow: glass.shadow,
        }}
      >
        <div className="flex-1">
          <h2 className="font-display text-[17px] leading-[22px] font-semibold m-0" style={{ color: colors.text }}>
            About &amp; backups
          </h2>
          <p className="text-[12px] m-0 mt-0.5" style={{ color: colors.textDim }}>
            Export backups, restore data, privacy &amp; app info
          </p>
        </div>
        <IconChevronRight size={22} color={colors.textDim} stroke={2} />
      </button>

      {/* Currency picker */}
      {showCurrency && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-6 animate-scrim-in"
          style={{ backgroundColor: SCRIM_COLOR }}
          onClick={() => setShowCurrency(false)}
        >
          <div
            className="w-full max-w-[400px] max-h-[75vh] flex flex-col rounded-[24px] border pt-4 pb-2 animate-fade-up"
            style={{ backgroundColor: colors.surface, borderColor: colors.surfaceLight, boxShadow: glass.shadowLg }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 mb-3">
              <h2 className="font-display text-[20px] font-semibold m-0" style={{ color: colors.text }}>
                Currency
              </h2>
              <button
                type="button"
                onClick={() => setShowCurrency(false)}
                aria-label="Close currency picker"
                className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center cursor-pointer pressable-scale"
              >
                <IconX size={22} color={colors.textDim} />
              </button>
            </div>
            <div className="overflow-y-auto">
              {CURRENCIES.map((c, i) => {
                const active = settings.currency === c.symbol;
                return (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      persist({ currency: c.symbol });
                      setShowCurrency(false);
                    }}
                    className="w-full flex items-center gap-4 px-4 min-h-[56px] text-left cursor-pointer pressable-scale"
                    style={
                      i > 0 ? { borderTop: `1px solid ${colors.surfaceLight}` } : undefined
                    }
                  >
                    <span
                      className="text-[15px] font-bold min-w-[40px]"
                      style={{ color: active ? colors.primary : colors.text }}
                    >
                      {c.symbol}
                    </span>
                    <span className="flex-1 text-[15px]" style={{ color: colors.text }}>
                      {c.label}
                    </span>
                    {active && <IconCheck size={20} color={colors.primary} stroke={2.5} />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        </ModalPortal>
      )}
    </div>
  );
};

export default SettingsScreen;
