import React from 'react';
import { FlexWidget, OverlapWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { formatCurrencyCompact } from '../utils/formatCurrency';
import { WIDGET_URIS, type WidgetSnapshot } from '../utils/widgetSnapshot';
import {
  buildBudgetRingSvg,
  buildPlusSvg,
  getWidgetPalette,
  WIDGET_FONTS,
} from './widgetTheme';

interface BudgetGaugeWidgetProps {
  snapshot: WidgetSnapshot;
  isDark: boolean;
  width?: number;
  height?: number;
}

export const BudgetGaugeWidget: React.FC<BudgetGaugeWidgetProps> = ({
  snapshot,
  isDark,
  width = 140,
  height = 140,
}) => {
  const p = getWidgetPalette(isDark);
  const ringColor = snapshot.overBudget
    ? p.danger
    : snapshot.budgetRatio >= 0.9
      ? p.warning
      : p.primary;
  const textColor = snapshot.overBudget
    ? p.dangerText
    : snapshot.budgetRatio >= 0.9
      ? p.warningText
      : p.text;

  const ringSize = Math.max(66, Math.min(96, Math.min(width, height) - 48));
  const ringSvg = buildBudgetRingSvg(
    snapshot.budget > 0 ? snapshot.budgetRatio : 0,
    ringColor,
    p.surfaceMuted,
    ringSize,
    9,
  );
  const plusSvg = buildPlusSvg(p.onPrimary, 12);
  const pctText = snapshot.budget > 0 ? `${Math.round(snapshot.budgetRatio * 100)}%` : '—';
  const bottomText =
    snapshot.budget > 0
      ? snapshot.overBudget
        ? `${formatCurrencyCompact(Math.abs(snapshot.remaining), snapshot.currency)} over`
        : `${formatCurrencyCompact(snapshot.remaining, snapshot.currency)} left`
      : formatCurrencyCompact(snapshot.monthSpent, snapshot.currency);

  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: p.surface,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: p.border,
        padding: 12,
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
      clickAction="OPEN_URI"
      clickActionData={{ uri: WIDGET_URIS.home }}
      accessibilityLabel={`Budget gauge ${pctText}, ${bottomText}`}
    >
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <TextWidget
          text="Budget"
          style={{
            fontFamily: WIDGET_FONTS.textSemiBold,
            fontSize: 11,
            color: p.textDim,
          }}
          maxLines={1}
        />
        <FlexWidget
          style={{
            width: 24,
            height: 24,
            borderRadius: 999,
            backgroundColor: p.primary,
            alignItems: 'center',
            justifyContent: 'center',
          }}
          clickAction="OPEN_URI"
          clickActionData={{ uri: WIDGET_URIS.quickAdd }}
          accessibilityLabel="Quick add expense"
        >
          <SvgWidget svg={plusSvg} style={{ width: 12, height: 12 }} />
        </FlexWidget>
      </FlexWidget>

      <OverlapWidget
        style={{
          width: ringSize,
          height: ringSize,
        }}
      >
        <SvgWidget svg={ringSvg} style={{ width: ringSize, height: ringSize }} />
        <FlexWidget
          style={{
            width: ringSize,
            height: ringSize,
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <TextWidget
            text={pctText}
            style={{
              fontFamily: WIDGET_FONTS.displayBold,
              fontSize: 16,
              color: textColor,
            }}
            maxLines={1}
          />
          <TextWidget
            text="used"
            style={{
              fontFamily: WIDGET_FONTS.textRegular,
              fontSize: 9,
              color: p.textDim,
            }}
            maxLines={1}
          />
        </FlexWidget>
      </OverlapWidget>

      <TextWidget
        text={bottomText}
        style={{
          fontFamily: WIDGET_FONTS.textSemiBold,
          fontSize: 11,
          color: snapshot.overBudget ? p.dangerText : p.textMuted,
        }}
        maxLines={1}
        truncate="END"
      />
    </FlexWidget>
  );
};
