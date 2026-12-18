import React, { useMemo } from 'react';
import { IconClockExclamation, IconChevronRight } from '@tabler/icons-react';
import { calloutBorder, calloutTint, tint } from '../constants/theme';
import { useAppTheme } from '../hooks/useAppTheme';
import { formatCurrencyCompact } from '../utils/formatCurrency';
import { toLocalISODate } from '../utils/formatDate';
import { dueLabel, loanState, loansNeedingAttention } from '../utils/loans';
import type { Expense } from '../utils/storage';

interface LoansDueProps {
  expenses: Expense[];
  currency: string;
  onSeeAll: () => void;
}

const LoansDue: React.FC<LoansDueProps> = ({ expenses, currency, onSeeAll }) => {
  const { colors, isDark } = useAppTheme();
  const today = toLocalISODate(new Date());

  const attention = useMemo(() => loansNeedingAttention(expenses, today), [expenses, today]);
  if (attention.length === 0) return null;

  const overdueCount = attention.filter((e) => loanState(e.loan!, today) === 'overdue').length;
  const tone = overdueCount > 0 ? colors.danger : colors.warning;
  const topLoan = attention[0];
  const topAction = topLoan.loan!.direction === 'lent' ? 'owed by' : 'you owe';

  return (
    <section
      aria-label="Loans due soon"
      className="rounded-[20px] border p-4 mb-4 animate-fade-up"
      style={{
        backgroundColor: calloutTint(tone, isDark),
        borderColor: calloutBorder(tone, isDark),
      }}
    >
      <div className="flex items-center gap-2.5">
        <div
          className={`w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0 ${
            overdueCount > 0 ? 'animate-overdue-once' : ''
          }`}
          style={{ backgroundColor: tint(tone, '22') }}
        >
          <IconClockExclamation size={20} color={tone} stroke={2.2} />
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-[15px] font-semibold m-0 truncate" style={{ color: colors.text }}>
            {overdueCount > 0
              ? `${overdueCount} overdue loan${overdueCount === 1 ? '' : 's'}`
              : `${attention.length} loan${attention.length === 1 ? '' : 's'} due soon`}
          </p>
          <p className="text-[12px] leading-[16px] m-0 mt-0.5 line-clamp-2 tabular-nums" style={{ color: colors.textMuted }}>
            {formatCurrencyCompact(topLoan.amount, currency)} {topAction} {topLoan.contact?.name} ·{' '}
            {dueLabel(topLoan.loan!, today)}
            {attention.length > 1 ? ` (+${attention.length - 1} more)` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={onSeeAll}
          aria-label="See all loans"
          className="shrink-0 flex items-center gap-0.5 min-h-[44px] px-1.5 text-[13px] font-semibold cursor-pointer pressable-scale"
          style={{ color: colors.primary }}
        >
          <span>See all</span>
          <IconChevronRight size={15} stroke={2.4} />
        </button>
      </div>
    </section>
  );
};

export default React.memo(LoansDue);
