import React, { useMemo, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { WidgetPreview } from 'react-native-android-widget';
import { IconChevronLeft } from '@tabler/icons-react-native';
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
  isNew?: boolean;
}

const WIDGET_CARDS: WidgetCardConfig[] = [
  {
    name: 'MonthlySpendWidget',
    title: 'Monthly Spend',
    subtitle: 'Budget, categories, week',
    width: 312,
    height: 196,
  },
  {
    name: 'QuickLogWidget',
    title: 'Quick Add',
    subtitle: 'Today and one-tap presets',
    width: 312,
    height: 140,
  },
  {
    name: 'LoansBillsWidget',
    title: 'Loans & Bills',
    subtitle: 'Mark bills paid',
    width: 312,
    height: 204,
  },
  {
    name: 'BudgetGaugeWidget',
    title: 'Budget Gauge',
    subtitle: '2×2 progress ring',
    width: 150,
    height: 150,
    isNew: true,
  },
  {
    name: 'RecentExpensesWidget',
    title: 'Recent Expenses',
    subtitle: 'Latest 3–6 entries',
    width: 312,
    height: 224,
    isNew: true,
  },
  {
    name: 'WeeklyChartWidget',
    title: 'Weekly Spend Chart',
    subtitle: '4×2, last 7 days',
    width: 312,
    height: 148,
    isNew: true,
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
  const [expandedPreview, setExpandedPreview] = useState<WidgetName | null>(null);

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
          <Text style={[styles.intro, { color: colors.textDim }]}>
            {nativeAvailable
              ? 'Pin a widget, then resize it to see more.'
              : Platform.OS === 'android'
                ? 'Widgets require the built Android APK or dev client (`npx expo run:android` / `eas build`), not Expo Go.'
                : 'Android home-screen widgets are configured for your Android APK build.'}
          </Text>

          {WIDGET_CARDS.map((card) => {
            const isExpanded = expandedPreview === card.name;
            return (
              <View
                key={card.name}
                style={[
                  styles.card,
                  cardElevation,
                  { backgroundColor: glass.card, borderColor: glass.border },
                ]}
              >
                <PressableScale
                  style={styles.cardRow}
                  onPress={() =>
                    WidgetPreviewComp
                      ? setExpandedPreview((prev) => (prev === card.name ? null : card.name))
                      : undefined
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`${card.title}. ${card.subtitle}. Tap to preview.`}
                >
                  <View style={styles.cardTitleWrap}>
                    <View style={styles.titleRow}>
                      <Text style={[styles.cardTitle, { color: colors.text }]}>{card.title}</Text>
                      {card.isNew && (
                        <View style={[styles.newBadge, { backgroundColor: colors.primary }]}>
                          <Text style={[styles.newBadgeText, { color: colors.onPrimary }]}>New</Text>
                        </View>
                      )}
                    </View>
                    <Text style={[styles.cardSub, { color: colors.textDim }]}>{card.subtitle}</Text>
                  </View>

                  {nativeAvailable && (
                    <PressableScale
                      style={[
                        styles.pinBtn,
                        { backgroundColor: tint(colors.primary, '1C') },
                      ]}
                      disabled={pinning !== null}
                      onPress={() => void handlePin(card.name, card.title)}
                      accessibilityRole="button"
                      accessibilityLabel={`Pin ${card.title} widget`}
                    >
                      <Text style={[styles.pinBtnText, { color: colors.primary }]}>
                        {pinning === card.name ? '…' : 'Pin'}
                      </Text>
                    </PressableScale>
                  )}
                </PressableScale>

                {isExpanded && WidgetPreviewComp && (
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
              </View>
            );
          })}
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
  intro: { ...TEXT.prose, marginBottom: SPACING.lg },
  card: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md + 2,
    marginBottom: SPACING.md,
    gap: SPACING.md,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  cardTitleWrap: { flex: 1, gap: 3 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  cardTitle: { ...TEXT.subheading },
  newBadge: {
    borderRadius: RADII.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  newBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  cardSub: { ...TEXT.caption },
  previewBox: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: SPACING.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 68,
    minHeight: 38,
    borderRadius: RADII.pill,
    paddingHorizontal: SPACING.lg,
  },
  pinBtnText: { ...TEXT.buttonSm },
});

export default WidgetsScreen;
