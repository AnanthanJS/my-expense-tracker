import React from 'react';
import { NativeModules, Platform, TurboModuleRegistry } from 'react-native';
import type {
  WidgetRepresentation,
  WidgetTaskHandler,
  WidgetTaskHandlerProps,
} from 'react-native-android-widget';
import { loadExpenses, loadRecurringExpenses, loadSettings } from '../utils/storage';
import { buildWidgetSnapshot, type WidgetName } from '../utils/widgetSnapshot';
import { LoansBillsWidget } from './LoansBillsWidget';
import { MonthlySpendWidget } from './MonthlySpendWidget';
import { QuickLogWidget } from './QuickLogWidget';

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

export function renderWidgetByName(
  widgetName: WidgetName | string,
  snapshot: ReturnType<typeof buildWidgetSnapshot>,
): { light: React.JSX.Element; dark: React.JSX.Element } {
  switch (widgetName) {
    case 'QuickLogWidget':
      return {
        light: <QuickLogWidget snapshot={snapshot} isDark={false} />,
        dark: <QuickLogWidget snapshot={snapshot} isDark={true} />,
      };
    case 'LoansBillsWidget':
      return {
        light: <LoansBillsWidget snapshot={snapshot} isDark={false} />,
        dark: <LoansBillsWidget snapshot={snapshot} isDark={true} />,
      };
    case 'MonthlySpendWidget':
    default:
      return {
        light: <MonthlySpendWidget snapshot={snapshot} isDark={false} />,
        dark: <MonthlySpendWidget snapshot={snapshot} isDark={true} />,
      };
  }
}

export async function widgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void> {
  if (props.widgetAction === 'WIDGET_DELETED') return;

  const [expenses, settings, recurringExpenses] = await Promise.all([
    loadExpenses(),
    loadSettings(),
    loadRecurringExpenses(),
  ]);

  const snapshot = buildWidgetSnapshot(expenses, recurringExpenses, settings, new Date());
  const representation: WidgetRepresentation = renderWidgetByName(
    props.widgetInfo.widgetName,
    snapshot,
  );
  props.renderWidget(representation);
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
