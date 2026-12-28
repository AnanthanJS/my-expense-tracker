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
  width = 148,
  height = 148,
}) => {
  const p = getWidgetPalette(isDark);
  const ringColor = snapshot.overBudget
    ? p.danger
    : snapshot.budgetRatio >= 0.9
      ? p.warning
      : p.success;
  const amountColor = snapshot.overBudget
    ? p.dangerText
    : snapshot.budgetRatio >= 0.9
      ? p.warningText
      : p.text;

  const ringSize = Math.max(76, Math.min(96, Math.min(width, height) - 52));
  const rawPct = snapshot.budget > 0 ? Math.round((snapshot.monthSpent / snapshot.budget) * 100) : 0;
  const ringSvg = buildBudgetRingSvg(
    snapshot.budget > 0 ? snapshot.budgetRatio : 0,
    ringColor,
    p.surfaceMuted,
    ringSize,
    10,
  );
  const plusSvg = buildPlusSvg(p.onPrimary, 14);
  const pctText = snapshot.budget > 0 ? `${rawPct}%` : '—';
  const amountText =
    snapshot.budget > 0
      ? formatCurrencyCompact(Math.abs(snapshot.remaining), snapshot.currency)
      : formatCurrencyCompact(snapshot.monthSpent, snapshot.currency);
  const subText =
    snapshot.budget > 0 ? (snapshot.overBudget ? 'over' : 'left') : 'spent';

  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: p.surface,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: p.border,
        padding: 13,
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
      clickAction="OPEN_URI"
      clickActionData={{ uri: WIDGET_URIS.home }}
      accessibilityLabel={`Budget gauge ${pctText}, ${amountText} ${subText}`}
    >
      {/* Centered progress ring */}
      <FlexWidget style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <OverlapWidget style={{ width: ringSize, height: ringSize }}>
          <SvgWidget svg={ringSvg} style={{ width: ringSize, height: ringSize }} />
          <FlexWidget
            style={{
              width: ringSize,
              height: ringSize,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <TextWidget
              text={pctText}
              style={{
                fontFamily: WIDGET_FONTS.displayBold,
                fontSize: 20,
                color: p.text,
              }}
              maxLines={1}
            />
          </FlexWidget>
        </OverlapWidget>
      </FlexWidget>

      {/* Bottom row: amount left/over + square + button */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: 6,
        }}
      >
        <FlexWidget style={{ flexDirection: 'column', marginRight: 6 }}>
          <TextWidget
            text={amountText}
            style={{
              fontFamily: WIDGET_FONTS.displaySemiBold,
              fontSize: 13,
              color: amountColor,
            }}
            maxLines={1}
          />
          <TextWidget
            text={subText}
            style={{
              fontFamily: WIDGET_FONTS.textRegular,
              fontSize: 11,
              color: p.textDim,
            }}
            maxLines={1}
          />
        </FlexWidget>

        <FlexWidget
          style={{
            width: 34,
            height: 34,
            borderRadius: 11,
            backgroundColor: p.primary,
            alignItems: 'center',
            justifyContent: 'center',
          }}
          clickAction="OPEN_URI"
          clickActionData={{ uri: WIDGET_URIS.quickAdd }}
          accessibilityLabel="Quick add expense"
        >
          <SvgWidget svg={plusSvg} style={{ width: 14, height: 14 }} />
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
};
