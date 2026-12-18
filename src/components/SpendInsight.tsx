import React from 'react';
import { IconAlertTriangle } from '@tabler/icons-react';
import { tint, calloutTint, calloutBorder } from '../constants/theme';
import { useAppTheme } from '../hooks/useAppTheme';
import { formatCurrencyCompact } from '../utils/formatCurrency';
import type { SpendDriver } from '../utils/insights';

interface SpendInsightProps {
  driver: SpendDriver;
  currency: string;
  onView: () => void;
}

const SpendInsight: React.FC<SpendInsightProps> = ({ driver, currency, onView }) => {
  const { colors, isDark } = useAppTheme();
  const share = Math.round(driver.share * 100);

  return (
    <div
      className="flex items-center gap-3 p-4 rounded-[20px] border mb-4"
      style={{
        backgroundColor: calloutTint(colors.danger, isDark),
        borderColor: calloutBorder(colors.danger, isDark),
      }}
    >
      <div
        className="w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0"
        style={{ backgroundColor: tint(colors.danger, '1F') }}
      >
        <IconAlertTriangle size={20} color={colors.danger} stroke={2.2} />
      </div>

      <div className="flex-1 min-w-0 flex flex-col gap-0.5">
        <p className="text-[15px] leading-[22px] font-medium m-0" style={{ color: colors.text }}>
          {driver.category} is driving this month
        </p>
        <p className="text-[12px] leading-[16px] m-0 tabular-nums" style={{ color: colors.textMuted }}>
          {formatCurrencyCompact(driver.amount, currency)} — {share}% of everything you spent
        </p>
      </div>

      <button
        type="button"
        onClick={onView}
        aria-label={`View ${driver.category} in Analytics`}
        className="shrink-0 text-[15px] leading-[22px] font-semibold min-h-[44px] px-2 flex items-center cursor-pointer pressable-scale"
        style={{ color: colors.primary }}
      >
        View
      </button>
    </div>
  );
};

export default React.memo(SpendInsight);
