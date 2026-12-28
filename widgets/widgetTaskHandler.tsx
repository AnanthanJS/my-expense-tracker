import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeModules, Platform, TurboModuleRegistry } from 'react-native';
import type {
  requestWidgetUpdate,
  WidgetRepresentation,
  WidgetTaskHandler,
  WidgetTaskHandlerProps,
} from 'react-native-android-widget';
import { createUniqueId, parsePositiveMoney } from '../utils/expenseRules';
import { parseExpenseDate, toLocalISODate } from '../utils/formatDate';
import { nextDueAfter } from '../utils/recurrence';
import {
  loadExpenses,
  loadRecurringExpenses,
  loadSettings,
  saveExpenses,
  saveRecurringExpenses,
  type Expense,
} from '../utils/storage';
import {
  buildWidgetSnapshot,
  WIDGET_CLICK_ACTIONS,
  type LoansWidgetTab,
  type WidgetName,
} from '../utils/widgetSnapshot';
import { BudgetGaugeWidget } from './BudgetGaugeWidget';
import { LoansBillsWidget } from './LoansBillsWidget';
import { MonthlySpendWidget } from './MonthlySpendWidget';
import { QuickLogWidget } from './QuickLogWidget';
import { RecentExpensesWidget } from './RecentExpensesWidget';
import { WeeklyChartWidget } from './WeeklyChartWidget';

const WIDGET_LOANS_TAB_KEY = '@widget_loans_tab_v1';

export const ALL_WIDGET_NAMES: WidgetName[] = [
  'MonthlySpendWidget',
  'QuickLogWidget',
  'LoansBillsWidget',
  'BudgetGaugeWidget',
  'RecentExpensesWidget',
  'WeeklyChartWidget',
];

export interface RenderWidgetOptions {
  width?: number;
  height?: number;
  widgetId?: number;
  loansTab?: LoansWidgetTab;
}

export function hasAndroidWidgetNativeModule(): boolean {
  if (Platform.OS !== 'android') return false;
  try {
    return (
      TurboModuleRegistry.get('AndroidWidget') != null || NativeModules.AndroidWidget != null
    );
  } catch {
    return false;
  }
}

