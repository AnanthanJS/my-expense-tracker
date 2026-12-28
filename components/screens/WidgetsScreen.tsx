import React, { useMemo, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { WidgetPreview } from 'react-native-android-widget';
import { IconChevronLeft, IconLayoutGrid, IconPin } from '@tabler/icons-react-native';
import { GLASS, GUTTER, RADII, SPACING, TEXT, getElevation, tint } from '../../constants/theme';
import { useApp } from '../../context/AppContext';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useNavbarHeight } from '../../hooks/useNavbarHeight';
import { buildWidgetSnapshot, type WidgetName } from '../../utils/widgetSnapshot';
import { BudgetGaugeWidget } from '../../widgets/BudgetGaugeWidget';
import { LoansBillsWidget } from '../../widgets/LoansBillsWidget';
import { MonthlySpendWidget } from '../../widgets/MonthlySpendWidget';
import { QuickLogWidget } from '../../widgets/QuickLogWidget';
import { RecentExpensesWidget } from '../../widgets/RecentExpensesWidget';
import { WeeklyChartWidget } from '../../widgets/WeeklyChartWidget';
import { isAndroidWidgetAvailable, pinWidgetToHomeScreen } from '../../widgets/widgetSync';
import PressableScale from '../PressableScale';

interface WidgetsScreenProps {
  onBack: () => void;
}

interface WidgetCardConfig {
  name: WidgetName;
  title: string;
  subtitle: string;
  width: number;
  height: number;
}

const WIDGET_CARDS: WidgetCardConfig[] = [
  {
    name: 'MonthlySpendWidget',
    title: 'Monthly Spend',
    subtitle:
      '4×2 → 4×4 · Scales from compact budget bar to top categories, cashflow strip, 7-day chart & recent items.',
    width: 312,
    height: 196,
  },
  {
    name: 'QuickLogWidget',
    title: 'Quick Add & Smart Presets',
    subtitle:
      '2×1 → 4×2 · Resize wider/taller for 1-tap frequent expense presets and + Lent / + Borrowed / Analytics actions.',
    width: 312,
    height: 140,
  },
  {
    name: 'LoansBillsWidget',
    title: 'Loans & Bills',
    subtitle:
      '4×2 → 4×4 · Switch All / Bills / Loans tabs inline and mark recurring bills paid without opening the app.',
    width: 312,
    height: 204,
  },
  {
    name: 'BudgetGaugeWidget',
    title: 'Budget Gauge',
    subtitle: '2×2 · Circular progress ring showing % used, amount left, and quick-add button.',
    width: 150,
    height: 150,
  },
  {
    name: 'RecentExpensesWidget',
    title: 'Recent Expenses',
    subtitle: '4×3 · Live feed of your last 3–6 expenses and loans with relative dates.',
    width: 312,
    height: 196,
  },
  {
    name: 'WeeklyChartWidget',
    title: 'Weekly Spend Chart',
    subtitle: '4×2 · 7-day column chart with dashed average line, today highlight, and peak day.',
    width: 312,
    height: 150,
  },
];

