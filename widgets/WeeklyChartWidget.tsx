import React from 'react';
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { formatCurrencyCompact } from '../utils/formatCurrency';
import { WIDGET_URIS, type WidgetSnapshot } from '../utils/widgetSnapshot';
import {
  buildPlusSvg,
  buildWeeklyBarChartSvg,
  getWidgetPalette,
  WIDGET_FONTS,
} from './widgetTheme';

interface WeeklyChartWidgetProps {
  snapshot: WidgetSnapshot;
  isDark: boolean;
  width?: number;
  height?: number;
}

export const WeeklyChartWidget: React.FC<WeeklyChartWidgetProps> = ({
  snapshot,
  isDark,
  width = 300,
  height = 140,
}) => {
  const p = getWidgetPalette(isDark);
  const plusSvg = buildPlusSvg(p.onPrimary, 11);
  const chartWidth = Math.max(180, Math.round(width - 28));
  const chartHeight = height >= 180 ? 86 : 56;
  const chartSvg = buildWeeklyBarChartSvg(
    snapshot.last7Days,
    p.primary,
    snapshot.todayVsAllowance === 'over' ? p.danger : p.success,
    p.textDim,
    p.surfaceMuted,
    snapshot.weeklyAverage,
    chartWidth,
    chartHeight,
  );

  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: p.surface,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: p.border,
        padding: 13,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
      clickAction="OPEN_URI"
      clickActionData={{ uri: WIDGET_URIS.analytics }}
      accessibilityLabel={`Last 7 days spending ${formatCurrencyCompact(snapshot.weeklyTotal, snapshot.currency)}`}
    >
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
            text="Last 7 Days"
            style={{ fontFamily: WIDGET_FONTS.textSemiBold, fontSize: 11, color: p.textDim }}
            maxLines={1}
          />
          <TextWidget
            text={formatCurrencyCompact(snapshot.weeklyTotal, snapshot.currency)}
            style={{ fontFamily: WIDGET_FONTS.displayBold, fontSize: 19, color: p.text }}
            maxLines={1}
          />
        </FlexWidget>

        <FlexWidget
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: p.primary,
            borderRadius: 999,
            paddingHorizontal: 10,
            paddingVertical: 6,
          }}
          clickAction="OPEN_URI"
          clickActionData={{ uri: WIDGET_URIS.quickAdd }}
          accessibilityLabel="Quick add expense"
        >
          <SvgWidget svg={plusSvg} style={{ width: 11, height: 11, marginRight: 4 }} />
          <TextWidget
            text="Add"
            style={{ fontFamily: WIDGET_FONTS.textSemiBold, fontSize: 11, color: p.onPrimary }}
          />
        </FlexWidget>
      </FlexWidget>

      <FlexWidget style={{ width: 'match_parent', flexDirection: 'column', marginVertical: 4 }}>
        <SvgWidget svg={chartSvg} style={{ width: 'match_parent', height: chartHeight }} />
        <FlexWidget
          style={{
            width: 'match_parent',
            flexDirection: 'row',
            justifyContent: 'space-between',
            marginTop: 3,
          }}
        >
          {snapshot.last7Days.map((day) => (
            <TextWidget
              key={day.iso}
              text={day.label}
              style={{
                fontFamily: day.isToday ? WIDGET_FONTS.textSemiBold : WIDGET_FONTS.textRegular,
                fontSize: 10,
                color: day.isToday ? p.text : p.textDim,
              }}
            />
          ))}
        </FlexWidget>
      </FlexWidget>

      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <TextWidget
          text={`Avg ${formatCurrencyCompact(snapshot.weeklyAverage, snapshot.currency)}/day`}
          style={{ fontFamily: WIDGET_FONTS.textRegular, fontSize: 10, color: p.textDim }}
          maxLines={1}
        />
        <TextWidget
          text={snapshot.weeklyMaxDayLabel ? `Peak: ${snapshot.weeklyMaxDayLabel}` : 'No spend'}
          style={{ fontFamily: WIDGET_FONTS.textSemiBold, fontSize: 10, color: p.textMuted }}
          maxLines={1}
        />
      </FlexWidget>
    </FlexWidget>
  );
};
