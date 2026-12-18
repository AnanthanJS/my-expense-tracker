import React, { useMemo, useState, useEffect } from 'react';
import { IconChevronLeft, IconPlus, IconTrash, IconWand } from '@tabler/icons-react';
import { getCategoryColor, tint } from '../../constants/theme';
import { useAppTheme } from '../../hooks/useAppTheme';
import type { Expense } from '../../utils/storage';

interface CategorizationRulesScreenProps {
  rules: Record<string, string>;
  categories: string[];
  expenses?: Expense[];
  onBack: () => void;
  onSaveRules: (nextRules: Record<string, string>) => void;
  onApplyRules: (rules: Record<string, string>) => Promise<number>;
}

const CategorizationRulesScreen: React.FC<CategorizationRulesScreenProps> = ({
  rules,
  categories,
  expenses = [],
  onBack,
  onSaveRules,
  onApplyRules,
}) => {
  const { colors, glass } = useAppTheme();

  const [keyword, setKeyword] = useState('');
  const [category, setCategory] = useState(categories[0] ?? 'Other');
  const [error, setError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    if (categories.length > 0 && !categories.includes(category)) {
      setCategory(categories[0]);
    }
  }, [categories, category]);

  const entries = useMemo(
    () => Object.entries(rules).sort((a, b) => a[0].localeCompare(b[0])),
    [rules],
  );

  const matchCounts = useMemo(() => {
    const counts = new Map<string, number>();
    if (expenses.length === 0 || entries.length === 0) return counts;
    const descs = expenses.map((e) => e.description.toLowerCase());
    for (const [kw] of entries) {
      const lower = kw.trim().toLowerCase();
      if (!lower) continue;
      let count = 0;
      for (const d of descs) {
        if (d.includes(lower)) count++;
      }
      counts.set(kw, count);
    }
    return counts;
  }, [expenses, entries]);

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = keyword.trim().toLowerCase();
    if (!cleaned) {
      setError('Enter a keyword to match (e.g. uber, swiggy, netflix).');
      return;
    }
    const next = { ...rules, [cleaned]: category };
    onSaveRules(next);
    setKeyword('');
    setError(null);
  };

  const handleChangeCategory = (kw: string, nextCat: string) => {
    onSaveRules({ ...rules, [kw]: nextCat });
  };

  const handleDeleteRule = (kw: string) => {
    const next = { ...rules };
    delete next[kw];
    onSaveRules(next);
  };

  const handleApply = async () => {
    setApplying(true);
    try {
      await onApplyRules(rules);
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="w-full max-w-[640px] mx-auto px-5 pt-3 pb-32 animate-fade-up">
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
            Categorization rules
          </h1>
        </div>
      </div>

      <p className="text-[13px] leading-[19px] m-0 mb-4" style={{ color: colors.textMuted }}>
        When an expense description matches a keyword, the app automatically selects that category as you type or import bank statements.
      </p>

      {/* Add rule form */}
      <form
        onSubmit={handleAddRule}
        className="rounded-[20px] border p-4 mb-4"
        style={{
          backgroundColor: glass.card,
          borderColor: glass.border,
          boxShadow: glass.shadow,
        }}
      >
        <p className="text-[12px] font-medium mb-3 m-0" style={{ color: colors.textDim }}>
          Add a new rule
        </p>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={keyword}
            onChange={(e) => {
              setKeyword(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Keyword (e.g. starbucks)"
            aria-label="Rule keyword"
            className="flex-1 min-h-[48px] rounded-[12px] border px-4 text-[15px] outline-none"
            style={{
              backgroundColor: colors.surfaceLight,
              borderColor: error ? colors.danger : glass.border,
              color: colors.text,
            }}
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Rule category"
            className="min-h-[48px] rounded-[12px] border px-3 text-[15px] outline-none cursor-pointer"
            style={{
              backgroundColor: colors.surfaceLight,
              borderColor: glass.border,
              color: colors.text,
            }}
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="min-h-[48px] px-4 rounded-[12px] flex items-center justify-center gap-1.5 text-[15px] font-semibold cursor-pointer pressable-scale shrink-0"
            style={{
              background: glass.primaryGradient,
              color: colors.onPrimary,
              boxShadow: glass.shadowMd,
            }}
          >
            <IconPlus size={18} stroke={2.4} />
            <span>Add</span>
          </button>
        </div>
        {error && (
          <p className="text-[12px] mt-2 m-0" style={{ color: colors.dangerText }}>
            {error}
          </p>
        )}
      </form>

      {/* Apply rules action */}
      {entries.length > 0 && (
        <button
          type="button"
          onClick={() => void handleApply()}
          disabled={applying}
          className="w-full flex items-center justify-center gap-2 min-h-[50px] rounded-[16px] border mb-6 text-[15px] font-semibold cursor-pointer pressable-scale"
          style={{
            backgroundColor: tint(colors.primary, '14'),
            borderColor: tint(colors.primary, '38'),
            color: colors.primary,
          }}
        >
          <IconWand size={18} stroke={2} />
          <span>{applying ? 'Applying rules…' : 'Apply rules to existing expenses'}</span>
        </button>
      )}

      {/* Existing rules list */}
      <section
        className="rounded-[20px] border overflow-hidden"
        style={{
          backgroundColor: glass.card,
          borderColor: glass.border,
          boxShadow: glass.shadow,
        }}
      >
        {entries.length === 0 ? (
          <div className="p-6 text-center">
            <p className="text-[15px] font-medium m-0 mb-1" style={{ color: colors.text }}>
              No rules saved yet
            </p>
            <p className="text-[13px] m-0" style={{ color: colors.textDim }}>
              Add keywords above or tag an expense manually to build rules over time.
            </p>
          </div>
        ) : (
          entries.map(([kw, cat], index) => {
            const matches = matchCounts.get(kw) ?? 0;
            const catOptions = categories.includes(cat) ? categories : [...categories, cat];
            return (
              <div
                key={kw}
                className="flex items-center gap-3 px-4 min-h-[58px] py-2"
                style={index > 0 ? { borderTop: `1px solid ${colors.surfaceLight}` } : undefined}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: getCategoryColor(cat) }}
                />
                <div className="flex-1 min-w-0">
                  <span className="block text-[15px] font-medium truncate" style={{ color: colors.text }}>
                    “{kw}”
                  </span>
                  {matches > 0 && (
                    <span className="block text-[12px]" style={{ color: colors.textDim }}>
                      Matches {matches} entr{matches === 1 ? 'y' : 'ies'}
                    </span>
                  )}
                </div>
                <select
                  value={cat}
                  onChange={(e) => handleChangeCategory(kw, e.target.value)}
                  aria-label={`Category for ${kw}`}
                  className="min-h-[44px] rounded-[10px] border px-3 text-[13px] font-medium outline-none cursor-pointer"
                  style={{
                    backgroundColor: colors.surfaceLight,
                    borderColor: glass.border,
                    color: colors.text,
                  }}
                >
                  {catOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => handleDeleteRule(kw)}
                  aria-label={`Delete rule ${kw}`}
                  className="min-w-[44px] min-h-[44px] -mr-2 rounded-[10px] flex items-center justify-center cursor-pointer pressable-scale"
                  style={{ color: colors.danger }}
                >
                  <IconTrash size={17} stroke={2} />
                </button>
              </div>
            );
          })
        )}
      </section>
    </div>
  );
};

export default CategorizationRulesScreen;
