import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { registerRootComponent } from 'expo';
import * as SplashScreen from 'expo-splash-screen';
import * as FileSystem from 'expo-file-system/legacy';
import { AndroidWidget } from 'react-native-android-widget/src/AndroidWidget';
import { buildWidgetTree } from 'react-native-android-widget/src/api/build-widget-tree';
import { defaultCategories, type Expense, type RecurringExpense, type Settings } from '../utils/defaults';
import { buildWidgetSnapshot } from '../utils/widgetSnapshot';
import { BudgetGaugeWidget } from '../widgets/BudgetGaugeWidget';
import { LoansBillsWidget } from '../widgets/LoansBillsWidget';
import { MonthlySpendWidget } from '../widgets/MonthlySpendWidget';
import { QuickLogWidget } from '../widgets/QuickLogWidget';
import { RecentExpensesWidget } from '../widgets/RecentExpensesWidget';
import { WeeklyChartWidget } from '../widgets/WeeklyChartWidget';

SplashScreen.hideAsync().catch(() => {});

// Cohesive demo data (no personal spending data). Reference date: Monday, Dec 21, 2026.
const DEMO_NOW = new Date(2026, 11, 21, 12, 0, 0);

const DEMO_SETTINGS: Settings = {
  income: '60000',
  budget: '30000',
  savingsGoal: '15000',
  currency: '₹',
  theme: 'light',
  hasSeenOnboarding: true,
  categories: defaultCategories,
};

const DEMO_EXPENSES: Expense[] = [
  { id: 'd1', description: 'Lunch', amount: 240, category: 'Food', date: '2026-12-21' },
  { id: 'd2', description: 'Metro card', amount: 180, category: 'Transport', date: '2026-12-21' },
  { id: 'd3', description: 'Groceries', amount: 1040, category: 'Shopping', date: '2026-12-20' },
  { id: 'd4', description: 'Electricity', amount: 1420, category: 'Bills', date: '2026-12-19' },
  { id: 'd5', description: 'Movie tickets', amount: 640, category: 'Entertainment', date: '2026-12-18' },
  { id: 'd6', description: 'Fuel', amount: 860, category: 'Transport', date: '2026-12-17' },
  { id: 'd7', description: 'Coffee & snacks', amount: 340, category: 'Food', date: '2026-12-16' },
  { id: 'd8', description: 'Pharmacy', amount: 520, category: 'Health', date: '2026-12-15' },
  {
    id: 'd9',
    description: 'Dinner split',
    amount: 1500,
    category: 'Food',
    date: '2026-12-14',
    contact: { name: 'Aarav' },
    loan: { direction: 'lent', dueDate: '2026-12-28' },
  },
  { id: 'd10', description: 'Weekend dinner', amount: 1500, category: 'Food', date: '2026-12-12' },
  { id: 'd11', description: 'Supermarket run', amount: 2360, category: 'Shopping', date: '2026-12-08' },
  { id: 'd12', description: 'Apartment rent', amount: 9500, category: 'Bills', date: '2026-12-03' },
];

const DEMO_RECURRING: RecurringExpense[] = [
  {
    id: 'r1',
    description: 'Broadband',
    amount: 999,
    category: 'Bills',
    frequency: 'monthly',
    nextDueDate: '2026-12-23',
    isVariableAmount: false,
  },
  {
    id: 'r2',
    description: 'Streaming',
    amount: 499,
    category: 'Entertainment',
    frequency: 'monthly',
    nextDueDate: '2026-12-29',
    isVariableAmount: false,
  },
];

interface CaptureSpec {
  fileName: string;
  width: number;
  height: number;
  render: () => React.JSX.Element;
}

function buildSpecs(): CaptureSpec[] {
  const snapshot = buildWidgetSnapshot(DEMO_EXPENSES, DEMO_RECURRING, DEMO_SETTINGS, DEMO_NOW);
  const isDark = false;

  return [
    {
      fileName: 'monthly-spend.png',
      width: 312,
      height: 140,
      render: () => <MonthlySpendWidget snapshot={snapshot} isDark={isDark} width={312} height={140} />,
    },
    {
      fileName: 'quick-log.png',
      width: 164,
      height: 68,
      render: () => <QuickLogWidget snapshot={snapshot} isDark={isDark} width={164} height={68} />,
    },
    {
      fileName: 'loans-bills.png',
      width: 312,
      height: 146,
      render: () => <LoansBillsWidget snapshot={snapshot} isDark={isDark} height={146} activeTab="all" />,
    },
    {
      fileName: 'budget-gauge.png',
      width: 150,
      height: 150,
      render: () => <BudgetGaugeWidget snapshot={snapshot} isDark={isDark} width={150} height={150} />,
    },
    {
      fileName: 'recent-expenses.png',
      width: 312,
      height: 212,
      render: () => <RecentExpensesWidget snapshot={snapshot} isDark={isDark} height={212} />,
    },
    {
      fileName: 'weekly-chart.png',
      width: 312,
      height: 146,
      render: () => <WeeklyChartWidget snapshot={snapshot} isDark={isDark} width={312} height={146} />,
    },
  ];
}

function CaptureApp() {
  const [status, setStatus] = useState('Starting native widget capture...');

  useEffect(() => {
    let active = true;
    const run = async () => {
      const baseDir = `${FileSystem.documentDirectory ?? ''}widget-preview/`;
      try {
        await FileSystem.makeDirectoryAsync(baseDir, { intermediates: true });
        const specs = buildSpecs();
        for (const spec of specs) {
          if (!active) return;
          setStatus(`Rendering ${spec.fileName} (${spec.width}x${spec.height}dp)...`);
          const tree = buildWidgetTree(spec.render());
          const preview = await AndroidWidget.createPreview(tree, spec.width, spec.height);
          const outPath = `${baseDir}${spec.fileName}`;
          await FileSystem.writeAsStringAsync(outPath, preview.base64Image, {
            encoding: FileSystem.EncodingType.Base64,
          });
          console.log(`WIDGET_CAPTURE_OK:${spec.fileName}:${preview.base64Image.length}`);
        }
        await FileSystem.writeAsStringAsync(`${baseDir}DONE`, 'ok');
        console.log('WIDGET_CAPTURE_DONE');
        if (active) setStatus('DONE: Captured all 6 native Android widget PNGs.');
      } catch (err) {
        const msg = err instanceof Error ? err.stack ?? err.message : String(err);
        console.error(`WIDGET_CAPTURE_ERROR:${msg}`);
        await FileSystem.writeAsStringAsync(`${baseDir}ERROR`, msg).catch(() => {});
        if (active) setStatus(`ERROR: ${msg}`);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, []);

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.text}>{status}</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#ffffff', justifyContent: 'center' },
  body: { padding: 24, flexGrow: 1, justifyContent: 'center' },
  text: { fontSize: 16, color: '#0f172a' },
});

registerRootComponent(CaptureApp);
