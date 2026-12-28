import React from 'react';
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { formatCurrencyCompact } from '../utils/formatCurrency';
import {
  buildWidgetStatusSummary,
  WIDGET_URIS,
  type WidgetSnapshot,
} from '../utils/widgetSnapshot';
import {
  buildDotSvg,
  buildPlusSvg,
  buildProgressBarSvg,
  buildStackedCategoryBarSvg,
  buildWeeklyBarChartSvg,
  getWidgetPalette,
  WIDGET_FONTS,
} from './widgetTheme';

interface MonthlySpendWidgetProps {
  snapshot: WidgetSnapshot;
  isDark: boolean;
  width?: number;
  height?: number;
}

export const MonthlySpendWidget: React.FC<MonthlySpendWidgetProps> = ({
  snapshot,
  isDark,
  width = 300,
  height = 140,
}) => {
  const p = getWidgetPalette(isDark);
  const isTall = height >= 185;
  const isDashboard = height >= 260;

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

  const contentWidth = Math.max(180, Math.round(width - 28));
  const progressSvg = buildProgressBarSvg(snapshot.budgetRatio, barColor, p.surfaceMuted, contentWidth, 8);
  const plusSvg = buildPlusSvg(p.onPrimary, 12);
  const statusText = buildWidgetStatusSummary(snapshot);

  const safeDailyText =
    snapshot.budget > 0 && !snapshot.overBudget && snapshot.dailyAllowance > 0
      ? `${formatCurrencyCompact(snapshot.dailyAllowance, snapshot.currency)}/day left`
      : snapshot.overBudget
        ? `${snapshot.daysRemainingInMonth}d left`
        : '';

  const topLine = snapshot.topCategory
    ? `Top: ${snapshot.topCategory.name} (${formatCurrencyCompact(snapshot.topCategory.amount, snapshot.currency)})`
    : 'No spending yet';

  const stackedSvg = isTall
    ? buildStackedCategoryBarSvg(snapshot.topCategories, p.surfaceMuted, contentWidth, 8)
    : '';
  const weeklySvg = isDashboard
    ? buildWeeklyBarChartSvg(
        snapshot.last7Days,
        p.primary,
        snapshot.todayVsAllowance === 'over' ? p.danger : p.success,
        p.textDim,
        p.surfaceMuted,
        snapshot.weeklyAverage,
        contentWidth,
        44,
      )
    : '';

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
            text={safeDailyText ? `Spent · ${safeDailyText}` : 'Spent this month'}
            style={{
              fontFamily: WIDGET_FONTS.textRegular,
              fontSize: 11,
              color: snapshot.overBudget ? p.dangerText : p.textDim,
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
          clickActionData={{ uri: WIDGET_URIS.quickAdd }}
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
        <FlexWidget
          style={{
            width: 'match_parent',
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <TextWidget
            text={formatCurrencyCompact(snapshot.monthSpent, snapshot.currency)}
            style={{
              fontFamily: WIDGET_FONTS.displayBold,
              fontSize: 24,
              color: p.text,
            }}
            maxLines={1}
          />
          {snapshot.budget > 0 && (
            <TextWidget
              text={`${Math.round(snapshot.budgetRatio * 100)}%`}
              style={{
                fontFamily: WIDGET_FONTS.displaySemiBold,
                fontSize: 13,
                color: statusColor,
              }}
              maxLines={1}
            />
          )}
        </FlexWidget>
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

      {/* Budget progress bar + footer */}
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

      {/* Expanded 4x3 section: Stacked category breakdown */}
      {isTall && (
        <FlexWidget
          style={{
            width: 'match_parent',
            flexDirection: 'column',
            marginTop: 10,
            paddingTop: 8,
            borderTopWidth: 1,
            borderTopColor: p.border,
          }}
          clickAction="OPEN_URI"
          clickActionData={{ uri: WIDGET_URIS.analytics }}
        >
          <FlexWidget
            style={{
              width: 'match_parent',
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 5,
            }}
          >
            <TextWidget
              text="Top categories"
              style={{
                fontFamily: WIDGET_FONTS.textSemiBold,
                fontSize: 11,
                color: p.textMuted,
              }}
            />
            <TextWidget
              text="Analytics →"
              style={{
                fontFamily: WIDGET_FONTS.textMedium,
                fontSize: 10,
                color: p.primary,
              }}
            />
          </FlexWidget>
          <SvgWidget
            svg={stackedSvg}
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
            {snapshot.topCategories.length > 0 ? (
              snapshot.topCategories.slice(0, 3).map((cat) => (
                <FlexWidget
                  key={cat.name}
                  style={{ flexDirection: 'row', alignItems: 'center', marginRight: 6 }}
                >
                  <SvgWidget
                    svg={buildDotSvg(cat.color, 7)}
                    style={{ width: 7, height: 7, marginRight: 4 }}
                  />
                  <TextWidget
                    text={`${cat.name} ${formatCurrencyCompact(cat.amount, snapshot.currency)}`}
                    style={{
                      fontFamily: WIDGET_FONTS.textRegular,
                      fontSize: 10,
                      color: p.textDim,
                    }}
                    maxLines={1}
                    truncate="END"
                  />
                </FlexWidget>
              ))
            ) : (
              <TextWidget
                text="Log expenses to see breakdown"
                style={{ fontFamily: WIDGET_FONTS.textRegular, fontSize: 10, color: p.textDim }}
              />
            )}
          </FlexWidget>
        </FlexWidget>
      )}

      {/* Expanded 4x4 dashboard section: Cashflow + 7-day chart + recent */}
      {isDashboard && (
        <FlexWidget
          style={{
            width: 'match_parent',
            flexDirection: 'column',
            marginTop: 8,
            paddingTop: 8,
            borderTopWidth: 1,
            borderTopColor: p.border,
          }}
        >
          {/* Cashflow summary strip */}
          <FlexWidget
            style={{
              width: 'match_parent',
              flexDirection: 'row',
              justifyContent: 'space-between',
              backgroundColor: p.surfaceMuted,
              borderRadius: 10,
              paddingHorizontal: 10,
              paddingVertical: 6,
              marginBottom: 8,
            }}
          >
            <FlexWidget style={{ flexDirection: 'column' }}>
              <TextWidget
                text="Income"
                style={{ fontFamily: WIDGET_FONTS.textRegular, fontSize: 9, color: p.textDim }}
              />
              <TextWidget
                text={formatCurrencyCompact(snapshot.income, snapshot.currency)}
                style={{ fontFamily: WIDGET_FONTS.textSemiBold, fontSize: 11, color: p.text }}
              />
            </FlexWidget>
            <FlexWidget style={{ flexDirection: 'column', alignItems: 'center' }}>
              <TextWidget
                text="Net saved"
                style={{ fontFamily: WIDGET_FONTS.textRegular, fontSize: 9, color: p.textDim }}
              />
              <TextWidget
                text={formatCurrencyCompact(snapshot.netSaved, snapshot.currency)}
                style={{
                  fontFamily: WIDGET_FONTS.textSemiBold,
                  fontSize: 11,
                  color: snapshot.netSaved >= 0 ? p.successText : p.dangerText,
                }}
              />
            </FlexWidget>
            <FlexWidget style={{ flexDirection: 'column', alignItems: 'flex-end' }}>
              <TextWidget
                text={snapshot.savingsGoal > 0 ? 'Goal' : '7d total'}
                style={{ fontFamily: WIDGET_FONTS.textRegular, fontSize: 9, color: p.textDim }}
              />
              <TextWidget
                text={
                  snapshot.savingsGoal > 0
                    ? `${Math.round(snapshot.savingsProgressRatio * 100)}%`
                    : formatCurrencyCompact(snapshot.weeklyTotal, snapshot.currency)
                }
                style={{ fontFamily: WIDGET_FONTS.textSemiBold, fontSize: 11, color: p.primary }}
              />
            </FlexWidget>
          </FlexWidget>

          {/* 7-day mini spend chart */}
          <FlexWidget
            style={{ width: 'match_parent', flexDirection: 'column', marginBottom: 6 }}
            clickAction="OPEN_URI"
            clickActionData={{ uri: WIDGET_URIS.analytics }}
          >
            <SvgWidget svg={weeklySvg} style={{ width: 'match_parent', height: 44 }} />
            <FlexWidget
              style={{
                width: 'match_parent',
                flexDirection: 'row',
                justifyContent: 'space-between',
                marginTop: 2,
              }}
            >
              {snapshot.last7Days.map((day) => (
                <TextWidget
                  key={day.iso}
                  text={day.label}
                  style={{
                    fontFamily: day.isToday ? WIDGET_FONTS.textSemiBold : WIDGET_FONTS.textRegular,
                    fontSize: 9,
                    color: day.isToday ? p.text : p.textDim,
                  }}
                />
              ))}
            </FlexWidget>
          </FlexWidget>

          {/* Recent 2 expenses */}
          {snapshot.recentExpenses.slice(0, 2).map((item) => (
            <FlexWidget
              key={item.id}
              style={{
                width: 'match_parent',
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingVertical: 3,
              }}
              clickAction="OPEN_URI"
              clickActionData={{ uri: WIDGET_URIS.expenses }}
            >
              <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', marginRight: 8 }}>
                <SvgWidget
                  svg={buildDotSvg(item.color, 7)}
                  style={{ width: 7, height: 7, marginRight: 6 }}
                />
                <TextWidget
                  text={item.description}
                  style={{
                    fontFamily: WIDGET_FONTS.textMedium,
                    fontSize: 11,
                    color: p.text,
                  }}
                  maxLines={1}
                  truncate="END"
                />
              </FlexWidget>
              <TextWidget
                text={formatCurrencyCompact(item.amount, snapshot.currency)}
                style={{
                  fontFamily: WIDGET_FONTS.textSemiBold,
                  fontSize: 11,
                  color: item.isLoan ? p.warningText : p.textMuted,
                }}
                maxLines={1}
              />
            </FlexWidget>
          ))}
        </FlexWidget>
      )}
    </FlexWidget>
  );
};
