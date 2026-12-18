import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { IconChevronLeft, IconPlus, IconTrash, IconWand } from '@tabler/icons-react-native';
import {
  ELEVATION,
  GLASS,
  GUTTER,
  RADII,
  SPACING,
  TEXT,
  getCategoryColor,
  tint,
} from '../../constants/theme';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useNavbarHeight } from '../../hooks/useNavbarHeight';
import type { Expense } from '../../utils/storage';
import PressableScale from '../PressableScale';

interface CategorizationRulesScreenProps {
  rules: Record<string, string>;
  categories: string[];
  expenses: Expense[];
  onBack: () => void;
  onSaveRules: (nextRules: Record<string, string>) => void;
  onApplyRules: (rules: Record<string, string>) => Promise<number>;
}

const CategorizationRulesScreen: React.FC<CategorizationRulesScreenProps> = ({
  rules,
  categories,
  expenses,
  onBack,
  onSaveRules,
  onApplyRules,
}) => {
  const { colors, isDark } = useAppTheme();
  const glass = isDark ? GLASS.dark : GLASS.light;
  const navbarHeight = useNavbarHeight();

  const [keyword, setKeyword] = useState('');
  const [category, setCategory] = useState(categories[0] || 'Other');
  const [error, setError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);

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

  const handleAddRule = () => {
    const cleaned = keyword.trim().toLowerCase();
    if (!cleaned) {
      setError('Enter a keyword to match (e.g. uber, swiggy, netflix).');
      return;
    }
    onSaveRules({ ...rules, [cleaned]: category });
    setKeyword('');
    setError(null);
  };

  const handleCycleCategory = (kw: string, currentCat: string) => {
    const list = categories.includes(currentCat) ? categories : [...categories, currentCat];
    const idx = list.indexOf(currentCat);
    const nextCat = list[(idx + 1) % list.length];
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
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <PressableScale
          onPress={onBack}
          style={styles.backBtn}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          accessibilityRole="button"
          accessibilityLabel="Back to settings"
        >
          <IconChevronLeft size={26} color={colors.text} strokeWidth={2.2} />
        </PressableScale>
        <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
          Categorization rules
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: navbarHeight + SPACING.xl }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.maxWidth}>
          <Text style={[styles.intro, { color: colors.textMuted }]}>
            When an expense description matches a keyword, the app automatically selects that
            category as you type or import bank statements.
          </Text>

          {/* Add rule card */}
          <View
            style={[
              styles.card,
              { backgroundColor: glass.card, borderColor: glass.border, shadowColor: glass.shadow },
            ]}
          >
            <Text style={[styles.cardLabel, { color: colors.textDim }]}>Add a new rule</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.surfaceLight,
                  borderColor: error ? colors.danger : glass.border,
                  color: colors.text,
                },
              ]}
              value={keyword}
              onChangeText={(v) => {
                setKeyword(v);
                if (error) setError(null);
              }}
              placeholder="Keyword (e.g. starbucks)"
              placeholderTextColor={colors.textDim}
              accessibilityLabel="Rule keyword"
            />

            <View style={styles.catGrid}>
              {categories.map((c) => {
                const active = category === c;
                return (
                  <PressableScale
                    key={c}
                    style={[
                      styles.catChip,
                      {
                        backgroundColor: active ? colors.primary : colors.surfaceLight,
                        borderColor: active ? colors.primary : glass.border,
                      },
                    ]}
                    onPress={() => setCategory(c)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                  >
                    <Text
                      style={[
                        styles.catChipText,
                        { color: active ? colors.onPrimary : colors.textMuted },
                      ]}
                    >
                      {c}
                    </Text>
                  </PressableScale>
                );
              })}
            </View>

            {error && <Text style={[styles.errorText, { color: colors.dangerText }]}>{error}</Text>}

            <PressableScale
              style={[styles.addBtn, { backgroundColor: colors.primary }]}
              onPress={handleAddRule}
              accessibilityRole="button"
              accessibilityLabel="Add categorization rule"
            >
              <IconPlus size={18} color={colors.onPrimary} strokeWidth={2.4} />
              <Text style={[styles.addBtnText, { color: colors.onPrimary }]}>Add rule</Text>
            </PressableScale>
          </View>

          {/* Apply existing */}
          {entries.length > 0 && (
            <PressableScale
              style={[
                styles.applyBtn,
                {
                  backgroundColor: tint(colors.primary, '14'),
                  borderColor: tint(colors.primary, '38'),
                },
              ]}
              disabled={applying}
              onPress={() => void handleApply()}
              accessibilityRole="button"
              accessibilityLabel="Apply rules to existing expenses"
            >
              <IconWand size={18} color={colors.primary} strokeWidth={2} />
              <Text style={[styles.applyText, { color: colors.primary }]}>
                {applying ? 'Applying rules…' : 'Apply rules to existing expenses'}
              </Text>
            </PressableScale>
          )}

          {/* Rules list */}
          <View
            style={[
              styles.card,
              styles.listCard,
              { backgroundColor: glass.card, borderColor: glass.border, shadowColor: glass.shadow },
            ]}
          >
            {entries.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={[styles.emptyTitle, { color: colors.text }]}>No rules saved yet</Text>
                <Text style={[styles.emptyBody, { color: colors.textDim }]}>
                  Add keywords above or tag an expense manually to build rules over time.
                </Text>
              </View>
            ) : (
              entries.map(([kw, cat], index) => {
                const matches = matchCounts.get(kw) ?? 0;
                return (
                  <View
                    key={kw}
                    style={[
                      styles.ruleRow,
                      index > 0 && { borderTopWidth: 1, borderTopColor: colors.surfaceLight },
                    ]}
                  >
                    <View style={[styles.dot, { backgroundColor: getCategoryColor(cat) }]} />
                    <View style={styles.ruleInfo}>
                      <Text style={[styles.ruleKw, { color: colors.text }]} numberOfLines={1}>
                        “{kw}”
                      </Text>
                      {matches > 0 && (
                        <Text style={[styles.ruleMatches, { color: colors.textDim }]}>
                          Matches {matches} entr{matches === 1 ? 'y' : 'ies'}
                        </Text>
                      )}
                    </View>
                    <PressableScale
                      style={[
                        styles.catSwitchChip,
                        { backgroundColor: colors.surfaceLight, borderColor: glass.border },
                      ]}
                      onPress={() => handleCycleCategory(kw, cat)}
                      accessibilityRole="button"
                      accessibilityLabel={`Category ${cat} for ${kw}, tap to change`}
                    >
                      <Text style={[styles.catSwitchText, { color: colors.text }]}>{cat}</Text>
                    </PressableScale>
                    <PressableScale
                      style={styles.deleteBtn}
                      onPress={() => handleDeleteRule(kw)}
                      accessibilityRole="button"
                      accessibilityLabel={`Delete rule ${kw}`}
                    >
                      <IconTrash size={18} color={colors.danger} strokeWidth={2} />
                    </PressableScale>
                  </View>
                );
              })
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: GUTTER - 6,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.md,
  },
  backBtn: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { ...TEXT.title, flex: 1 },
  content: { paddingHorizontal: GUTTER },
  maxWidth: { maxWidth: 640, width: '100%', alignSelf: 'center', gap: SPACING.lg },
  intro: { ...TEXT.proseSm },
  card: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.md,
    ...ELEVATION.sm,
  },
  listCard: {
    paddingVertical: SPACING.xs,
    gap: 0,
  },
  cardLabel: { ...TEXT.labelSm },
  input: {
    borderRadius: RADII.sm,
    borderWidth: 1,
    paddingHorizontal: SPACING.lg,
    minHeight: 48,
    ...TEXT.body,
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  catChip: {
    minHeight: 44,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catChipText: { ...TEXT.labelSm },
  errorText: { ...TEXT.caption },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    minHeight: 48,
    borderRadius: RADII.sm,
  },
  addBtnText: { ...TEXT.button },
  applyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    minHeight: 50,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  applyText: { ...TEXT.button },
  emptyBox: {
    paddingVertical: SPACING.xl,
    alignItems: 'center',
    gap: SPACING.xs,
  },
  emptyTitle: { ...TEXT.rowTitle },
  emptyBody: { ...TEXT.label, textAlign: 'center' },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 58,
    paddingVertical: SPACING.sm,
  },
  dot: { width: 10, height: 10, borderRadius: RADII.pill },
  ruleInfo: { flex: 1, gap: 2 },
  ruleKw: { ...TEXT.rowTitle },
  ruleMatches: { ...TEXT.caption },
  catSwitchChip: {
    minHeight: 44,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.xs,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catSwitchText: { ...TEXT.label },
  deleteBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -SPACING.sm,
  },
});

export default CategorizationRulesScreen;
