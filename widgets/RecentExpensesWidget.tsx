import React from 'react';
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { formatCurrencyCompact } from '../utils/formatCurrency';
import { WIDGET_URIS, type WidgetSnapshot } from '../utils/widgetSnapshot';
import {
  buildDotSvg,
  buildPlusSvg,
  getWidgetPalette,
  WIDGET_FONTS,
} from './widgetTheme';

interface RecentExpensesWidgetProps {
  snapshot: WidgetSnapshot;
  isDark: boolean;
  height?: number;
}

export const RecentExpensesWidget: React.FC<RecentExpensesWidgetProps> = ({
  snapshot,
  isDark,
  height = 190,
}) => {
  const p = getWidgetPalette(isDark);
  const plusSvg = buildPlusSvg(p.onPrimary, 11);
  const maxRows = height >= 260 ? 6 : height >= 210 ? 5 : height >= 165 ? 4 : 3;
  const rows = snapshot.recentExpenses.slice(0, maxRows);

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
      clickActionData={{ uri: WIDGET_URIS.expenses }}
      accessibilityLabel="Recent expenses feed"
    >
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 4,
        }}
      >
        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget
            text="Recent Expenses"
            style={{
              fontFamily: WIDGET_FONTS.displaySemiBold,
              fontSize: 13,
              color: p.text,
            }}
            maxLines={1}
          />
          <TextWidget
            text={`Today ${formatCurrencyCompact(snapshot.todaySpent, snapshot.currency)}`}
            style={{
              fontFamily: WIDGET_FONTS.textRegular,
              fontSize: 10,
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
            style={{
              fontFamily: WIDGET_FONTS.textSemiBold,
              fontSize: 11,
              color: p.onPrimary,
            }}
          />
        </FlexWidget>
      </FlexWidget>

      <FlexWidget style={{ width: 'match_parent', flexDirection: 'column', flex: 1 }}>
        {rows.length > 0 ? (
          rows.map((item, idx) => (
            <FlexWidget
              key={item.id}
              style={{
                width: 'match_parent',
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingVertical: 5,
                borderTopWidth: idx > 0 ? 1 : 0,
                borderTopColor: p.border,
              }}
            >
              <FlexWidget style={{ flex: 1, flexDirection: 'row', alignItems: 'center', marginRight: 8 }}>
                <SvgWidget
                  svg={buildDotSvg(item.color, 8)}
                  style={{ width: 8, height: 8, marginRight: 8 }}
                />
                <FlexWidget style={{ flex: 1, flexDirection: 'column' }}>
                  <TextWidget
                    text={item.description}
                    style={{
                      fontFamily: WIDGET_FONTS.textMedium,
                      fontSize: 12,
                      color: p.text,
                    }}
                    maxLines={1}
                    truncate="END"
                  />
                  <TextWidget
                    text={
                      item.isLoan
                        ? `${item.loanDirection === 'lent' ? 'Lent' : 'Borrowed'} · ${item.dateLabel}`
                        : `${item.category} · ${item.dateLabel}`
                    }
                    style={{
                      fontFamily: WIDGET_FONTS.textRegular,
                      fontSize: 10,
                      color: p.textDim,
                    }}
                    maxLines={1}
                  />
                </FlexWidget>
              </FlexWidget>

              <TextWidget
                text={formatCurrencyCompact(item.amount, snapshot.currency)}
                style={{
                  fontFamily: WIDGET_FONTS.textSemiBold,
                  fontSize: 12,
                  color: item.isLoan
                    ? item.loanDirection === 'lent'
                      ? p.successText
                      : p.dangerText
                    : p.text,
                }}
                maxLines={1}
              />
            </FlexWidget>
          ))
        ) : (
          <FlexWidget
            style={{
              width: 'match_parent',
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <TextWidget
              text="No expenses logged yet"
              style={{ fontFamily: WIDGET_FONTS.textRegular, fontSize: 12, color: p.textDim }}
            />
          </FlexWidget>
        )}
      </FlexWidget>
    </FlexWidget>
  );
};
