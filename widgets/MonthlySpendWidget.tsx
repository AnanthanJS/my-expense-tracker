import React from 'react';
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { formatCurrencyCompact } from '../utils/formatCurrency';
import {
  buildWidgetStatusSummary,
  WIDGET_URIS,
  type WidgetSnapshot,
} from '../utils/widgetSnapshot';
import {
  buildPlusSvg,
  buildProgressBarSvg,
  getWidgetPalette,
  WIDGET_FONTS,
} from './widgetTheme';

interface MonthlySpendWidgetProps {
  snapshot: WidgetSnapshot;
  isDark: boolean;
}

export const MonthlySpendWidget: React.FC<MonthlySpendWidgetProps> = ({ snapshot, isDark }) => {
  const p = getWidgetPalette(isDark);

  const barColor = snapshot.overBudget
    ? p.danger
    : snapshot.budgetRatio >= 0.9
      ? p.warning
      : p.primary;

  const statusColor = snapshot.overBudget
    ? p.dangerText
    : snapshot.budgetRatio >= 0.9
      ? p.warningText
      : p.textMuted;

  const progressSvg = buildProgressBarSvg(snapshot.budgetRatio, barColor, p.surfaceMuted, 240, 8);
  const plusSvg = buildPlusSvg(p.onPrimary, 12);
  const statusText = buildWidgetStatusSummary(snapshot);

  const topLine = snapshot.topCategory
    ? `Top: ${snapshot.topCategory.name} (${formatCurrencyCompact(snapshot.topCategory.amount, snapshot.currency)})`
    : 'No spending yet';

  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: p.surface,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: p.border,
        padding: 14,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
      clickAction="OPEN_URI"
      clickActionData={{ uri: WIDGET_URIS.home }}
      accessibilityLabel={`Monthly Spend for ${snapshot.monthLabel}, ${formatCurrencyCompact(snapshot.monthSpent, snapshot.currency)} spent, ${statusText}`}
    >
      {/* Header row */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget
            text={snapshot.monthLabel}
            style={{
              fontFamily: WIDGET_FONTS.textSemiBold,
              fontSize: 12,
              color: p.textDim,
            }}
            maxLines={1}
          />
          <TextWidget
            text="Spent this month"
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
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: p.primary,
            borderRadius: 999,
            paddingHorizontal: 11,
            paddingVertical: 7,
          }}
          clickAction="OPEN_URI"
          clickActionData={{ uri: WIDGET_URIS.addExpense }}
          accessibilityLabel="Log new expense"
        >
          <SvgWidget svg={plusSvg} style={{ width: 12, height: 12, marginRight: 4 }} />
          <TextWidget
            text="Log"
            style={{
              fontFamily: WIDGET_FONTS.textSemiBold,
              fontSize: 12,
              color: p.onPrimary,
            }}
          />
        </FlexWidget>
      </FlexWidget>

      {/* Spend & status */}
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'column', marginVertical: 4 }}>
        <TextWidget
          text={formatCurrencyCompact(snapshot.monthSpent, snapshot.currency)}
          style={{
            fontFamily: WIDGET_FONTS.displayBold,
            fontSize: 24,
            color: p.text,
          }}
          maxLines={1}
        />
        <TextWidget
          text={statusText}
          style={{
            fontFamily: WIDGET_FONTS.textMedium,
            fontSize: 12,
            color: statusColor,
            marginTop: 2,
          }}
          maxLines={1}
          truncate="END"
        />
      </FlexWidget>

      {/* Progress bar + footer */}
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'column' }}>
        <SvgWidget
          svg={progressSvg}
          style={{ width: 'match_parent', height: 8, marginBottom: 6 }}
        />
        <FlexWidget
          style={{
            width: 'match_parent',
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <TextWidget
            text={topLine}
            style={{
              fontFamily: WIDGET_FONTS.textRegular,
              fontSize: 11,
              color: p.textDim,
              marginRight: 8,
            }}
            maxLines={1}
            truncate="END"
          />
          <TextWidget
            text={`Today ${formatCurrencyCompact(snapshot.todaySpent, snapshot.currency)}`}
            style={{
              fontFamily: WIDGET_FONTS.textSemiBold,
              fontSize: 11,
              color: p.textMuted,
            }}
            maxLines={1}
          />
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
};