export async function loadLoansWidgetTabs(): Promise<Record<string, LoansWidgetTab>> {
  try {
    const raw = await AsyncStorage.getItem(WIDGET_LOANS_TAB_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, LoansWidgetTab>;
  } catch {
    return {};
  }
}

async function saveLoansWidgetTab(widgetId: number, tab: LoansWidgetTab): Promise<void> {
  try {
    const current = await loadLoansWidgetTabs();
    current[String(widgetId)] = tab;
    await AsyncStorage.setItem(WIDGET_LOANS_TAB_KEY, JSON.stringify(current));
  } catch {
    // Non-fatal preference save
  }
}

export function renderWidgetByName(
  widgetName: WidgetName | string,
  snapshot: ReturnType<typeof buildWidgetSnapshot>,
  options: RenderWidgetOptions = {},
): { light: React.JSX.Element; dark: React.JSX.Element } {
  const { width, height, widgetId, loansTab = 'all' } = options;
  switch (widgetName) {
    case 'QuickLogWidget':
      return {
        light: <QuickLogWidget snapshot={snapshot} isDark={false} width={width} height={height} />,
        dark: <QuickLogWidget snapshot={snapshot} isDark={true} width={width} height={height} />,
      };
    case 'LoansBillsWidget':
      return {
        light: (
          <LoansBillsWidget
            snapshot={snapshot}
            isDark={false}
            height={height}
            activeTab={loansTab}
            widgetId={widgetId}
          />
        ),
        dark: (
          <LoansBillsWidget
            snapshot={snapshot}
            isDark={true}
            height={height}
            activeTab={loansTab}
            widgetId={widgetId}
          />
        ),
      };
    case 'BudgetGaugeWidget':
      return {
        light: <BudgetGaugeWidget snapshot={snapshot} isDark={false} width={width} height={height} />,
        dark: <BudgetGaugeWidget snapshot={snapshot} isDark={true} width={width} height={height} />,
      };
    case 'RecentExpensesWidget':
      return {
        light: <RecentExpensesWidget snapshot={snapshot} isDark={false} height={height} />,
        dark: <RecentExpensesWidget snapshot={snapshot} isDark={true} height={height} />,
      };
    case 'WeeklyChartWidget':
      return {
        light: <WeeklyChartWidget snapshot={snapshot} isDark={false} width={width} height={height} />,
        dark: <WeeklyChartWidget snapshot={snapshot} isDark={true} width={width} height={height} />,
      };
    case 'MonthlySpendWidget':
    default:
      return {
        light: (
          <MonthlySpendWidget snapshot={snapshot} isDark={false} width={width} height={height} />
        ),
        dark: (
          <MonthlySpendWidget snapshot={snapshot} isDark={true} width={width} height={height} />
        ),
      };
  }
}

async function refreshOtherWidgets(
  excludeWidgetName: string,
  snapshot: ReturnType<typeof buildWidgetSnapshot>,
  loansTabs: Record<string, LoansWidgetTab>,
): Promise<void> {
  if (!hasAndroidWidgetNativeModule()) return;
  try {
    const mod = require('react-native-android-widget') as {
      requestWidgetUpdate: typeof requestWidgetUpdate;
    };
    await Promise.allSettled(
      ALL_WIDGET_NAMES.filter((name) => name !== excludeWidgetName).map((widgetName) =>
        mod.requestWidgetUpdate({
          widgetName,
          renderWidget: (info) =>
            renderWidgetByName(widgetName, snapshot, {
              width: info.width,
              height: info.height,
              widgetId: info.widgetId,
              loansTab: loansTabs[String(info.widgetId)] ?? 'all',
            }),
        }),
      ),
    );
  } catch {
    // Non-fatal background refresh error
  }
}

function sortExpensesDesc(list: Expense[]): Expense[] {
  return [...list].sort(
    (a, b) => parseExpenseDate(b.date).getTime() - parseExpenseDate(a.date).getTime(),
  );
}

export async function widgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void> {
  if (props.widgetAction === 'WIDGET_DELETED') return;

  let [expenses, settings, recurringExpenses, loansTabs] = await Promise.all([
    loadExpenses(),
    loadSettings(),
    loadRecurringExpenses(),
    loadLoansWidgetTabs(),
  ]);

  let didMutateData = false;
  const action = props.widgetAction === 'WIDGET_CLICK' ? props.clickAction : undefined;
  const data = props.clickActionData ?? {};

  if (action === WIDGET_CLICK_ACTIONS.logPreset) {
    const amount = parsePositiveMoney(
      typeof data.amount === 'number' || typeof data.amount === 'string' ? data.amount : '',
    );
    const description = typeof data.description === 'string' ? data.description.trim() : '';
    const category =
      typeof data.category === 'string' && data.category.trim() ? data.category.trim() : 'Other';
    if (amount && description) {
      const expense: Expense = {
        id: createUniqueId('exp'),
        description,
        amount,
        category,
        date: toLocalISODate(new Date()),
      };
      expenses = sortExpensesDesc([expense, ...expenses]);
      await saveExpenses(expenses);
      didMutateData = true;
    }
  } else if (action === WIDGET_CLICK_ACTIONS.markBillPaid) {
    const billId = typeof data.billId === 'string' ? data.billId : '';
    const bill = recurringExpenses.find((b) => b.id === billId);
    if (bill) {
      const todayIso = toLocalISODate(new Date());
      const loggedExpense: Expense = {
        id: createUniqueId('exp'),
        description: bill.description,
        amount: bill.amount,
        category: bill.category,
        date: todayIso,
        recurringId: bill.id,
      };
      const nextDue = nextDueAfter(bill.nextDueDate, bill.frequency);
      expenses = sortExpensesDesc([loggedExpense, ...expenses]);
      recurringExpenses = recurringExpenses.map((b) =>
        b.id === bill.id ? { ...b, nextDueDate: nextDue } : b,
      );
      await Promise.all([saveExpenses(expenses), saveRecurringExpenses(recurringExpenses)]);
      didMutateData = true;
    }
  } else if (action === WIDGET_CLICK_ACTIONS.switchLoansTab) {
    const nextTab = data.tab;
    if (nextTab === 'all' || nextTab === 'bills' || nextTab === 'loans') {
      const targetId = props.widgetInfo.widgetId;
      loansTabs = { ...loansTabs, [String(targetId)]: nextTab };
      await saveLoansWidgetTab(targetId, nextTab);
    }
  }

  const snapshot = buildWidgetSnapshot(expenses, recurringExpenses, settings, new Date());
  const widgetId = props.widgetInfo.widgetId;
  const representation: WidgetRepresentation = renderWidgetByName(
    props.widgetInfo.widgetName,
    snapshot,
    {
      width: props.widgetInfo.width,
      height: props.widgetInfo.height,
      widgetId,
      loansTab: loansTabs[String(widgetId)] ?? 'all',
    },
  );
  props.renderWidget(representation);

  if (didMutateData) {
    await refreshOtherWidgets(props.widgetInfo.widgetName, snapshot, loansTabs);
  }
}

let registered = false;

export function registerAndroidWidgetHandler(): void {
  if (registered || !hasAndroidWidgetNativeModule()) return;
  try {
    const mod = require('react-native-android-widget') as {
      registerWidgetTaskHandler: (handler: WidgetTaskHandler) => void;
    };
    mod.registerWidgetTaskHandler(widgetTaskHandler);
    registered = true;
  } catch {
    // Running inside Expo Go or non-widget binary — safe no-op
  }
}
