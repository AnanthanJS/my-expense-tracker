import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { IconChevronLeft, IconChevronRight, IconChevronDown } from '@tabler/icons-react';
import { SCRIM_COLOR } from '../constants/theme';
import { useAppTheme } from '../hooks/useAppTheme';
import { triggerHaptic } from '../hooks/useMotion';
import { getMonthName } from '../utils/storage';
import ModalPortal from './ModalPortal';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MIN_YEAR = 1970;

interface MonthPillProps {
  selectedDate: Date;
  onDateChange: (date: Date) => void;
}

const MonthPill: React.FC<MonthPillProps> = ({ selectedDate, onDateChange }) => {
  const { colors, glass } = useAppTheme();

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(selectedDate.getFullYear());
  const [today, setToday] = useState(() => new Date());

  useEffect(() => {
    const syncToday = () => setToday(new Date());
    const msUntilMidnight = () => {
      const now = new Date();
      const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
      return Math.max(1000, next.getTime() - now.getTime());
    };
    let timer = setTimeout(() => {
      syncToday();
      timer = setTimeout(syncToday, msUntilMidnight());
    }, msUntilMidnight());
    const onVis = () => {
      if (document.visibilityState === 'visible') syncToday();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const monthName = useMemo(() => getMonthName(selectedDate), [selectedDate]);

  const isBeforeMin = (year: number, month: number) =>
    year < MIN_YEAR || (year === MIN_YEAR && month < 0);

  const isFuture = (year: number, month: number) =>
    year > today.getFullYear() || (year === today.getFullYear() && month > today.getMonth());

  const prevDisabled =
    selectedDate.getFullYear() <= MIN_YEAR && selectedDate.getMonth() === 0;
  const nextDisabled = isFuture(selectedDate.getFullYear(), selectedDate.getMonth() + 1);

  const step = useCallback(
    (delta: number) => {
      const next = new Date(selectedDate);
      next.setMonth(next.getMonth() + delta);
      if (next.getFullYear() < MIN_YEAR) return;
      if (isFuture(next.getFullYear(), next.getMonth())) return;
      triggerHaptic('light');
      onDateChange(next);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedDate, onDateChange, today],
  );

  const openPicker = useCallback(() => {
    setToday(new Date());
    setPickerYear(selectedDate.getFullYear());
    setPickerOpen(true);
  }, [selectedDate]);

  const choose = useCallback(
    (month: number) => {
      if (isBeforeMin(pickerYear, month) || isFuture(pickerYear, month)) return;
      triggerHaptic('light');
      onDateChange(new Date(pickerYear, month, 1));
      setPickerOpen(false);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pickerYear, onDateChange, today],
  );

  return (
    <>
      <div
        className="flex items-center rounded-[20px] border px-1 mb-4"
        style={{
          backgroundColor: glass.card,
          borderColor: glass.border,
          boxShadow: glass.shadow,
        }}
      >
        <button
          type="button"
          onClick={() => step(-1)}
          disabled={prevDisabled}
          aria-label="Previous month"
          className={`min-w-[44px] min-h-[52px] flex items-center justify-center ${
            prevDisabled ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer pressable-scale'
          }`}
        >
          <IconChevronLeft size={22} color={colors.textMuted} stroke={2.2} />
        </button>

        <button
          type="button"
          onClick={openPicker}
          aria-label={`${monthName}. Change month`}
          className="flex-1 flex items-center justify-center gap-2 min-h-[52px] cursor-pointer pressable-scale"
        >
          <span className="font-display text-[17px] leading-[22px] font-semibold truncate" style={{ color: colors.text }}>
            {monthName}
          </span>
          <IconChevronDown size={18} color={colors.textMuted} stroke={2.2} />
        </button>

        <button
          type="button"
          onClick={() => step(1)}
          disabled={nextDisabled}
          aria-label="Next month"
          className={`min-w-[44px] min-h-[52px] flex items-center justify-center ${
            nextDisabled ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer pressable-scale'
          }`}
        >
          <IconChevronRight size={22} color={colors.textMuted} stroke={2.2} />
        </button>
      </div>

      {pickerOpen && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-6 animate-scrim-in"
          style={{ backgroundColor: SCRIM_COLOR }}
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="w-full max-w-[380px] rounded-[24px] border p-4 animate-fade-up"
            style={{
              backgroundColor: colors.surface,
              borderColor: glass.border,
              boxShadow: glass.shadowLg,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <button
                type="button"
                onClick={() => setPickerYear((y) => Math.max(MIN_YEAR, y - 1))}
                disabled={pickerYear <= MIN_YEAR}
                aria-label="Previous year"
                className={`min-w-[44px] min-h-[48px] flex items-center justify-center ${
                  pickerYear <= MIN_YEAR ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer pressable-scale'
                }`}
              >
                <IconChevronLeft size={22} color={colors.textMuted} stroke={2.2} />
              </button>
              <span className="font-display text-[20px] font-semibold" style={{ color: colors.text }}>
                {pickerYear}
              </span>
              <button
                type="button"
                onClick={() => setPickerYear((y) => y + 1)}
                disabled={pickerYear >= today.getFullYear()}
                aria-label="Next year"
                className={`min-w-[44px] min-h-[48px] flex items-center justify-center ${
                  pickerYear >= today.getFullYear() ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer pressable-scale'
                }`}
              >
                <IconChevronRight size={22} color={colors.textMuted} stroke={2.2} />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {MONTHS.map((label, index) => {
                const active =
                  pickerYear === selectedDate.getFullYear() && index === selectedDate.getMonth();
                const disabled = isFuture(pickerYear, index);
                return (
                  <button
                    key={label}
                    type="button"
                    disabled={disabled}
                    onClick={() => choose(index)}
                    aria-label={`${label} ${pickerYear}`}
                    className={`min-h-[48px] rounded-[12px] text-[15px] font-medium flex items-center justify-center transition-colors ${
                      disabled ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer pressable-scale'
                    }`}
                    style={{
                      backgroundColor: active ? colors.primary : 'transparent',
                      color: active ? colors.onPrimary : colors.text,
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
          </div>
        </ModalPortal>
      )}
    </>
  );
};

export default React.memo(MonthPill);
