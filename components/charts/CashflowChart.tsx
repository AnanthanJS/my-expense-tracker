import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { staggerDelay } from '../../constants/motion';
import { RADII, SPACING, TEXT } from '../../constants/theme';
import { useAppTheme } from '../../hooks/useAppTheme';
import { formatCurrencyCompact } from '../../utils/formatCurrency';
import type { CashflowPoint } from '../../utils/insights';
import AnimatedColumn from './AnimatedColumn';

interface CashflowChartProps {
  points: CashflowPoint[];
  currency: string;
}

const CHART_HEIGHT = 136;

const CashflowChart: React.FC<CashflowChartProps> = ({ points, currency }) => {
  const { colors } = useAppTheme();

  const maxValue = useMemo(() => {
    const peak = Math.max(1, ...points.flatMap((p) => [p.income, p.spent]));
    return peak * 1.08;
  }, [points]);

  return (
    <View style={styles.container}>
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: colors.success }]} />
          <Text style={[styles.legendLabel, { color: colors.textMuted }]}>Income</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: colors.primary }]} />
          <Text style={[styles.legendLabel, { color: colors.textMuted }]}>Spend</Text>
        </View>
      </View>

      <View style={styles.columns}>
        {points.map((pt, idx) => {
          const incomeHeight =
            pt.income > 0 ? Math.max(4, Math.round((pt.income / maxValue) * CHART_HEIGHT)) : 0;
          const spentHeight =
            pt.spent > 0 ? Math.max(4, Math.round((pt.spent / maxValue) * CHART_HEIGHT)) : 0;
          const overspent = pt.spent > pt.income && pt.income > 0;
          const netTone = pt.net >= 0 ? colors.successText : colors.dangerText;

          return (
            <View key={pt.label} style={styles.slot}>
              <View style={[styles.plotArea, { borderBottomColor: colors.surfaceLight }]}>
                <AnimatedColumn
                  delay={staggerDelay(idx)}
                  style={[
                    styles.bar,
                    {
                      height: incomeHeight,
                      backgroundColor: colors.success,
                      opacity: pt.isCurrent ? 0.95 : 0.65,
                    },
                  ]}
                />
                <AnimatedColumn
                  delay={staggerDelay(idx)}
                  style={[
                    styles.bar,
                    {
                      height: spentHeight,
                      backgroundColor: overspent ? colors.danger : colors.primary,
                      opacity: pt.isCurrent ? 1 : 0.72,
                    },
                  ]}
                />
              </View>

              <Text
                style={[styles.monthLabel, { color: pt.isCurrent ? colors.text : colors.textDim }]}
                numberOfLines={1}
              >
                {pt.label}
              </Text>
              <Text
                style={[styles.netLabel, { color: netTone }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {pt.net >= 0 ? '+' : '-'}
                {formatCurrencyCompact(Math.abs(pt.net), currency)}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: SPACING.lg,
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.lg,
    marginBottom: SPACING.md,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  legendLabel: {
    ...TEXT.caption,
  },
  columns: {
    flexDirection: 'row',
    gap: SPACING.sm,
    alignItems: 'flex-end',
  },
  slot: {
    flex: 1,
    alignItems: 'center',
    gap: SPACING.xs,
  },
  plotArea: {
    width: '100%',
    height: CHART_HEIGHT,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: SPACING.xs,
    borderBottomWidth: 1,
  },
  bar: {
    width: 12,
    borderTopLeftRadius: RADII.xs / 2,
    borderTopRightRadius: RADII.xs / 2,
  },
  monthLabel: {
    ...TEXT.labelSm,
  },
  netLabel: {
    ...TEXT.moneySm,
  },
});

export default React.memo(CashflowChart);
