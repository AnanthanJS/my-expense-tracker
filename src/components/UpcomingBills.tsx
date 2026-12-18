import React, { useMemo, useState } from 'react';
import { IconCheck, IconX } from '@tabler/icons-react';
import { useAppTheme } from '../hooks/useAppTheme';
import { useApp } from '../context/AppContext';
import { SCRIM_COLOR } from '../constants/theme';
import type { RecurringExpense } from '../utils/storage';
import { parseExpenseDate, toLocalISODate } from '../utils/formatDate';
import { formatCurrency } from '../utils/formatCurrency';
import { advance } from '../utils/recurrence';
import { parsePositiveMoney } from '../utils/expenseRules';
import { getUpcomingBillsStatus } from '../utils/insights';
import ModalPortal from './ModalPortal';

const UpcomingBills: React.FC = () => {
  const { recurringExpenses, addExpense, editRecurringExpense, settings } = useApp();
  const currency = settings.currency;
  const { colors, glass } = useAppTheme();

  const [payingBill, setPayingBill] = useState<RecurringExpense | null>(null);
  const [variableAmount, setVariableAmount] = useState('');
  const [amountError, setAmountError] = useState<string | null>(null);

  const upcoming = useMemo(
    () => getUpcomingBillsStatus(recurringExpenses).upcoming,
    [recurringExpenses],
  );

  const processPayment = (bill: RecurringExpense, amount: number) => {
    void addExpense({
      description: bill.description,
      amount,
      category: bill.category,
      date: toLocalISODate(new Date()),
    });

    const currentDue = parseExpenseDate(bill.nextDueDate);
    const nextDue = advance(currentDue, bill.frequency);

    void editRecurringExpense({
      ...bill,
      nextDueDate: toLocalISODate(nextDue),
    });

    setPayingBill(null);
    setAmountError(null);
  };

  const handlePayClick = (bill: RecurringExpense) => {
    if (bill.isVariableAmount) {
      setPayingBill(bill);
      setVariableAmount('');
      setAmountError(null);
    } else {
      processPayment(bill, bill.amount);
    }
  };

  const submitVariablePayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingBill) return;
    const amt = parsePositiveMoney(variableAmount);
    if (amt === null) {
      setAmountError('Enter an amount greater than 0.');
      return;
    }
    processPayment(payingBill, amt);
  };

  if (upcoming.length === 0) return null;

  const todayMidnight = new Date();
  todayMidnight.setHours(0, 0, 0, 0);

  return (
    <section className="mb-6">
      <h2 className="text-[12px] leading-[16px] font-medium mb-3 m-0" style={{ color: colors.textMuted }}>
        Upcoming bills
      </h2>
      <div className="flex gap-3 overflow-x-auto pb-1">
        {upcoming.map((bill) => {
          const isOverdue = parseExpenseDate(bill.nextDueDate) < todayMidnight;
          return (
            <div
              key={bill.id}
              className="w-[164px] shrink-0 p-4 rounded-[16px] border flex flex-col justify-between gap-3 animate-fade-up"
              style={{
                backgroundColor: glass.card,
                borderColor: isOverdue ? colors.danger : glass.border,
                boxShadow: glass.shadow,
              }}
            >
              <div>
                <p className="text-[15px] leading-[22px] font-medium truncate m-0 mb-1" style={{ color: colors.text }}>
                  {bill.description}
                </p>
                <p className="text-[15px] leading-[22px] font-semibold tabular-nums m-0 mb-1" style={{ color: colors.text }}>
                  {bill.isVariableAmount ? 'Variable' : formatCurrency(bill.amount, currency)}
                </p>
                <p
                  className="text-[12px] leading-[16px] m-0"
                  style={{ color: isOverdue ? colors.dangerText : colors.primary }}
                >
                  {isOverdue ? 'Overdue: ' : 'Due: '}
                  {bill.nextDueDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handlePayClick(bill)}
                className="flex items-center justify-center gap-2 min-h-[44px] rounded-[10px] text-[15px] font-semibold cursor-pointer pressable-scale"
                style={{
                  background: glass.primaryGradient,
                  color: colors.onPrimary,
                  boxShadow: glass.shadowMd,
                }}
              >
                <IconCheck size={16} color={colors.onPrimary} stroke={3} />
                <span>Pay</span>
              </button>
            </div>
          );
        })}
      </div>

      {payingBill && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-6 animate-scrim-in"
          style={{ backgroundColor: SCRIM_COLOR }}
          onClick={() => setPayingBill(null)}
        >
          <form
            onSubmit={submitVariablePayment}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[400px] rounded-[24px] border p-6 animate-fade-up"
            style={{
              backgroundColor: colors.surface,
              borderColor: glass.border,
              boxShadow: glass.shadowLg,
            }}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-[20px] font-semibold m-0" style={{ color: colors.text }}>
                Pay {payingBill.description}
              </h3>
              <button
                type="button"
                onClick={() => setPayingBill(null)}
                aria-label="Close payment modal"
                className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center cursor-pointer pressable-scale"
              >
                <IconX size={24} color={colors.textDim} />
              </button>
            </div>
            <label className="block text-[12px] font-medium mb-2" style={{ color: colors.textMuted }}>
              Enter Amount ({settings.currency})
            </label>
            <input
              type="text"
              inputMode="decimal"
              autoFocus
              value={variableAmount}
              onChange={(e) => {
                setVariableAmount(e.target.value);
                if (amountError) setAmountError(null);
              }}
              placeholder="0.00"
              className="w-full rounded-[12px] px-4 py-3 text-[15px] font-bold tabular-nums outline-none"
              style={{
                backgroundColor: colors.surfaceLight,
                color: colors.text,
                border: amountError ? `1.5px solid ${colors.danger}` : '1.5px solid transparent',
              }}
            />
            {amountError && (
              <p className="text-[12px] mt-1.5 m-0" style={{ color: colors.dangerText }}>
                {amountError}
              </p>
            )}
            <button
              type="submit"
              className="w-full min-h-[52px] rounded-[12px] text-[17px] font-semibold mt-6 cursor-pointer pressable-scale"
              style={{
                background: glass.primaryGradient,
                color: colors.onPrimary,
                boxShadow: glass.shadowMd,
              }}
            >
              Confirm Payment
            </button>
          </form>
          </div>
        </ModalPortal>
      )}
    </section>
  );
};

export default UpcomingBills;
