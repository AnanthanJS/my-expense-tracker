import React, {
  createContext,
  useContext,
  useCallback,
  useRef,
  useState,
  useEffect,
  useMemo,
} from 'react';
import type { ReactNode } from 'react';
import Toast from '../components/Toast';
import type { ToastOptions } from '../components/Toast';

export type { ToastOptions, ToastVariant, ToastAction } from '../components/Toast';

interface ToastContextValue {
  show: (options: ToastOptions) => void;
  hide: () => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

const DEFAULT_DURATION = 2400;
const ACTION_DURATION = 5000;

interface QueuedToast extends ToastOptions {
  key: number;
}

export const ToastProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [current, setCurrent] = useState<QueuedToast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextKey = useRef(0);

  const clearTimer = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  const hide = useCallback(() => {
    clearTimer();
    setCurrent(null);
  }, [clearTimer]);

  const show = useCallback(
    (options: ToastOptions) => {
      clearTimer();
      nextKey.current += 1;
      setCurrent({ ...options, key: nextKey.current });

      const sticky = options.variant === 'error' && options.duration === undefined;
      if (!sticky) {
        const fallback = options.action ? ACTION_DURATION : DEFAULT_DURATION;
        timer.current = setTimeout(() => setCurrent(null), options.duration ?? fallback);
      }
    },
    [clearTimer],
  );

  useEffect(() => clearTimer, [clearTimer]);

  const value = useMemo(() => ({ show, hide }), [show, hide]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {current && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-[600px] z-50 pointer-events-none">
          <Toast
            key={current.key}
            variant={current.variant}
            title={current.title}
            meta={current.meta}
            action={current.action}
            duration={current.duration}
            onDismiss={hide}
          />
        </div>
      )}
    </ToastContext.Provider>
  );
};

export const useToast = (): ToastContextValue => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};
