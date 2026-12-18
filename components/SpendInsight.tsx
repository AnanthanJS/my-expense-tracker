import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { IconAlertTriangle } from '@tabler/icons-react-native';
import { SPACING, TEXT, RADII, tint, calloutTint, calloutBorder } from '../constants/theme';
import { useAppTheme } from '../hooks/useAppTheme';
import { formatCurrencyCompact } from '../utils/formatCurrency';
import type { SpendDriver } from '../utils/insights';
import PressableScale from './PressableScale';

interface SpendInsightProps {
  driver: SpendDriver;
  currency: string;
  onView: () => void;
}

/**
 * Calls out the category responsible for an outsized share of the month.
 *
 * Replaces the plain "N categories over budget" banner: a category can be the
 * thing driving a month without having a limit set at all, which the old
 * banner could never surface.
 */
const SpendInsight: React.FC<SpendInsightProps> = ({ driver, currency, onView }) => {
  const { colors, isDark } = useAppTheme();
  const share = Math.round(driver.share * 100);

  return (
    <View
      style={[styles.container, {
        backgroundColor: calloutTint(colors.danger, isDark),
        borderColor: calloutBorder(colors.danger, isDark),
      }]}
      accessible
      accessibilityLabel={`${driver.category} is driving this month: ${formatCurrencyCompact(driver.amount, currency)}, ${share} percent of everything you spent`}
    >
      <View style={[styles.icon, { backgroundColor: tint(colors.danger, '1F') }]}>
        <IconAlertTriangle size={20} color={colors.dangerText} strokeWidth={2.2} />
      </View>

      <View style={styles.body}>
        {/* Two lines: the headline runs ~208px against ~188px of body width
            at 360dp, so pinning it to one line would clip the category name. */}
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
          {driver.category} is driving this month
        </Text>
        <Text style={[styles.detail, { color: colors.textMuted }]}>
          {formatCurrencyCompact(driver.amount, currency)} — {share}% of everything you spent
        </Text>
      </View>

      <PressableScale
        style={styles.actionBtn}
        onPress={onView}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityRole="button"
        accessibilityLabel={`View ${driver.category} in Analytics`}
      >
        <Text style={[styles.action, { color: colors.primary }]}>View</Text>
      </PressableScale>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.lg,
    borderRadius: RADII.lg,
    borderWidth: 1,
    marginBottom: SPACING.lg,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  body: { flex: 1, gap: 2 },
  title: { ...TEXT.rowTitle },
  detail: { ...TEXT.caption },
  actionBtn: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  action: { ...TEXT.button },
});

export default React.memo(SpendInsight);
