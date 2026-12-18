import React, { useCallback } from 'react';
import { FREQUENCIES, frequencyLabel } from '../utils/recurrence';
import type { Frequency } from '../utils/recurrence';
import { maskDate, validateDate } from '../utils/dateInput';
import { DURATION, EASING } from '../constants/motion';
import { useAppTheme } from '../hooks/useAppTheme';
import { useMotion, triggerHaptic } from '../hooks/useMotion';

interface RecurrenceFieldsProps {
  frequency: Frequency;
  onFrequencyChange: (frequency: Frequency) => void;
  nextDueDate: string;
  onNextDueDateChange: (date: string) => void;
  dateError?: string | null;
  idPrefix?: string;
}

const RecurrenceFields: React.FC<RecurrenceFieldsProps> = ({
  frequency,
  onFrequencyChange,
  nextDueDate,
  onNextDueDateChange,
  dateError,
  idPrefix = 'recurrence',
}) => {
  const { colors, glass } = useAppTheme();
  const { reducedMotion } = useMotion();

  const handleDateChange = useCallback(
    (raw: string) => onNextDueDateChange(maskDate(raw)),
    [onNextDueDateChange],
  );

  const formatError = dateError ?? validateDate(nextDueDate);
  const activeIdx = Math.max(0, FREQUENCIES.indexOf(frequency));

  return (
    <div>
      <label className="block text-[12px] font-medium mb-2 mt-3" style={{ color: colors.textMuted }}>
        Frequency
      </label>
      <div
        className="relative grid grid-cols-3 rounded-[14px] p-1 gap-1 mt-1"
        style={{ backgroundColor: colors.surfaceLight }}
        role="radiogroup"
        aria-label="Repeat frequency"
      >
        <div
          aria-hidden="true"
          className="absolute top-1 bottom-1 left-1 rounded-[10px] pointer-events-none"
          style={{
            width: 'calc((100% - 16px) / 3)',
            backgroundColor: colors.primary,
            boxShadow: glass.shadow,
            transform: `translateX(calc(${activeIdx * 100}% + ${activeIdx * 4}px))`,
            transition: reducedMotion ? 'none' : `transform ${DURATION.standard}ms ${EASING.out}`,
          }}
        />
        {FREQUENCIES.map((option) => {
          const isSelected = frequency === option;
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={`${frequencyLabel(option)} frequency`}
              onClick={() => {
                triggerHaptic('light');
                onFrequencyChange(option);
              }}
              className="relative z-10 min-h-[44px] rounded-[10px] text-[15px] font-semibold flex items-center justify-center cursor-pointer transition-colors pressable-scale"
              style={{
                color: isSelected ? colors.onPrimary : colors.textMuted,
              }}
            >
              {frequencyLabel(option)}
            </button>
          );
        })}
      </div>

      <label
        htmlFor={`${idPrefix}-next-due`}
        className="block text-[12px] font-medium mb-2 mt-3"
        style={{ color: colors.textMuted }}
      >
        Next Due Date (YYYY-MM-DD)
      </label>
      <input
        id={`${idPrefix}-next-due`}
        type="text"
        inputMode="numeric"
        maxLength={10}
        value={nextDueDate}
        onChange={(e) => handleDateChange(e.target.value)}
        placeholder="2026-09-01"
        className="w-full rounded-[12px] p-4 text-[15px] outline-none"
        style={{
          backgroundColor: colors.surfaceLight,
          color: colors.text,
          border: formatError ? `1px solid ${colors.danger}` : '1px solid transparent',
        }}
      />
      {formatError && (
        <p className="text-[12px] mt-2 m-0" style={{ color: colors.dangerText }} aria-live="polite">
          {formatError}
        </p>
      )}
    </div>
  );
};

export default React.memo(RecurrenceFields);
