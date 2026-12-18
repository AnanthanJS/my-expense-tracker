import React from 'react';
import { IconAlertTriangle, IconRefresh, IconTrash, IconChevronDown, IconChevronUp } from '@tabler/icons-react';
import { clearAllData } from '../utils/storage';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  showDetails: boolean;
  confirmReset: boolean;
}

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    error: null,
    showDetails: false,
    confirmReset: false,
  };

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Unhandled app error:', error, info.componentStack);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null, showDetails: false, confirmReset: false });
  };

  private handleResetData = async () => {
    try {
      await clearAllData();
    } catch {
      // Fallback: wipe keys directly
      try {
        localStorage.removeItem('@expenses_v1');
        localStorage.removeItem('@settings_v1');
        localStorage.removeItem('@recurring_expenses_v1');
        localStorage.removeItem('@schema_version');
      } catch {
        // Ignore
      }
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isDark =
      typeof document !== 'undefined' &&
      document.documentElement.style.colorScheme === 'dark';

    const bg = isDark ? '#000000' : '#f8fafc';
    const surface = isDark ? '#141414' : '#ffffff';
    const border = isDark ? '#27272a' : '#e2e8f0';
    const text = isDark ? '#f8fafc' : '#0f172a';
    const muted = isDark ? '#94a3b8' : '#475569';
    const primary = isDark ? '#60a5fa' : '#2563eb';
    const onPrimary = isDark ? '#000000' : '#ffffff';
    const danger = isDark ? '#f87171' : '#ef4444';
    const dangerText = isDark ? '#f87171' : '#b91c1c';
    const dangerButtonBg = isDark ? '#f87171' : '#b91c1c';
    const onDanger = isDark ? '#000000' : '#ffffff';

    return (
      <div
        role="alert"
        className="min-h-screen flex items-center justify-center p-6"
        style={{ backgroundColor: bg, color: text }}
      >
        <div
          className="w-full max-w-[440px] rounded-[24px] border p-6 flex flex-col gap-4"
          style={{ backgroundColor: surface, borderColor: border }}
        >
          <div
            className="w-12 h-12 rounded-[14px] flex items-center justify-center"
            style={{ backgroundColor: isDark ? 'rgba(248,113,113,0.16)' : 'rgba(239,68,68,0.12)' }}
          >
            <IconAlertTriangle size={24} color={danger} stroke={2} />
          </div>

          <div>
            <h1 className="font-display text-[24px] leading-[30px] font-bold m-0" style={{ color: text }}>
              Something went wrong
            </h1>
            <p className="text-[15px] leading-[22px] mt-2 m-0" style={{ color: muted }}>
              An unexpected error interrupted this screen. You can retry, or reset stored app data
              if corrupt local data is causing a loop.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={this.handleReset}
              className="w-full min-h-[48px] rounded-[14px] flex items-center justify-center gap-2 text-[15px] font-semibold cursor-pointer pressable-scale"
              style={{ backgroundColor: primary, color: onPrimary }}
            >
              <IconRefresh size={18} stroke={2.2} />
              <span>Try Again</span>
            </button>

            {!this.state.confirmReset ? (
              <button
                type="button"
                onClick={() => this.setState({ confirmReset: true })}
                className="w-full min-h-[48px] rounded-[14px] border flex items-center justify-center gap-2 text-[15px] font-semibold cursor-pointer pressable-scale"
                style={{ borderColor: border, color: dangerText, backgroundColor: 'transparent' }}
              >
                <IconTrash size={17} stroke={2} />
                <span>Reset app data</span>
              </button>
            ) : (
              <div
                className="rounded-[14px] border p-3 flex flex-col gap-2"
                style={{ borderColor: danger, backgroundColor: isDark ? 'rgba(248,113,113,0.1)' : '#fef2f2' }}
              >
                <p className="text-[13px] font-medium m-0" style={{ color: text }}>
                  This permanently clears local expenses, loans, and settings.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => this.setState({ confirmReset: false })}
                    className="flex-1 min-h-[44px] rounded-[10px] border text-[13px] font-semibold cursor-pointer"
                    style={{ borderColor: border, color: muted }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void this.handleResetData()}
                    className="flex-1 min-h-[44px] rounded-[10px] text-[13px] font-semibold cursor-pointer"
                    style={{ backgroundColor: dangerButtonBg, color: onDanger }}
                  >
                    Confirm Reset
                  </button>
                </div>
              </div>
            )}
          </div>

          {this.state.error && (
            <div className="pt-1 border-t" style={{ borderColor: border }}>
              <button
                type="button"
                onClick={() => this.setState((s) => ({ showDetails: !s.showDetails }))}
                className="flex items-center justify-between w-full py-2 text-[12px] font-medium cursor-pointer"
                style={{ color: muted }}
              >
                <span>Error details</span>
                {this.state.showDetails ? <IconChevronUp size={16} /> : <IconChevronDown size={16} />}
              </button>
              {this.state.showDetails && (
                <pre
                  className="text-[12px] leading-[18px] p-3 rounded-[10px] overflow-x-auto m-0 mt-1"
                  style={{
                    backgroundColor: isDark ? '#1f1f1f' : '#f1f5f9',
                    color: muted,
                  }}
                >
                  {this.state.error.message || String(this.state.error)}
                </pre>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
