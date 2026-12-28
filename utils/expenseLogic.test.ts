import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createUniqueId,
  roundCurrency,
  parsePositiveMoney,
  parseNonNegativeMoney,
  normalizeExpenseRecord,
  dedupeExpensesForImport,
  dedupeRecurringForImport,
  remapRulesForCategory,
  resolveCategoryByRules,
  computeCashflowSummary,
} from './expenseRules';
import {
  parseCsvRows,
  parseCsvAmount,
  parseCsvDate,
  detectCsvMapping,
  buildExpensesFromCsv,
} from './csvImport';
import { readExpensesFromJson, buildExpensesPdfHtml } from './expenseTransferPure';
import {
  getWeeklyPace,
  getSixMonthSeries,
  getSixMonthCashflow,
  getUpcomingBillsStatus,
  selectHomeAttentionCards,
} from './insights';
import { defaultSettings } from './defaults';
import {
  isLoan,
  countsAsSpend,
  daysUntil,
  addDaysISO,
  addMonthsISO,
  loanState,
  dueLabel,
  summarizeLoans,
  loansNeedingAttention,
} from './loans';
import {
  buildWidgetSnapshot,
  buildWidgetStatusSummary,
  parseWidgetDeepLink,
} from './widgetSnapshot';

test('createUniqueId generates collision-free IDs in rapid sequence', () => {
  const ids = new Set(Array.from({ length: 200 }, () => createUniqueId('exp')));
  assert.equal(ids.size, 200);
});

test('numeric validation rejects empty, negative, Infinity, scientific, hex, and malformed values', () => {
  assert.equal(parsePositiveMoney(''), null);
  assert.equal(parsePositiveMoney('-500'), null);
  assert.equal(parsePositiveMoney('0'), null);
  assert.equal(parsePositiveMoney('Infinity'), null);
  assert.equal(parsePositiveMoney('1e400'), null);
  assert.equal(parsePositiveMoney('1e3'), null);
  assert.equal(parsePositiveMoney('0x10'), null);
  assert.equal(parsePositiveMoney('+250'), null);
  assert.equal(parsePositiveMoney('1.2.3'), null);
  assert.equal(parsePositiveMoney('2000rs'), null);
  assert.equal(parsePositiveMoney('2,450.50'), 2450.5);
  assert.equal(roundCurrency(19.99 + 0.01 + 0.1), 20.1);

  assert.equal(parseNonNegativeMoney(''), 0);
  assert.equal(parseNonNegativeMoney('-10'), null);
  assert.equal(parseNonNegativeMoney('1e3'), null);
  assert.equal(parseNonNegativeMoney('2,000'), 2000);
  assert.equal(parseNonNegativeMoney('abc'), null);
});

