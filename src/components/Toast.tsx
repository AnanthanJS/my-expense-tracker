import React from 'react';
import { IconCheck, IconAlertTriangle, IconTrash, IconX } from '@tabler/icons-react';
import {
  ELEVATION,
  RADII,
  SPACING,
  TEXT,
  calloutBorder,
  tint,
} from '../constants/theme';
import { useAppTheme } from '../hooks/useAppTheme';
import { triggerHaptic } from '../hooks/useMotion';
import type { TablerIconComponent } from '../constants/categories';

export type ToastVariant = 'success' | 'warning' | 'destructive' | 'error';

export interface ToastAction {
  label: string;
  onPress: () => void;
}

export interface ToastOptions {
  variant: ToastVariant;
  title: string;
  meta?: string;
  action?: ToastAction;
  duration?: number;
}

interface ToastProps extends ToastOptions {
  onDismiss: () => void;
}

const ICONS: Record<ToastVariant, TablerIconComponent> = {
  success: IconCheck,
  warning: IconAlertTriangle,
  destructive: IconTrash,
  error: IconX,
};

const TINTED_BORDER: ToastVariant[] = ['destructive', 'error'];

const Toast: React.FC<ToastProps> = ({ variant, title, meta, action, onDismiss }) => {
  const { colors, glass, isDark } = useAppTheme();
  const Icon = ICONS[variant];

  const iconColor =
    variant === 'success'
      ? colors.success
      : variant === 'warning'
        ? colors.warning
        : colors.danger;

  const actionTextColor =
    variant === 'success'
      ? colors.successText
      : variant === 'warning'
        ? colors.warningText
        : colors.dangerText;

  const actionBg = tint(iconColor, isDark ? '24' : '1A');
  const tintedBorder = TINTED_BORDER.includes(variant);

  return (
    <div
      role="status"
      aria-live="polite"
      onClick={onDismiss}
      className="animate-toast flex items-center min-h-[52px] border cursor-pointer select-none pointer-events-auto"
      style={{
        gap: SPACING.md,
        paddingLeft: SPACING.lg,
        paddingRight: SPACING.lg,
        paddingTop: SPACING.sm,
        paddingBottom: SPACING.sm,
        borderRadius: RADII.md,
        backgroundColor: glass.toast,
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
        borderColor: tintedBorder ? calloutBorder(colors.danger, isDark) : glass.border,
        boxShadow: isDark ? ELEVATION.dark.lg : ELEVATION.light.lg,
      }}
    >
      <Icon size={20} color={iconColor} stroke={2.4} className="shrink-0" />
      <span
        className="flex-1 truncate"
        style={{ ...TEXT.rowTitle, fontWeight: 700, color: colors.text }}
      >
        {title}
      </span>
      {meta && (
        <span
          className="shrink-0"
          style={{ ...TEXT.moneyBody, color: colors.textMuted }}
        >
          {meta}
        </span>
      )}
      {action && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            triggerHaptic('light');
            action.onPress();
            onDismiss();
          }}
          className="min-h-[44px] shrink-0 cursor-pointer pressable-scale flex items-center justify-center"
          style={{
            paddingLeft: SPACING.md,
            paddingRight: SPACING.md,
            borderRadius: RADII.xs,
            backgroundColor: actionBg,
            color: actionTextColor,
            ...TEXT.label,
            fontWeight: 700,
          }}
        >
          {action.label}
        </button>
      )}
    </div>
  );
};

export default Toast;
