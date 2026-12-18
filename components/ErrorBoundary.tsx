import React, { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { IconAlertTriangle } from '@tabler/icons-react-native';
import { RADII, SPACING, TEXT, tint } from '../constants/theme';
import { useAppTheme } from '../hooks/useAppTheme';
import { clearAllData } from '../utils/storage';
import PressableScale from './PressableScale';

type ThemeColors = ReturnType<typeof useAppTheme>['colors'];

interface Props {
  children: ReactNode;
  colors: ThemeColors;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  private handleClearData = () => {
    Alert.alert(
      'Reset stored app data?',
      'This deletes saved expenses, recurring bills, and settings on this device if corrupt storage is causing crashes.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset data',
          style: 'destructive',
          onPress: () => {
            void clearAllData().finally(() => {
              this.setState({ hasError: false, error: null });
            });
          },
        },
      ],
    );
  };

  public render() {
    const { colors } = this.props;

    if (this.state.hasError) {
      return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
          <View style={[styles.iconWrap, { backgroundColor: tint(colors.danger, '1A') }]}>
            <IconAlertTriangle size={32} color={colors.dangerText} strokeWidth={2} />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>Something went wrong</Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            An unexpected error occurred. Try reloading the screen, or reset stored data if it persists.
          </Text>
          <View style={styles.actions}>
            <PressableScale
              style={[styles.button, { backgroundColor: colors.primary }]}
              onPress={this.handleReset}
              accessibilityRole="button"
              accessibilityLabel="Try again"
            >
              <Text style={[styles.buttonText, { color: colors.onPrimary }]}>Try Again</Text>
            </PressableScale>
            <PressableScale
              style={[
                styles.secondaryBtn,
                { borderColor: colors.surfaceLight, backgroundColor: colors.surface },
              ]}
              onPress={this.handleClearData}
              accessibilityRole="button"
              accessibilityLabel="Reset stored app data"
            >
              <Text style={[styles.buttonText, { color: colors.dangerText }]}>
                Reset stored app data
              </Text>
            </PressableScale>
          </View>
        </View>
      );
    }

    return this.props.children;
  }
}

const ThemedErrorBoundary: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { colors } = useAppTheme();
  return <ErrorBoundary colors={colors}>{children}</ErrorBoundary>;
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xxl,
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: RADII.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.lg,
  },
  title: {
    ...TEXT.title,
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },
  subtitle: {
    ...TEXT.proseLg,
    textAlign: 'center',
    marginBottom: SPACING.xl,
  },
  actions: {
    width: '100%',
    maxWidth: 320,
    gap: SPACING.md,
  },
  button: {
    paddingHorizontal: SPACING.xl,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADII.sm,
  },
  secondaryBtn: {
    paddingHorizontal: SPACING.xl,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
  buttonText: {
    ...TEXT.button,
  },
});

export default ThemedErrorBoundary;