test('normalizeExpenseRecord rejects invalid amounts and normalizes ISO dates to local YYYY-MM-DD', () => {
  assert.equal(
    normalizeExpenseRecord({ description: 'Test', amount: '', category: 'Food', date: '2026-09-12' }),
    null,
  );
  assert.equal(
    normalizeExpenseRecord({ description: 'Test', amount: 'Infinity', category: 'Food', date: '2026-09-12' }),
    null,
  );
  assert.equal(
    normalizeExpenseRecord({ description: 'Test', amount: -50, category: 'Food', date: '2026-09-12' }),
    null,
  );

  const valid = normalizeExpenseRecord({
    id: 'a1',
    description: '  Coffee  ',
    amount: 125.5,
    category: 'Food',
    date: '2026-09-12T10:30:00.000Z',
  });
  assert.ok(valid);
  assert.match(valid.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(valid.description, 'Coffee');
});

test('dedupeExpensesForImport skips exact duplicate content on merge', () => {
  const existing = [
    { id: '100', description: 'Coffee', amount: 150, category: 'Food', date: '2026-09-12' },
  ];
  const incoming = [
    { id: '100', description: 'coffee ', amount: 150, category: 'Food', date: '2026-09-12' },
    { id: '100', description: 'Lunch', amount: 300, category: 'Food', date: '2026-09-12' },
    { id: '101', description: 'Lunch', amount: 300, category: 'Food', date: '2026-09-12' },
  ];

  const merged = dedupeExpensesForImport(incoming, existing, 'merge');
  assert.equal(merged.addedCount, 1);
  assert.equal(merged.skippedCount, 2);
  assert.equal(merged.expenses.length, 2);
  assert.notEqual(merged.expenses[0].id, merged.expenses[1].id);
});

test('dedupeRecurringForImport prevents duplicate recurring bills on repeat merge and remapRulesForCategory updates rules', () => {
  const existingRec = [
    {
      id: 'rec-1',
      description: 'Netflix',
      amount: 649,
      category: 'Entertainment',
      frequency: 'monthly',
      nextDueDate: '2026-10-01',
      isVariableAmount: false,
    },
  ];
  const incomingRec = [
    {
      id: 'rec-999',
      description: 'netflix ',
      amount: 649,
      category: 'Entertainment',
      frequency: 'monthly',
      nextDueDate: '2026-10-01',
      isVariableAmount: false,
    },
    {
      id: 'rec-2',
      description: 'Rent',
      amount: 18000,
      category: 'Bills',
      frequency: 'monthly',
      nextDueDate: '2026-10-05',
      isVariableAmount: false,
    },
  ];

  const mergedRec = dedupeRecurringForImport(incomingRec, existingRec, 'merge');
  assert.equal(mergedRec.length, 2);

  const remapped = remapRulesForCategory(
    { netflix: 'Entertainment', swiggy: 'Food' },
    'Entertainment',
    'Streaming',
  );
  assert.deepEqual(remapped, { netflix: 'Streaming', swiggy: 'Food' });
});

test('readExpensesFromJson rejects Infinity and zero amounts', () => {
  const json = JSON.stringify({
    expenses: [
      { id: '1', description: 'Bad', amount: 'Infinity', category: 'Food', date: '2026-09-01' },
      { id: '2', description: 'Zero', amount: '', category: 'Food', date: '2026-09-01' },
      { id: '3', description: 'Real', amount: 42.5, category: 'Food', date: '2026-09-01' },
    ],
  });
  const parsed = readExpensesFromJson(json);
  assert.equal(parsed.expenses.length, 1);
  assert.equal(parsed.expenses[0].description, 'Real');
});

test('resolveCategoryByRules matches exact then longest substring keyword', () => {
  const rules = {
    uber: 'Transport',
    'uber eats': 'Food',
    netflix: 'Entertainment',
  };
  const cats = ['Food', 'Transport', 'Entertainment', 'Other'];
  assert.equal(resolveCategoryByRules('UBER EATS *ORDER', rules, cats, 'Other'), 'Food');
  assert.equal(resolveCategoryByRules('Uber Trip 45', rules, cats, 'Other'), 'Transport');
  assert.equal(resolveCategoryByRules('Unknown Merchant', rules, cats, 'Other'), 'Other');
});

test('computeCashflowSummary calculates net savings, rate, and savings goal progress', () => {
  const summary = computeCashflowSummary({
    income: 5000,
    spent: 2200,
    budget: 3000,
    savingsGoal: 2000,
  });
  assert.equal(summary.netSavings, 2800);
  assert.equal(summary.savingsRatePct, 56);
  assert.equal(summary.goalProgressPct, 100);
  assert.equal(summary.status, 'on-track');

  const tight = computeCashflowSummary({
    income: 5000,
    spent: 4200,
    budget: 4500,
    savingsGoal: 1500,
  });
  assert.equal(tight.netSavings, 800);
  assert.equal(tight.status, 'tight');
});

test('Bank CSV parser handles quoted fields, Debit/Credit columns, and auto-categorization', () => {
  const csv = [
    '\uFEFFTxn Date,Narration,Debit,Credit',
    '12/09/2026,"Swiggy, Bangalore","₹450.50",',
    '13/09/2026,"Salary Credit",,"50,000.00"',
    '14/09/2026,"Uber Auto","180.00",',
  ].join('\r\n');

  const rows = parseCsvRows(csv);
  assert.equal(rows.length, 4);
  const mapping = detectCsvMapping(rows);
  assert.equal(mapping.hasHeader, true);
  assert.equal(mapping.dateCol, 0);
  assert.equal(mapping.descriptionCol, 1);
  assert.equal(mapping.debitCol, 2);
  assert.equal(mapping.creditCol, 3);

  const built = buildExpensesFromCsv({
    rows,
    mapping,
    rules: { swiggy: 'Food', uber: 'Transport' },
    categories: ['Food', 'Transport', 'Other'],
    defaultCategory: 'Other',
  });

  assert.equal(built.expenses.length, 2);
  assert.equal(built.skippedCreditRows, 1);
  assert.equal(built.expenses[0].date, '2026-09-12');
  assert.equal(built.expenses[0].amount, 450.5);
  assert.equal(built.expenses[0].category, 'Food');
  assert.equal(built.expenses[1].category, 'Transport');
});

test('Bank CSV signed-amount mode skips positive inflows and imports negative debits', () => {
  const csv = [
    'Date,Description,Amount',
    '2026-09-01,Starbucks Coffee,-6.75',
    '2026-09-02,Refund,12.00',
    '2026-09-03,Metro Pass,(45.00)',
  ].join('\n');

  const rows = parseCsvRows(csv);
  const mapping = detectCsvMapping(rows);
  const built = buildExpensesFromCsv({
    rows,
    mapping,
    rules: { starbucks: 'Food' },
    categories: ['Food', 'Other'],
    defaultCategory: 'Other',
  });

  assert.equal(built.expenses.length, 2);
  assert.equal(built.skippedCreditRows, 1);
  assert.equal(built.expenses[0].amount, 6.75);
  assert.equal(built.expenses[0].category, 'Food');
  assert.equal(built.expenses[1].amount, 45);
});

test('parseCsvAmount and parseCsvDate handle varied bank formats', () => {
  assert.equal(parseCsvAmount('(₹1,234.50)'), -1234.5);
  assert.equal(parseCsvAmount('250.00 DR'), -250);
  assert.equal(parseCsvDate('15-Sep-2026'), '2026-09-15');
  assert.equal(parseCsvDate('2026/09/05'), '2026-09-05');
  assert.equal(parseCsvDate('09/25/2026', 'mdy'), '2026-09-25');
});

test('loan date helpers are DST-safe and clamp addMonthsISO to month end', () => {
  assert.equal(daysUntil('2026-03-10', '2026-03-07'), 3);
  assert.equal(addDaysISO('2026-02-27', 7), '2026-03-06');
  assert.equal(addMonthsISO('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonthsISO('2024-01-31', 1), '2024-02-29');
});

test('loanState, dueLabel, summarizeLoans, and countsAsSpend behave accurately', () => {
  const today = '2026-09-10';
  const items = [
    {
      id: 'l1',
      description: 'Dinner split',
      amount: 500,
      category: 'Food',
      date: '2026-09-01',
      contact: { id: 'c-ravi', name: 'Ravi' },
      loan: { direction: 'lent' as const, dueDate: '2026-09-08' },
    },
    {
      id: 'l2',
      description: 'Cab',
      amount: 150,
      category: 'Transport',
      date: '2026-09-05',
      contact: { name: 'ravi' }, // no id; tests key separation or fallback
      loan: { direction: 'borrowed' as const, dueDate: '2026-09-14' },
    },
    {
      id: 'l3',
      description: 'Settled loan',
      amount: 200,
      category: 'Other',
      date: '2026-08-15',
      contact: { name: 'Maya' },
      loan: { direction: 'lent' as const, settledOn: '2026-09-02' },
    },
    {
      id: 's1',
      description: 'Groceries',
      amount: 900,
      category: 'Food',
      date: '2026-09-09',
      contact: { name: 'Maya' },
    },
  ];

  assert.equal(isLoan(items[0]), true);
  assert.equal(countsAsSpend(items[0]), false);
  assert.equal(countsAsSpend(items[3]), true);

  assert.equal(loanState(items[0].loan!, today), 'overdue');
  assert.equal(dueLabel(items[0].loan!, today), '2d overdue');
  assert.equal(loanState(items[1].loan!, today), 'due-soon');
  assert.equal(dueLabel(items[1].loan!, today), 'Due in 4d');
  assert.equal(loanState(items[2].loan!, today), 'settled');

  const summary = summarizeLoans(items, today);
  assert.equal(summary.totalLent, 500);
  assert.equal(summary.totalBorrowed, 150);
  assert.equal(summary.overdueCount, 1);
  assert.equal(summary.dueSoonCount, 1);

  const attention = loansNeedingAttention(items, today);
  assert.equal(attention.length, 2);
  assert.equal(attention[0].id, 'l1');
});

test('normalizeExpenseRecord drops loan when contact is missing', () => {
  const rec = normalizeExpenseRecord({
    id: 'x1',
    description: 'Orphan loan',
    amount: 100,
    category: 'Other',
    date: '2026-09-10',
    loan: { direction: 'lent', dueDate: '2026-09-20' },
  });
  assert.ok(rec);
  assert.equal(rec.contact, undefined);
  assert.equal(rec.loan, undefined);
});

test('insights series, weekly pace, cashflow, and PDF report exclude loans from spend totals', () => {
  const refDate = new Date(2026, 8, 15);
  const items = [
    {
      id: 's1',
      description: 'Groceries',
      amount: 300,
      category: 'Food',
      date: '2026-09-04',
    },
    {
      id: 'l1',
      description: 'Lent to Sam',
      amount: 1000,
      category: 'Other',
      date: '2026-09-05',
      contact: { name: 'Sam' },
      loan: { direction: 'lent' as const, dueDate: '2026-09-12' },
    },
    {
      id: 's2',
      description: 'Tagged dinner (not a loan)',
      amount: 120,
      category: 'Food',
      date: '2026-09-06',
      contact: { name: 'Sam' },
    },
  ];

  const weekly = getWeeklyPace(items, refDate, 2000);
  assert.equal(weekly.buckets[0].amount, 420);

  const series = getSixMonthSeries(items, refDate, 6);
  const currentMonthPoint = series[series.length - 1];
  assert.equal(currentMonthPoint.total, 420);

  const cashflow = getSixMonthCashflow(items, refDate, 5000, 6);
  const currentCashflow = cashflow[cashflow.length - 1];
  assert.equal(currentCashflow.spent, 420);
  assert.equal(currentCashflow.net, 4580);

  const html = buildExpensesPdfHtml(items, { ...defaultSettings, currency: '₹' }, 'September');
  assert.ok(html.includes('₹420.00'));
  assert.ok(html.includes('Lent to Sam'));
  assert.ok(html.includes('With Sam'));
});

test('selectHomeAttentionCards caps home attention cards at 2 and prioritizes overdue alerts', () => {
  assert.deepEqual(
    selectHomeAttentionCards({
      hasOverdueBills: true,
      hasDueBills: false,
      hasOverdueLoans: true,
      hasDueLoans: false,
      hasSpendDriver: true,
    }),
    { showBills: true, showLoansDue: true, showSpendInsight: false },
  );

  assert.deepEqual(
    selectHomeAttentionCards({
      hasOverdueBills: true,
      hasDueBills: false,
      hasOverdueLoans: false,
      hasDueLoans: true,
      hasSpendDriver: true,
    }),
    { showBills: true, showLoansDue: true, showSpendInsight: false },
  );

  assert.deepEqual(
    selectHomeAttentionCards({
      hasOverdueBills: false,
      hasDueBills: false,
      hasOverdueLoans: false,
      hasDueLoans: true,
      hasSpendDriver: true,
    }),
    { showBills: false, showLoansDue: true, showSpendInsight: true },
  );

  const status = getUpcomingBillsStatus(
    [
      {
        id: 'b1',
        description: 'Rent',
        amount: 1000,
        category: 'Bills',
        frequency: 'monthly',
        nextDueDate: '2026-09-08',
        isVariableAmount: false,
      },
      {
        id: 'b2',
        description: 'Future',
        amount: 200,
        category: 'Bills',
        frequency: 'monthly',
        nextDueDate: '2026-10-20',
        isVariableAmount: false,
      },
    ],
    new Date(2026, 8, 10),
  );
  assert.equal(status.upcoming.length, 1);
  assert.equal(status.hasOverdueBills, true);
  assert.equal(status.hasDueBills, false);
});

test('buildWidgetSnapshot aggregates month spend excluding loans, today spend, loans, and bills', () => {
  const now = new Date(2026, 8, 10);
  const expenses = [
    { id: 'e1', description: 'Coffee', amount: 150, category: 'Food', date: '2026-09-10' },
    { id: 'e2', description: 'Groceries', amount: 850, category: 'Food', date: '2026-09-04' },
    { id: 'e3', description: 'Bus', amount: 200, category: 'Transport', date: '2026-09-03' },
    {
      id: 'l1',
      description: 'Lent to Maya',
      amount: 1200,
      category: 'Other',
      date: '2026-09-05',
      contact: { name: 'Maya' },
      loan: { direction: 'lent' as const, dueDate: '2026-09-09' },
    },
    { id: 'old', description: 'August', amount: 500, category: 'Food', date: '2026-08-20' },
  ];
  const recurring = [
    {
      id: 'r1',
      description: 'Rent',
      amount: 12000,
      category: 'Bills',
      frequency: 'monthly' as const,
      nextDueDate: '2026-09-10',
      isVariableAmount: false,
    },
  ];
  const snapshot = buildWidgetSnapshot(
    expenses,
    recurring,
    { ...defaultSettings, budget: '2000', currency: '₹' },
    now,
  );

  assert.equal(snapshot.monthLabel, 'Sep 2026');
  assert.equal(snapshot.monthSpent, 1200);
  assert.equal(snapshot.monthCount, 3);
  assert.equal(snapshot.todaySpent, 150);
  assert.equal(snapshot.remaining, 800);
  assert.equal(snapshot.overBudget, false);
  assert.equal(snapshot.daysRemainingInMonth, 21);
  assert.equal(snapshot.dailyAllowance, 38.1);
  assert.equal(snapshot.todayVsAllowance, 'over');
  assert.equal(snapshot.topCategory?.name, 'Food');
  assert.equal(snapshot.topCategories[0]?.name, 'Food');
  assert.equal(snapshot.last7Days.length, 7);
  assert.equal(snapshot.last7Days[6]?.amount, 150);
  assert.equal(snapshot.weeklyTotal, 1000);
  assert.equal(snapshot.recentExpenses.length, 5);
  assert.equal(snapshot.quickPresets.length, 3);
  assert.equal(snapshot.overdueLoansCount, 1);
  assert.equal(snapshot.totalLent, 1200);
  assert.equal(snapshot.openLoans.length, 1);
  assert.equal(snapshot.upcomingBillsCount, 1);
  assert.equal(snapshot.upcomingBills.length, 1);
  assert.equal(snapshot.upcomingBills[0]?.id, 'r1');
  assert.ok(snapshot.topLoanSummary?.includes('Maya'));
  assert.ok(snapshot.topBillSummary?.includes('Rent'));
  assert.equal(buildWidgetStatusSummary(snapshot), '₹800 left of ₹2,000');
});

test('parseWidgetDeepLink maps custom widget URIs to navigation targets', () => {
  assert.deepEqual(parseWidgetDeepLink('expensetracker://add-expense'), {
    tab: 'Home',
    openAddExpense: true,
  });
  assert.deepEqual(
    parseWidgetDeepLink(
      'expensetracker://add-expense?amount=120.5&description=Cold%20Coffee&category=Food&date=2026-12-28&loanMode=lent',
    ),
    {
      tab: 'Home',
      openAddExpense: true,
      prefill: {
        amount: '120.5',
        description: 'Cold Coffee',
        category: 'Food',
        date: '2026-12-28',
        loanMode: 'lent',
      },
    },
  );
  assert.deepEqual(parseWidgetDeepLink('expensetracker://add-expense?loanMode=borrowed'), {
    tab: 'Home',
    openAddExpense: true,
    prefill: { loanMode: 'borrowed' },
  });
  assert.deepEqual(parseWidgetDeepLink('expensetracker://add-expense?date=not-a-date'), {
    tab: 'Home',
    openAddExpense: true,
  });
  assert.deepEqual(parseWidgetDeepLink('expensetracker://expenses'), {
    tab: 'Expenses',
    initialTab: 'expenses',
  });
  assert.deepEqual(parseWidgetDeepLink('expensetracker://loans'), {
    tab: 'Expenses',
    initialTab: 'loans',
  });
  assert.deepEqual(parseWidgetDeepLink('expensetracker://recurring'), {
    tab: 'Expenses',
    initialTab: 'recurring',
  });
  assert.deepEqual(parseWidgetDeepLink('expensetracker://home'), { tab: 'Home' });
  assert.equal(parseWidgetDeepLink('expensetracker-quickadd://open'), null);
  assert.equal(parseWidgetDeepLink('https://example.com'), null);
  assert.equal(parseWidgetDeepLink(null), null);
});
