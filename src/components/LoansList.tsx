import React, { useMemo, useState } from 'react';
import {
  IconArrowsLeftRight,
  IconCheck,
  IconChevronDown,
  IconChevronUp,
  IconRotateClockwise,
  IconUser,
} from '@tabler/icons-react';
import { tint } from '../constants/theme';
import { useAppTheme } from '../hooks/useAppTheme';
import { formatCurrency, formatCurrencyCompact } from '../utils/formatCurrency';
import { formatDate, toLocalISODate } from '../utils/formatDate';
import { dueLabel, loanState, summarizeLoans } from '../utils/loans';
import type { Expense } from '../utils/storage';

interface LoansListProps {
  expenses: Expense[];
  currency: string;
  onEdit: (expense: Expense) => void;
  onSettle: (id: string) => void;
  onReopen: (id: string) => void;
}

const LoansList: React.FC<LoansListProps> = ({
  expenses,
  currency,
  onEdit,
  onSettle,
  onReopen,
}) => {
  const { colors, glass } = useAppTheme();
  const [settledExpanded, setSettledExpanded] = useState(false);

  const today = toLocalISODate(new Date());
  const summary = useMemo(() => summarizeLoans(expenses, today), [expenses, today]);

  const settledLoans = useMemo(
    () =>
      expenses
        .filter((e) => e.loan && e.contact && e.loan.settledOn)
        .sort((a, b) => (b.loan!.settledOn ?? '').localeCompare(a.loan!.settledOn ?? '')),
    [expenses],
  );

  const hasAnyLoans = summary.groups.length > 0 || settledLoans.length > 0;

  if (!hasAnyLoans) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center gap-3 animate-fade-up">
        <div
          className="w-16 h-16 rounded-full flex items-center justify-center animate-float"
          style={{ backgroundColor: tint(colors.primary, '16') }}
        >
          <IconArrowsLeftRight size={32} color={colors.primary} stroke={1.6} />
        </div>
        <p className="font-display text-[17px] font-semibold m-0" style={{ color: colors.textMuted }}>
          No loans tracked yet
        </p>
        <p className="text-[15px] max-w-[300px] m-0" style={{ color: colors.textDim }}>
          Tag a contact when adding an entry and choose &ldquo;I lent&rdquo; or &ldquo;I borrowed&rdquo; to track balances here.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 animate-fade-up">
      {/* Summary Header Card */}
      <section
        className="rounded-[20px] border p-4"
        style={{
          backgroundColor: glass.card,
          borderColor: glass.border,
          boxShadow: glass.shadow,
        }}
      >
        <div className="flex items-stretch">
          <div className="flex-1 min-w-0 flex flex-col gap-0.5">
            <span className="text-[12px] leading-[16px]" style={{ color: colors.textDim }}>
              Owed to you
            </span>
            <span
              className="font-display text-[20px] leading-[26px] font-bold tabular-nums truncate"
              style={{ color: summary.totalLent > 0 ? colors.successText : colors.text }}
            >
              {formatCurrencyCompact(summary.totalLent, currency)}
            </span>
          </div>

          <div className="w-[1px] mx-3" style={{ backgroundColor: colors.surfaceLight }} />

          <div className="flex-1 min-w-0 flex flex-col gap-0.5">
            <span className="text-[12px] leading-[16px]" style={{ color: colors.textDim }}>
              You owe
            </span>
            <span
              className="font-display text-[20px] leading-[26px] font-bold tabular-nums truncate"
              style={{ color: summary.totalBorrowed > 0 ? colors.dangerText : colors.text }}
            >
              {formatCurrencyCompact(summary.totalBorrowed, currency)}
            </span>
          </div>
        </div>

        {(summary.overdueCount > 0 || summary.dueSoonCount > 0) && (
          <div className="mt-3 pt-3 border-t flex items-center gap-3 text-[12px] font-medium" style={{ borderColor: colors.surfaceLight }}>
            {summary.overdueCount > 0 && (
              <span style={{ color: colors.dangerText }}>
                {summary.overdueCount} overdue
              </span>
            )}
            {summary.overdueCount > 0 && summary.dueSoonCount > 0 && (
              <span style={{ color: colors.textDim }} aria-hidden="true">·</span>
            )}
            {summary.dueSoonCount > 0 && (
              <span style={{ color: colors.warningText }}>
                {summary.dueSoonCount} due within 7 days
              </span>
            )}
          </div>
        )}
      </section>

      {/* Open Loans Grouped by Contact */}
      {summary.groups.map((group) => {
        const netLabel =
          group.net > 0
            ? `Owes you ${formatCurrencyCompact(group.net, currency)}`
            : group.net < 0
            ? `You owe ${formatCurrencyCompact(Math.abs(group.net), currency)}`
            : 'Even';
        const netColor =
          group.net > 0 ? colors.successText : group.net < 0 ? colors.dangerText : colors.textMuted;

        return (
          <section
            key={group.key}
            className="rounded-[20px] border p-4 flex flex-col gap-3"
            style={{
              backgroundColor: glass.card,
              borderColor: glass.border,
              boxShadow: glass.shadow,
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                  style={{ backgroundColor: tint(colors.primary, '18') }}
                >
                  <IconUser size={18} color={colors.primary} stroke={2} />
                </div>
                <h3 className="font-display text-[17px] font-semibold truncate m-0" style={{ color: colors.text }}>
                  {group.contactName}
                </h3>
              </div>
              <span className="text-[13px] font-semibold tabular-nums shrink-0" style={{ color: netColor }}>
                {netLabel}
              </span>
            </div>

            <div className="flex flex-col">
              {group.loans.map((item, idx) => {
                const loan = item.loan!;
                const state = loanState(loan, today);
                const dueText = dueLabel(loan, today);
                const dueTone =
                  state === 'overdue'
                    ? colors.dangerText
                    : state === 'due-soon'
                    ? colors.warningText
                    : colors.textDim;
                const actionLabel = loan.direction === 'lent' ? 'Got it back' : 'Paid back';

                return (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 py-3"
                    style={
                      idx > 0 ? { borderTop: `1px solid ${colors.surfaceLight}` } : undefined
                    }
                  >
                    <button
                      type="button"
                      onClick={() => onEdit(item)}
                      className="flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <p className="text-[15px] font-medium truncate m-0" style={{ color: colors.text }}>
                        {item.description}
                      </p>
                      <p className="text-[12px] truncate m-0 mt-0.5" style={{ color: colors.textDim }}>
                        {loan.direction === 'lent' ? 'You lent' : 'You borrowed'} · {formatDate(item.date)}
                      </p>
                      <p
                        className={`text-[12px] font-semibold m-0 mt-0.5 ${
                          state === 'overdue' ? 'animate-overdue-once' : ''
                        }`}
                        style={{ color: dueTone }}
                      >
                        {dueText}
                      </p>
                    </button>

                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <span className="text-[15px] font-semibold tabular-nums" style={{ color: colors.text }}>
                        {formatCurrency(item.amount, currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSettle(item.id)}
                        aria-label={`${actionLabel} for ${item.description}`}
                        className="min-h-[44px] px-3 rounded-[10px] flex items-center gap-1.5 text-[12px] font-semibold cursor-pointer pressable-scale"
                        style={{
                          backgroundColor: tint(colors.success, '1A'),
                          color: colors.successText,
                        }}
                      >
                        <IconCheck size={14} stroke={2.6} />
                        <span>{actionLabel}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

      {/* Collapsible Settled Loans */}
      {settledLoans.length > 0 && (
        <section
          className="rounded-[20px] border px-4 py-2"
          style={{
            backgroundColor: glass.card,
            borderColor: glass.border,
            boxShadow: glass.shadow,
          }}
        >
          <button
            type="button"
            onClick={() => setSettledExpanded((v) => !v)}
            aria-expanded={settledExpanded}
            className="w-full min-h-[48px] flex items-center justify-between text-left cursor-pointer"
          >
            <span className="text-[15px] font-semibold" style={{ color: colors.textMuted }}>
              Settled ({settledLoans.length})
            </span>
            {settledExpanded ? (
              <IconChevronUp size={18} color={colors.textDim} />
            ) : (
              <IconChevronDown size={18} color={colors.textDim} />
            )}
          </button>

          {settledExpanded && (
            <div className="flex flex-col pb-2 animate-fade-up">
              {settledLoans.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 py-3"
                  style={
                    idx > 0 ? { borderTop: `1px solid ${colors.surfaceLight}` } : undefined
                  }
                >
                  <button
                    type="button"
                    onClick={() => onEdit(item)}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <p className="text-[15px] font-medium truncate m-0" style={{ color: colors.textMuted }}>
                      {item.description}
                    </p>
                    <p className="text-[12px] truncate m-0 mt-0.5" style={{ color: colors.textDim }}>
                      {item.loan?.direction === 'lent' ? 'Lent to' : 'Borrowed from'}{' '}
                      {item.contact?.name} · Settled {formatDate(item.loan!.settledOn!)}
                    </p>
                  </button>
                  <span className="text-[13px] font-semibold tabular-nums shrink-0" style={{ color: colors.textMuted }}>
                    {formatCurrency(item.amount, currency)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onReopen(item.id)}
                    aria-label={`Reopen ${item.description}`}
                    className="min-h-[44px] px-3 rounded-[10px] flex items-center gap-1.5 text-[12px] font-semibold cursor-pointer pressable-scale"
                    style={{ backgroundColor: colors.surfaceLight, color: colors.textMuted }}
                  >
                    <IconRotateClockwise size={14} stroke={2.2} />
                    <span>Reopen</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

export default React.memo(LoansList);
