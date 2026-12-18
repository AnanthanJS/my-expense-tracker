import React, { useState, useCallback, useMemo } from 'react';
import {
  IconChartBar,
  IconLayoutBottombar,
  IconPlus,
  IconArrowRight,
  IconCheck,
  IconFilter,
  IconFileExport,
  IconSettings,
  IconChartPie,
} from '@tabler/icons-react';
import type { TablerIconComponent } from '../constants/categories';
import { SCRIM_COLOR } from '../constants/theme';
import { useAppTheme } from '../hooks/useAppTheme';
import ModalPortal from './ModalPortal';

interface Step {
  title: string;
  description: string;
  icon: TablerIconComponent;
}

const STEPS: Step[] = [
  {
    title: 'Welcome to Expense Tracker',
    description:
      'Track daily expenses, budgets, savings, categories, and backups from one clean workspace.',
    icon: IconChartBar,
  },
  {
    title: 'Move Between Tabs',
    description:
      'Use the bottom navigation bar to move between Home, Expenses, Analytics, and Settings.',
    icon: IconLayoutBottombar,
  },
  {
    title: 'Add and Review',
    description:
      'Add expenses on Home, switch months, monitor your budget, and see category breakdowns automatically.',
    icon: IconPlus,
  },
  {
    title: 'See the Trends',
    description:
      'Analytics turns your spending into a category donut, weekly pace chart, and six-month trend.',
    icon: IconChartPie,
  },
  {
    title: 'Search and Filter',
    description:
      'Use Expenses to search, sort, filter by category or price, and spot active filters from the filter badge.',
    icon: IconFilter,
  },
  {
    title: 'Export and Import',
    description:
      'Export visible expenses as JSON, CSV, or printable PDF. Import JSON backups and choose whether to merge or replace.',
    icon: IconFileExport,
  },
  {
    title: 'Personalise Settings',
    description:
      'Set income, budget, currency, theme, and category limits — everything saves automatically as you edit.',
    icon: IconSettings,
  },
];

interface OnboardingModalProps {
  visible: boolean;
  onComplete: () => void;
}

const OnboardingModal: React.FC<OnboardingModalProps> = ({ visible, onComplete }) => {
  const { colors, glass } = useAppTheme();
  const [currentStep, setCurrentStep] = useState(0);

  const handleNext = useCallback(() => {
    if (currentStep < STEPS.length - 1) {
      setCurrentStep((s) => s + 1);
    } else {
      onComplete();
    }
  }, [currentStep, onComplete]);

  const progressWidth = useMemo(
    () => `${((currentStep + 1) / STEPS.length) * 100}%`,
    [currentStep],
  );

  if (!visible) return null;

  const step = STEPS[currentStep];
  const StepIcon = step.icon;

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-6 animate-scrim-in"
      style={{ backgroundColor: SCRIM_COLOR }}
    >
      <div
        className="w-full max-w-[420px] rounded-[32px] border p-8 flex flex-col items-center animate-fade-up"
        style={{
          backgroundColor: colors.surface,
          borderColor: glass.border,
          boxShadow: glass.shadowLg,
        }}
      >
        <div
          className="h-1 w-[100px] rounded-full mb-8 overflow-hidden"
          style={{ backgroundColor: colors.surfaceLight }}
        >
          <div
            className="h-full anim-bar"
            style={{ backgroundColor: colors.primary, width: progressWidth }}
          />
        </div>

        <div className="flex flex-col items-center mb-8">
          <div
            className="w-[100px] h-[100px] rounded-full flex items-center justify-center mb-6"
            style={{ backgroundColor: colors.surfaceLight }}
          >
            <StepIcon size={48} color={colors.primary} stroke={2} />
          </div>
          <h2 className="font-display text-[24px] leading-[30px] font-bold text-center m-0 mb-4" style={{ color: colors.text }}>
            {step.title}
          </h2>
          <p className="text-[15px] leading-[22px] text-center px-2 m-0" style={{ color: colors.textMuted }}>
            {step.description}
          </p>
        </div>

        <div className="flex items-center justify-between w-full">
          <button
            type="button"
            onClick={onComplete}
            aria-label="Skip guide"
            className="min-h-[44px] min-w-[44px] px-3 text-[13px] font-semibold cursor-pointer pressable-scale"
            style={{ color: colors.textDim }}
          >
            Skip
          </button>

          <button
            type="button"
            onClick={handleNext}
            aria-label={currentStep === STEPS.length - 1 ? 'Finish guide' : 'Next step'}
            className="px-6 min-h-[48px] py-3 rounded-[16px] min-w-[140px] flex items-center justify-center gap-2 text-[17px] font-semibold cursor-pointer pressable-scale"
            style={{
              background: glass.primaryGradient,
              color: colors.onPrimary,
              boxShadow: glass.shadowMd,
            }}
          >
            <span>{currentStep === STEPS.length - 1 ? 'Get Started' : 'Next'}</span>
            {currentStep === STEPS.length - 1 ? (
              <IconCheck size={20} color={colors.onPrimary} stroke={2.5} />
            ) : (
              <IconArrowRight size={20} color={colors.onPrimary} stroke={2.5} />
            )}
          </button>
        </div>
      </div>
      </div>
    </ModalPortal>
  );
};

export default OnboardingModal;
