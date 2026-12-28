import React, { useEffect, Suspense, lazy, useState } from 'react';
import {
  StyleSheet,
  View,
  StatusBar,
  ActivityIndicator,
  Platform,
  Linking,
} from 'react-native';

import {
  NavigationContainer,
  createNavigationContainerRef,
  type ParamListBase,
} from '@react-navigation/native';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import { Provider as PaperProvider } from 'react-native-paper';
import { SafeAreaProvider, useSafeAreaInsets, initialWindowMetrics } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Inter_800ExtraBold } from '@expo-google-fonts/inter/800ExtraBold';
import { Sora_400Regular } from '@expo-google-fonts/sora/400Regular';
import { Sora_500Medium } from '@expo-google-fonts/sora/500Medium';
import { Sora_600SemiBold } from '@expo-google-fonts/sora/600SemiBold';
import { Sora_700Bold } from '@expo-google-fonts/sora/700Bold';
import { Sora_800ExtraBold } from '@expo-google-fonts/sora/800ExtraBold';

import { FONTS } from './constants/theme';
import { AppProvider, useApp } from './context/AppContext';
import { useAppTheme } from './hooks/useAppTheme';
import { ToastProvider } from './providers/ToastProvider';
import ToastBridge from './providers/ToastBridge';
import { parseWidgetDeepLink, type WidgetRouteTarget } from './utils/widgetSnapshot';

import BottomNavBar from './components/BottomNavBar';
import MainHeader from './components/MainHeader';
import ErrorBoundary from './components/ErrorBoundary';

const HomeScreen           = lazy(() => import('./components/screens/HomeScreen'));
const RecentExpensesScreen = lazy(() => import('./components/screens/RecentExpensesScreen'));
const AnalyticsScreen      = lazy(() => import('./components/screens/AnalyticsScreen'));
const SettingsScreen       = lazy(() => import('./components/screens/SettingsScreen'));

SplashScreen.preventAutoHideAsync();

const Tab = createMaterialTopTabNavigator();

const TAB_CONFIG = {
  Home:      { title: 'Expense Tracker' },
  Expenses:  { title: 'Expenses' },
  Analytics: { title: 'Analytics' },
};

const ThemedActivityIndicator = () => {
  const { colors } = useAppTheme();
  return <ActivityIndicator size="small" color={colors.primary} />;
};

const ScreenFallback = () => (
  <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
    <ThemedActivityIndicator />
  </View>
);

const HomeWithHeader = () => (
  <Suspense fallback={<ScreenFallback />}>
    <MainHeader title={TAB_CONFIG.Home.title} />
    <HomeScreen />
  </Suspense>
);

const ExpensesWithHeader = () => (
  <Suspense fallback={<ScreenFallback />}>
    <MainHeader title={TAB_CONFIG.Expenses.title} />
    <RecentExpensesScreen />
  </Suspense>
);

const AnalyticsWithHeader = () => (
  <Suspense fallback={<ScreenFallback />}>
    <MainHeader title={TAB_CONFIG.Analytics.title} />
    <AnalyticsScreen />
  </Suspense>
);

const SettingsWithHeader = () => (
  <Suspense fallback={<ScreenFallback />}>
    <SettingsScreen />
  </Suspense>
);

const navigationRef = createNavigationContainerRef<ParamListBase>();

function navigateToWidgetTarget(target: WidgetRouteTarget): void {
  if (!navigationRef.isReady()) return;
  if (target.tab === 'Home') {
    navigationRef.navigate(
      'Home',
      target.openAddExpense
        ? { openAddAt: Date.now(), ...(target.prefill ? { prefill: target.prefill } : {}) }
        : undefined,
    );
  } else if (target.tab === 'Expenses') {
    navigationRef.navigate('Expenses', { initialTab: target.initialTab });
  } else {
    navigationRef.navigate('Analytics');
  }
}

function AppContent({ navReady }: { navReady: boolean }) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { isLoading } = useApp();

  useEffect(() => {
    if (isLoading || !navReady) return;
    let active = true;

    const handleUrl = (url: string | null) => {
      if (!active) return;
      const target = parseWidgetDeepLink(url);
      if (target) navigateToWidgetTarget(target);
    };

    Linking.getInitialURL()
      .then((initialUrl) => handleUrl(initialUrl))
      .catch(() => {});

    const sub = Linking.addEventListener('url', ({ url }) => handleUrl(url));
    return () => {
      active = false;
      sub.remove();
    };
  }, [isLoading, navReady]);

  if (isLoading) {
    return (
      <View
        style={[
          styles.container,
          { backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' },
        ]}
      >
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <Tab.Navigator
        tabBarPosition="bottom"
        tabBar={(props) => <BottomNavBar {...props} />}
        initialRouteName="Home"
        screenOptions={{
          swipeEnabled: true,
          lazy: true,
          lazyPlaceholder: () => <ScreenFallback />,
        }}
      >
        <Tab.Screen name="Home" component={HomeWithHeader} />
        <Tab.Screen name="Expenses" component={ExpensesWithHeader} />
        <Tab.Screen name="Analytics" component={AnalyticsWithHeader} />
        <Tab.Screen name="Settings" component={SettingsWithHeader} />
      </Tab.Navigator>
    </View>
  );
}

function ThemedRoot() {
  const { isDark, colors, paperTheme } = useAppTheme();
  const [navReady, setNavReady] = useState(false);

  return (
    <PaperProvider theme={paperTheme}>
      <ToastProvider>
        <ToastBridge />
        <View style={[styles.container, { backgroundColor: colors.background }]}>
          <StatusBar
            barStyle={isDark ? 'light-content' : 'dark-content'}
            backgroundColor="transparent"
            translucent
          />
          <NavigationContainer
            ref={navigationRef}
            onReady={() => setNavReady(true)}
            theme={{
              dark: isDark,
              colors: {
                primary: colors.primary,
                background: colors.background,
                card: colors.surface,
                text: colors.text,
                border: colors.surfaceLight,
                notification: colors.accent,
              },
              fonts: Platform.select({
                default: {
                  regular: { fontFamily: FONTS.text.regular, fontWeight: '400' },
                  medium: { fontFamily: FONTS.text.medium, fontWeight: '500' },
                  bold: { fontFamily: FONTS.text.bold, fontWeight: '700' },
                  heavy: { fontFamily: FONTS.text.extrabold, fontWeight: '800' },
                },
              }),
            }}
          >
            <AppContent navReady={navReady} />
          </NavigationContainer>
        </View>
      </ToastProvider>
    </PaperProvider>
  );
}

const FONT_TIMEOUT_MS = 5000;

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
    Sora_400Regular,
    Sora_500Medium,
    Sora_600SemiBold,
    Sora_700Bold,
    Sora_800ExtraBold,
  });

  const [fontTimedOut, setFontTimedOut] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setFontTimedOut(true), FONT_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, []);

  const isReady = fontsLoaded || fontError !== null || fontTimedOut;

  useEffect(() => {
    if (isReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [isReady]);

  useEffect(() => {
    if (fontError) {
      console.warn('[fonts] load failed, continuing with system fallback:', fontError);
    }
  }, [fontError]);

  if (!isReady) {
    return null;
  }

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <ErrorBoundary>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <AppProvider>
            <ThemedRoot />
          </AppProvider>
        </GestureHandlerRootView>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
