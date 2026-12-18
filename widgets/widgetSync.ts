import type { requestPinWidget, requestWidgetUpdate } from 'react-native-android-widget';
import type { Expense, RecurringExpense, Settings } from '../utils/storage';
import { buildWidgetSnapshot, type WidgetName } from '../utils/widgetSnapshot';
import { hasAndroidWidgetNativeModule, renderWidgetByName } from './widgetTaskHandler';

const ALL_WIDGETS: WidgetName[] = ['MonthlySpendWidget', 'QuickLogWidget', 'LoansBillsWidget'];

export function isAndroidWidgetAvailable(): boolean {
  return hasAndroidWidgetNativeModule();
}

export async function syncAllWidgets(
  expenses: Expense[],
  recurringExpenses: RecurringExpense[],
  settings: Settings,
): Promise<void> {
  if (!hasAndroidWidgetNativeModule()) return;
  try {
    const mod = require('react-native-android-widget') as {
      requestWidgetUpdate: typeof requestWidgetUpdate;
    };
    const snapshot = buildWidgetSnapshot(expenses, recurringExpenses, settings, new Date());

    await Promise.allSettled(
      ALL_WIDGETS.map((widgetName) =>
        mod.requestWidgetUpdate({
          widgetName,
          renderWidget: () => renderWidgetByName(widgetName, snapshot),
        }),
      ),
    );
  } catch {
    // Never fail app state saves if launcher widget update throws
  }
}

export async function pinWidgetToHomeScreen(widgetName: WidgetName): Promise<boolean> {
  if (!hasAndroidWidgetNativeModule()) return false;
  try {
    const mod = require('react-native-android-widget') as {
      requestPinWidget: typeof requestPinWidget;
    };
    return await mod.requestPinWidget({ widgetName });
  } catch {
    return false;
  }
}
