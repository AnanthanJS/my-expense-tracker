import React, { useState, useEffect, useCallback, Suspense, lazy } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { useAppTheme } from './hooks/useAppTheme';
import { ToastProvider } from './providers/ToastProvider';
import ToastBridge from './providers/ToastBridge';
import BottomNavBar from './components/BottomNavBar';
import type { TabName } from './components/BottomNavBar';
import MainHeader from './components/MainHeader';
import ErrorBoundary from './components/ErrorBoundary';
import SkeletonShell from './components/SkeletonShell';

const HomeScreen = lazy(() => import('./components/screens/HomeScreen'));
const RecentExpensesScreen = lazy(() => import('./components/screens/RecentExpensesScreen'));
const AnalyticsScreen = lazy(() => import('./components/screens/AnalyticsScreen'));
const SettingsScreen = lazy(() => import('./components/screens/SettingsScreen'));

export type ExpensesSubTab = 'expenses' | 'recurring' | 'loans';

export interface TabRouteParams {
  tab?: ExpensesSubTab;
  at?: number;
}

const TAB_TITLES: Record<Exclude<TabName, 'Settings'>, string> = {
  Home: 'Expense Tracker',
  Expenses: 'Expenses',
  Analytics: 'Analytics',
};

function AppShell() {
  const { colors, isDark } = useAppTheme();
  const { isLoading } = useApp();
  const [activeTab, setActiveTab] = useState<TabName>('Home');
  const [expensesRoute, setExpensesRoute] = useState<TabRouteParams | undefined>(undefined);

  useEffect(() => {
    document.body.style.backgroundColor = colors.background;
    document.body.style.color = colors.text;
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
  }, [colors.background, colors.text, isDark]);

  const navigate = useCallback((tab: TabName, params?: TabRouteParams) => {
    if (tab === 'Expenses' && params) {
      setExpensesRoute(params);
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0 });
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen" style={{ backgroundColor: colors.background }}>
        <SkeletonShell />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: colors.background }}>
      <ToastProvider>
        <ToastBridge />
        <main className="flex-1 overflow-y-auto">
          <Suspense fallback={<SkeletonShell compact />}>
            <div key={activeTab} className="animate-tab-in">
              {activeTab !== 'Settings' && <MainHeader title={TAB_TITLES[activeTab]} />}
              {activeTab === 'Home' && <HomeScreen onNavigate={navigate} />}
              {activeTab === 'Expenses' && <RecentExpensesScreen routeParams={expensesRoute} />}
              {activeTab === 'Analytics' && <AnalyticsScreen />}
              {activeTab === 'Settings' && <SettingsScreen />}
            </div>
          </Suspense>
        </main>
        <BottomNavBar activeTab={activeTab} onSelect={(tab) => navigate(tab)} />
      </ToastProvider>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
