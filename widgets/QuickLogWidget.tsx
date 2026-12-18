import React from 'react';
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { formatCurrencyCompact } from '../utils/formatCurrency';
import { WIDGET_URIS, type WidgetSnapshot } from '../utils/widgetSnapshot';
import { buildPlusSvg, getWidgetPalette, WIDGET_FONTS } from './widgetTheme';

interface QuickLogWidgetProps {
  snapshot: WidgetSnapshot;
  isDark: boolean;
}

export const QuickLogWidget: React.FC<QuickLogWidgetProps> = ({ snapshot, isDark }) => {
  const p = getWidgetPalette(isDark);
  const plusSvg = buildPlusSvg(p.onPrimary, 13);

  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: p.surface,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: p.border,
        paddingHorizontal: 14,
        paddingVertical: 10,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
      clickAction="OPEN_URI"
      clickActionData={{ uri: WIDGET_URIS.addExpense }}
      accessibilityLabel={`Quick add expense. Today's spend ${formatCurrencyCompact(snapshot.todaySpent, snapshot.currency)}`}
    >
      <FlexWidget style={{ flexDirection: 'column', marginRight: 8 }}>
        <TextWidget
          text="Today"
          style={{
            fontFamily: WIDGET_FONTS.textMedium,
            fontSize: 11,
            color: p.textDim,
          }}
          maxLines={1}
        />
        <TextWidget
          text={formatCurrencyCompact(snapshot.todaySpent, snapshot.currency)}
          style={{
            fontFamily: WIDGET_FONTS.displayBold,
            fontSize: 18,
            color: p.text,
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
          paddingHorizontal: 12,
          paddingVertical: 8,
        }}
        clickAction="OPEN_URI"
        clickActionData={{ uri: WIDGET_URIS.addExpense }}
        accessibilityLabel="Add expense"
      >
        <SvgWidget svg={plusSvg} style={{ width: 13, height: 13, marginRight: 4 }} />
        <TextWidget
          text="Add"
          style={{
            fontFamily: WIDGET_FONTS.textSemiBold,
            fontSize: 12,
            color: p.onPrimary,
          }}
        />
      </FlexWidget>
    </FlexWidget>
  );
};
