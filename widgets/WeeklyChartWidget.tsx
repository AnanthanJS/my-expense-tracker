import React from 'react';
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { formatCurrencyCompact } from '../utils/formatCurrency';
import { WIDGET_URIS, type WidgetSnapshot } from '../utils/widgetSnapshot';
import { buildWeeklyBarChartSvg, getWidgetPalette, WIDGET_FONTS } from './widgetTheme';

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
  const chartWidth = Math.max(180, Math.round(width - 30));
  const chartHeight = Math.max(46, Math.min(60, height - 88));
  const chartSvg = buildWeeklyBarChartSvg(
    snapshot.last7Days,
    p.textDim,
    snapshot.todayVsAllowance === 'over' ? p.danger : p.success,
    p.textMuted,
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
        borderRadius: 22,
        borderWidth: 1,
        borderColor: p.border,
        paddingHorizontal: 15,
        paddingVertical: 13,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
      clickAction="OPEN_URI"
      clickActionData={{ uri: WIDGET_URIS.analytics }}
      accessibilityLabel={`Last 7 days spending ${formatCurrencyCompact(snapshot.weeklyTotal, snapshot.currency)}`}
    >
      {/* Top row: total + 7 days | Peak day */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
          <TextWidget
            text={formatCurrencyCompact(snapshot.weeklyTotal, snapshot.currency)}
            style={{
              fontFamily: WIDGET_FONTS.displayBold,
              fontSize: 21,
              color: p.text,
              marginRight: 7,
            }}
            maxLines={1}
          />
          <TextWidget
            text="7 days"
            style={{ fontFamily: WIDGET_FONTS.textRegular, fontSize: 12, color: p.textDim }}
            maxLines={1}
          />
        </FlexWidget>

        <TextWidget
          text={snapshot.weeklyMaxDayLabel ? `Peak ${snapshot.weeklyMaxDayLabel.replace('(', '').replace(')', '')}` : 'No spend'}
          style={{ fontFamily: WIDGET_FONTS.textRegular, fontSize: 11, color: p.textDim }}
          maxLines={1}
        />
      </FlexWidget>

      {/* 7-day bar chart with dashed average line */}
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'column', marginTop: 4 }}>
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
    </FlexWidget>
  );
};
