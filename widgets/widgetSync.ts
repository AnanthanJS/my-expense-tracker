import type { requestPinWidget, requestWidgetUpdate } from 'react-native-android-widget';
import type { Expense, RecurringExpense, Settings } from '../utils/storage';
import { buildWidgetSnapshot, type WidgetName } from '../utils/widgetSnapshot';
import {
  ALL_WIDGET_NAMES,
  hasAndroidWidgetNativeModule,
  loadLoansWidgetTabs,
  renderWidgetByName,
} from './widgetTaskHandler';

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
    const [snapshot, loansTabs] = await Promise.all([
      Promise.resolve(buildWidgetSnapshot(expenses, recurringExpenses, settings, new Date())),
      loadLoansWidgetTabs(),
    ]);

    await Promise.allSettled(
      ALL_WIDGET_NAMES.map((widgetName) =>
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