const WidgetsScreen: React.FC<WidgetsScreenProps> = ({ onBack }) => {
  const { expenses, recurringExpenses, settings, showFeedback } = useApp();
  const { colors, isDark } = useAppTheme();
  const glass = isDark ? GLASS.dark : GLASS.light;
  const cardElevation = getElevation('sm', isDark);
  const navbarHeight = useNavbarHeight();

  const nativeAvailable = useMemo(() => isAndroidWidgetAvailable(), []);
  const [pinning, setPinning] = useState<WidgetName | null>(null);

  const snapshot = useMemo(
    () => buildWidgetSnapshot(expenses, recurringExpenses, settings, new Date()),
    [expenses, recurringExpenses, settings],
  );

  const WidgetPreviewComp = useMemo(() => {
    if (!nativeAvailable) return null;
    try {
      const mod = require('react-native-android-widget') as {
        WidgetPreview: typeof WidgetPreview;
      };
      return mod.WidgetPreview;
    } catch {
      return null;
    }
  }, [nativeAvailable]);

  const handlePin = async (name: WidgetName, title: string) => {
    setPinning(name);
    try {
      const requested = await pinWidgetToHomeScreen(name);
      if (requested) {
        showFeedback(`Follow your launcher prompt to place ${title}.`);
      } else {
        showFeedback(
          'Long-press your home screen and choose Widgets -> Expense Tracker to add it.',
          'warning',
        );
      }
    } finally {
      setPinning(null);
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
          Home screen widgets
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: navbarHeight + SPACING.xl }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.maxWidth}>
          <Text style={[styles.intro, { color: colors.textMuted }]}>
            {nativeAvailable
              ? 'Preview all 6 live home-screen widgets below and pin them to your Android launcher. Stretch any widget to reveal extra charts and actions.'
              : Platform.OS === 'android'
                ? 'Widgets require the built Android APK or dev client (`npx expo run:android` / `eas build`), not Expo Go.'
                : 'Android home-screen widgets are configured for your Android APK build.'}
          </Text>

          {WIDGET_CARDS.map((card) => (
            <View
              key={card.name}
              style={[
                styles.card,
                cardElevation,
                { backgroundColor: glass.card, borderColor: glass.border },
              ]}
            >
              <View style={styles.cardHeader}>
                <View style={[styles.iconWrap, { backgroundColor: tint(colors.primary, '1A') }]}>
                  <IconLayoutGrid size={18} color={colors.primary} strokeWidth={2} />
                </View>
                <View style={styles.cardTitleWrap}>
                  <Text style={[styles.cardTitle, { color: colors.text }]}>{card.title}</Text>
                  <Text style={[styles.cardSub, { color: colors.textDim }]}>{card.subtitle}</Text>
                </View>
              </View>

              {WidgetPreviewComp && (
                <View
                  style={[
                    styles.previewBox,
                    { backgroundColor: colors.surfaceLight, borderColor: glass.border },
                  ]}
                >
                  <WidgetPreviewComp
                    width={card.width}
                    height={card.height}
                    renderWidget={() => {
                      switch (card.name) {
                        case 'QuickLogWidget':
                          return (
                            <QuickLogWidget
                              snapshot={snapshot}
                              isDark={isDark}
                              width={card.width}
                              height={card.height}
                            />
                          );
                        case 'LoansBillsWidget':
                          return (
                            <LoansBillsWidget
                              snapshot={snapshot}
                              isDark={isDark}
                              height={card.height}
                              activeTab="all"
                            />
                          );
                        case 'BudgetGaugeWidget':
                          return (
                            <BudgetGaugeWidget
                              snapshot={snapshot}
                              isDark={isDark}
                              width={card.width}
                              height={card.height}
                            />
                          );
                        case 'RecentExpensesWidget':
                          return (
                            <RecentExpensesWidget
                              snapshot={snapshot}
                              isDark={isDark}
                              height={card.height}
                            />
                          );
                        case 'WeeklyChartWidget':
                          return (
                            <WeeklyChartWidget
                              snapshot={snapshot}
                              isDark={isDark}
                              width={card.width}
                              height={card.height}
                            />
                          );
                        case 'MonthlySpendWidget':
                        default:
                          return (
                            <MonthlySpendWidget
                              snapshot={snapshot}
                              isDark={isDark}
                              width={card.width}
                              height={card.height}
                            />
                          );
                      }
                    }}
                  />
                </View>
              )}

              {nativeAvailable && (
                <PressableScale
                  style={[styles.pinBtn, { backgroundColor: tint(colors.primary, '18') }]}
                  disabled={pinning !== null}
                  onPress={() => void handlePin(card.name, card.title)}
                  accessibilityRole="button"
                  accessibilityLabel={`Add ${card.title} widget to home screen`}
                >
                  <IconPin size={16} color={colors.primary} strokeWidth={2.2} />
                  <Text style={[styles.pinBtnText, { color: colors.primary }]}>
                    {pinning === card.name ? 'Requesting…' : 'Add to home screen'}
                  </Text>
                </PressableScale>
              )}
            </View>
          ))}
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
    paddingHorizontal: GUTTER,
    paddingVertical: SPACING.md,
  },
  backBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -SPACING.sm,
  },
  headerTitle: { ...TEXT.heading, flex: 1 },
  content: { paddingHorizontal: GUTTER, paddingTop: SPACING.xs },
  maxWidth: { maxWidth: 640, width: '100%', alignSelf: 'center' },
  intro: { ...TEXT.proseSm, marginBottom: SPACING.lg },
  card: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: SPACING.lg,
    marginBottom: SPACING.lg,
    gap: SPACING.md,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.md,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitleWrap: { flex: 1, gap: 2 },
  cardTitle: { ...TEXT.subheading },
  cardSub: { ...TEXT.caption },
  previewBox: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: SPACING.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    minHeight: 44,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.lg,
  },
  pinBtnText: { ...TEXT.buttonSm },
});

export default WidgetsScreen;
