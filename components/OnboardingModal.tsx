import React, { useState, useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, Modal } from 'react-native';
import type { DimensionValue } from 'react-native';
import {
  IconChartBar,
  IconSwipe,
  IconPlus,
  IconArrowRight,
  IconCheck,
  IconFilter,
  IconFileExport,
  IconSettings,
  IconChartPie,
} from '@tabler/icons-react-native';
import type { IconProps } from '@tabler/icons-react-native';
import { TEXT, RADII, SPACING, SCRIM_COLOR, getElevation } from '../constants/theme';
import { useAppTheme } from '../hooks/useAppTheme';
import PressableScale from './PressableScale';

interface Step {
  title: string;
  description: string;
  icon: React.FC<IconProps>;
}

const STEPS: Step[] = [
  {
    title: 'Welcome to Expense Tracker',
    description: 'Track daily spending, loans with contacts, budgets, cashflow, and backups in one private workspace.',
    icon: IconChartBar,
  },
  {
    title: 'Move Between Tabs',
    description: 'Use the bottom tabs or swipe left and right to move between Home, Expenses, Analytics, and Settings.',
    icon: IconSwipe,
  },
  {
    title: 'Add and Tag Contacts',
    description: 'Log expenses on Home, tag people from contacts or mark I lent / I borrowed, and monitor budgets automatically.',
    icon: IconPlus,
  },
  {
    title: 'See the Trends',
    description: 'Analytics turns your spending into category donuts, weekly pace bars, and six-month income vs spend cashflow.',
    icon: IconChartPie,
  },
  {
    title: 'Search, Filter & Loans',
    description: 'Use Expenses to search, filter by date or category, swipe to delete, or switch to Loans to settle what is owed.',
    icon: IconFilter,
  },
  {
    title: 'Export, Import & Bank CSV',
    description: 'Export JSON, CSV, or printable PDFs, import bank statement CSVs with duplicate detection, or back up offline anytime.',
    icon: IconFileExport,
  },
  {
    title: 'Personalise Settings',
    description: 'Set income, budget, savings goal, auto-categorization rules, and access About & backups right inside Settings.',
    icon: IconSettings,
  },
];

interface OnboardingModalProps {
  visible: boolean;
  onComplete: () => void;
}

const OnboardingModal: React.FC<OnboardingModalProps> = ({ visible, onComplete }) => {
  const { colors, isDark } = useAppTheme();
  const [currentStep, setCurrentStep] = useState(0);
  const elevation = getElevation('lg', isDark);

  const handleNext = useCallback(() => {
    if (currentStep < STEPS.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      onComplete();
    }
  }, [currentStep, onComplete]);

  const step = STEPS[currentStep];
  const progressWidth = useMemo<DimensionValue>(
    () => `${((currentStep + 1) / STEPS.length) * 100}%`,
    [currentStep],
  );
  const StepIcon = step.icon;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onComplete}
    >
      <View style={styles.overlay}>
        <View
          style={[
            styles.container,
            elevation,
            { backgroundColor: colors.surface, borderColor: colors.surfaceLight },
          ]}
        >
          {/* Progress Bar */}
          <View style={[styles.progressContainer, { backgroundColor: colors.surfaceLight }]}>
            <View style={[styles.progressBar, { backgroundColor: colors.primary, width: progressWidth }]} />
          </View>

          <View style={styles.content}>
            <View style={[styles.iconCircle, { backgroundColor: colors.surfaceLight }]}>
              <StepIcon size={48} color={colors.primary} strokeWidth={2} />
            </View>
            <Text style={[styles.title, { color: colors.text }]}>{step.title}</Text>
            <Text style={[styles.description, { color: colors.textMuted }]}>{step.description}</Text>
          </View>

          <View style={styles.footer}>
            <PressableScale
              onPress={onComplete}
              style={styles.skipBtn}
              accessibilityLabel="Skip guide"
              accessibilityRole="button"
            >
              <Text style={[styles.skipText, { color: colors.textDim }]}>Skip</Text>
            </PressableScale>

            <PressableScale
              onPress={handleNext}
              style={[styles.nextBtn, { backgroundColor: colors.primary }]}
              accessibilityLabel={currentStep === STEPS.length - 1 ? 'Finish guide' : 'Next step'}
              accessibilityRole="button"
            >
              <Text style={[styles.nextText, { color: colors.onPrimary }]}>
                {currentStep === STEPS.length - 1 ? 'Get Started' : 'Next'}
              </Text>
              {currentStep === STEPS.length - 1 ? (
                <IconCheck size={20} color={colors.onPrimary} strokeWidth={2.5} style={styles.nextIcon} />
              ) : (
                <IconArrowRight size={20} color={colors.onPrimary} strokeWidth={2.5} style={styles.nextIcon} />
              )}
            </PressableScale>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: SCRIM_COLOR,
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  container: {
    borderRadius: RADII.xxl,
    padding: SPACING.xxl,
    borderWidth: 1,
    alignItems: 'center',
  },
  progressContainer: {
    height: 4,
    width: 100,
    borderRadius: RADII.pill,
    marginBottom: SPACING.xxl,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
  },
  content: {
    alignItems: 'center',
    marginBottom: SPACING.xxl,
  },
  iconCircle: {
    width: 100,
    height: 100,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.xl,
  },
  title: {
    ...TEXT.title,
    textAlign: 'center',
    marginBottom: SPACING.lg,
  },
  description: {
    ...TEXT.proseLg,
    textAlign: 'center',
    paddingHorizontal: SPACING.sm,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    gap: SPACING.md,
  },
  skipBtn: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: SPACING.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipText: {
    ...TEXT.buttonSm,
  },
  nextBtn: {
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    minHeight: 48,
    borderRadius: RADII.md,
    minWidth: 140,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextText: {
    ...TEXT.button,
  },
  nextIcon: {
    marginLeft: SPACING.sm,
  },
});

export default OnboardingModal;
