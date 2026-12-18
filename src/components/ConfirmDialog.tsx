import React from 'react';
import { SCRIM_COLOR } from '../constants/theme';
import { useAppTheme } from '../hooks/useAppTheme';
import ModalPortal from './ModalPortal';

export interface ConfirmAction {
  label: string;
  tone?: 'default' | 'primary' | 'danger';
  onPress: () => void;
}

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  actions: ConfirmAction[];
  onClose: () => void;
}

/**
 * In-app confirmation dialog replacing native Alert.alert
 * (avoids browser window.alert/window.confirm which are blocked in iframes).
 */
const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  visible,
  title,
  message,
  actions,
  onClose,
}) => {
  const { colors, glass, isDark } = useAppTheme();
  if (!visible) return null;

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-6 animate-scrim-in"
      style={{ backgroundColor: SCRIM_COLOR }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-[400px] rounded-[24px] border p-6 animate-fade-up"
        style={{
          backgroundColor: colors.surface,
          borderColor: glass.border,
          boxShadow: glass.shadowLg,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-display text-[20px] font-semibold text-center mb-2" style={{ color: colors.text }}>
          {title}
        </h3>
        <p className="text-[15px] leading-[22px] text-center mb-6" style={{ color: colors.textMuted }}>
          {message}
        </p>
        <div className="flex flex-wrap gap-3">
          {actions.map((act) => {
            const isDanger = act.tone === 'danger';
            const isPrimary = act.tone === 'primary';
            return (
              <button
                key={act.label}
                type="button"
                onClick={() => {
                  onClose();
                  act.onPress();
                }}
                className="flex-1 min-w-[90px] min-h-[46px] px-4 rounded-[12px] text-[15px] font-semibold cursor-pointer pressable-scale"
                style={{
                  background: isPrimary ? glass.primaryGradient : undefined,
                  backgroundColor: isDanger
                    ? (isDark ? colors.danger : colors.dangerText)
                    : isPrimary
                    ? undefined
                    : colors.surfaceLight,
                  boxShadow: isPrimary || isDanger ? glass.shadowMd : undefined,
                  color: isDanger
                    ? colors.onDanger
                    : isPrimary
                    ? colors.onPrimary
                    : colors.textMuted,
                }}
              >
                {act.label}
              </button>
            );
          })}
        </div>
      </div>
      </div>
    </ModalPortal>
  );
};

export default ConfirmDialog;
