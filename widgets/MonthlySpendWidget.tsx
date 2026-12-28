import React from 'react';
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { formatCurrencyCompact } from '../utils/formatCurrency';
import { WIDGET_URIS, type WidgetSnapshot } from '../utils/widgetSnapshot';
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
  const isCategoriesMode = height >= 175 && height < 255;
  const isDashboardMode = height >= 255;

  const barColor = snapshot.overBudget
    ? p.danger
    : snapshot.budgetRatio >= 0.9
      ? p.warning
      : p.primary;
  const paceColor = snapshot.overBudget
    ? p.dangerText
    : snapshot.budgetRatio >= 0.9
      ? p.warningText
      : p.successText;

  const contentWidth = Math.max(180, Math.round(width - 32));
  const plusSvg = buildPlusSvg(p.onPrimary, 16);
  const pctUsed = snapshot.budget > 0 ? Math.round(snapshot.budgetRatio * 100) : 0;
  const usedLabel = snapshot.budget > 0 ? `${pctUsed}% used` : `${snapshot.monthCount} logged`;
  const paceLabel =
    snapshot.budget > 0
      ? snapshot.overBudget
        ? `${formatCurrencyCompact(Math.abs(snapshot.remaining), snapshot.currency)} over`
        : `${formatCurrencyCompact(snapshot.dailyAllowance, snapshot.currency)}/day left`
      : `Today ${formatCurrencyCompact(snapshot.todaySpent, snapshot.currency)}`;

  const progressSvg = buildProgressBarSvg(
    snapshot.budgetRatio,
    barColor,
    p.surfaceMuted,
    contentWidth,
    8,
  );
  const stackedSvg =
    isCategoriesMode || isDashboardMode
      ? buildStackedCategoryBarSvg(snapshot.topCategories, p.surfaceMuted, contentWidth, 9)
      : '';
  const weeklySvg = isDashboardMode
    ? buildWeeklyBarChartSvg(
        snapshot.last7Days,
        p.textDim,
        snapshot.todayVsAllowance === 'over' ? p.danger : p.success,
        'transparent',
        p.surfaceMuted,
        0,
        contentWidth,
        52,
      )
    : '';

  const squareAddButton = (
    <FlexWidget
      style={{
        width: 36,
        height: 36,
        borderRadius: 11,
        backgroundColor: p.primary,
        alignItems: 'center',
        justifyContent: 'center',
      }}
      clickAction="OPEN_URI"
      clickActionData={{ uri: WIDGET_URIS.quickAdd }}
      accessibilityLabel="Quick add expense"
    >
      <SvgWidget svg={plusSvg} style={{ width: 15, height: 15 }} />
    </FlexWidget>
  );

  // 4×2 · budget and daily pace
  if (!isCategoriesMode && !isDashboardMode) {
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
        clickActionData={{ uri: WIDGET_URIS.home }}
        accessibilityLabel={`${snapshot.monthName} spend ${formatCurrencyCompact(snapshot.monthSpent, snapshot.currency)}`}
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
              text={`${snapshot.monthName} spend`}
              style={{
                fontFamily: WIDGET_FONTS.textMedium,
                fontSize: 12,
                color: p.textDim,
              }}
              maxLines={1}
            />
            <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
              <TextWidget
                text={formatCurrencyCompact(snapshot.monthSpent, snapshot.currency)}
                style={{
                  fontFamily: WIDGET_FONTS.displayBold,
                  fontSize: 24,
                  color: p.text,
                  marginRight: 7,
                }}
                maxLines={1}
              />
              {snapshot.budget > 0 && (
                <TextWidget
                  text={`of ${formatCurrencyCompact(snapshot.budget, snapshot.currency)}`}
                  style={{
                    fontFamily: WIDGET_FONTS.textRegular,
                    fontSize: 12,
                    color: p.textDim,
                  }}
                  maxLines={1}
                />
              )}
            </FlexWidget>
          </FlexWidget>
          {squareAddButton}
        </FlexWidget>

        <FlexWidget style={{ width: 'match_parent', flexDirection: 'column', marginTop: 6 }}>
          <SvgWidget
            svg={progressSvg}
            style={{ width: 'match_parent', height: 7, marginBottom: 6 }}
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
              text={usedLabel}
              style={{ fontFamily: WIDGET_FONTS.textMedium, fontSize: 11, color: p.textDim }}
              maxLines={1}
            />
            <TextWidget
              text={paceLabel}
              style={{ fontFamily: WIDGET_FONTS.textSemiBold, fontSize: 11, color: paceColor }}
              maxLines={1}
            />
          </FlexWidget>
        </FlexWidget>
      </FlexWidget>
    );
  }

  // 4×3 · adds top categories (2×2 grid + Analytics →)
  if (isCategoriesMode) {
    const top4 = snapshot.topCategories.slice(0, 4);
    const row1 = top4.slice(0, 2);
    const row2 = top4.slice(2, 4);

    return (
      <FlexWidget
        style={{
          height: 'match_parent',
          width: 'match_parent',
          backgroundColor: p.surface,
          borderRadius: 22,
          borderWidth: 1,
          borderColor: p.border,
          padding: 16,
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
        clickAction="OPEN_URI"
        clickActionData={{ uri: WIDGET_URIS.home }}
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
            text={`${snapshot.monthName} spend`}
            style={{ fontFamily: WIDGET_FONTS.textMedium, fontSize: 13, color: p.textDim }}
            maxLines={1}
          />
          {squareAddButton}
        </FlexWidget>

        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
          <TextWidget
            text={formatCurrencyCompact(snapshot.monthSpent, snapshot.currency)}
            style={{
              fontFamily: WIDGET_FONTS.displayBold,
              fontSize: 28,
              color: p.text,
              marginRight: 8,
            }}
            maxLines={1}
          />
          {snapshot.budget > 0 && (
            <TextWidget
              text={`of ${formatCurrencyCompact(snapshot.budget, snapshot.currency)}`}
              style={{ fontFamily: WIDGET_FONTS.textRegular, fontSize: 13, color: p.textDim }}
              maxLines={1}
            />
          )}
        </FlexWidget>

        <FlexWidget
          style={{ width: 'match_parent', flexDirection: 'column', marginVertical: 4 }}
          clickAction="OPEN_URI"
          clickActionData={{ uri: WIDGET_URIS.analytics }}
        >
          <FlexWidget
            style={{
              width: 'match_parent',
              flexDirection: 'row',
              justifyContent: 'space-between',
              marginBottom: 6,
            }}
          >
            <TextWidget
              text={usedLabel}
              style={{ fontFamily: WIDGET_FONTS.textMedium, fontSize: 12, color: p.textDim }}
            />
            <TextWidget
              text={paceLabel}
              style={{ fontFamily: WIDGET_FONTS.textSemiBold, fontSize: 12, color: paceColor }}
            />
          </FlexWidget>
          <SvgWidget svg={stackedSvg} style={{ width: 'match_parent', height: 9 }} />
        </FlexWidget>

        {/* 2×2 top categories grid */}
        <FlexWidget
          style={{ width: 'match_parent', flexDirection: 'column' }}
          clickAction="OPEN_URI"
          clickActionData={{ uri: WIDGET_URIS.analytics }}
        >
          {[row1, row2].map((pair, rIdx) =>
            pair.length > 0 ? (
              <FlexWidget
                key={`cat-row-${rIdx}`}
                style={{
                  width: 'match_parent',
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  marginTop: rIdx > 0 ? 5 : 0,
                }}
              >
                {pair.map((cat) => (
                  <FlexWidget
                    key={cat.name}
                    style={{ flex: 1, flexDirection: 'row', alignItems: 'center', marginRight: 6 }}
                  >
                    <SvgWidget
                      svg={buildDotSvg(cat.color, 7)}
                      style={{ width: 7, height: 7, marginRight: 5 }}
                    />
                    <TextWidget
                      text={`${cat.name} ${formatCurrencyCompact(cat.amount, snapshot.currency)}`}
                      style={{
                        fontFamily: WIDGET_FONTS.textRegular,
                        fontSize: 11,
                        color: p.textMuted,
                      }}
                      maxLines={1}
                      truncate="END"
                    />
                  </FlexWidget>
                ))}
                {pair.length === 1 && <FlexWidget style={{ flex: 1 }} />}
              </FlexWidget>
            ) : null,
          )}
          {top4.length === 0 && (
            <TextWidget
              text="No expenses logged this month"
              style={{ fontFamily: WIDGET_FONTS.textRegular, fontSize: 11, color: p.textDim }}
            />
          )}
        </FlexWidget>

        <FlexWidget
          style={{
            width: 'match_parent',
            flexDirection: 'row',
            justifyContent: 'flex-end',
            marginTop: 4,
          }}
          clickAction="OPEN_URI"
          clickActionData={{ uri: WIDGET_URIS.analytics }}
        >
          <TextWidget
            text="Analytics →"
            style={{ fontFamily: WIDGET_FONTS.textSemiBold, fontSize: 12, color: p.primary }}
          />
        </FlexWidget>
      </FlexWidget>
    );
  }

  // 4×4 · adds cashflow tiles, 7-day bars, latest 2 expenses
  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: p.surface,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: p.border,
        padding: 16,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
      clickAction="OPEN_URI"
      clickActionData={{ uri: WIDGET_URIS.home }}
    >
      {/* Header with title + spend on left, + button on right */}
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
            text={`${snapshot.monthName} spend`}
            style={{ fontFamily: WIDGET_FONTS.textMedium, fontSize: 12, color: p.textDim }}
            maxLines={1}
          />
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
            <TextWidget
              text={formatCurrencyCompact(snapshot.monthSpent, snapshot.currency)}
              style={{
                fontFamily: WIDGET_FONTS.displayBold,
                fontSize: 25,
                color: p.text,
                marginRight: 6,
              }}
              maxLines={1}
            />
            {snapshot.budget > 0 && (
              <TextWidget
                text={`of ${formatCurrencyCompact(snapshot.budget, snapshot.currency)}`}
                style={{ fontFamily: WIDGET_FONTS.textRegular, fontSize: 12, color: p.textDim }}
                maxLines={1}
              />
            )}
          </FlexWidget>
        </FlexWidget>
        {squareAddButton}
      </FlexWidget>

      {/* Pace + stacked bar */}
      <FlexWidget
        style={{ width: 'match_parent', flexDirection: 'column', marginTop: 6 }}
        clickAction="OPEN_URI"
        clickActionData={{ uri: WIDGET_URIS.analytics }}
      >
        <FlexWidget
          style={{
            width: 'match_parent',
            flexDirection: 'row',
            justifyContent: 'space-between',
            marginBottom: 5,
          }}
        >
          <TextWidget
            text={usedLabel}
            style={{ fontFamily: WIDGET_FONTS.textMedium, fontSize: 11, color: p.textDim }}
          />
          <TextWidget
            text={paceLabel}
            style={{ fontFamily: WIDGET_FONTS.textSemiBold, fontSize: 11, color: paceColor }}
          />
        </FlexWidget>
        <SvgWidget svg={stackedSvg} style={{ width: 'match_parent', height: 8 }} />
      </FlexWidget>

      {/* 3 rounded cashflow tiles */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          justifyContent: 'space-between',
          marginVertical: 8,
        }}
      >
        <FlexWidget
          style={{
            flex: 1,
            backgroundColor: p.surfaceMuted,
            borderRadius: 12,
            paddingHorizontal: 10,
            paddingVertical: 8,
            flexDirection: 'column',
            marginRight: 6,
          }}
        >
          <TextWidget
            text="Income"
            style={{ fontFamily: WIDGET_FONTS.textRegular, fontSize: 10, color: p.textDim }}
          />
          <TextWidget
            text={formatCurrencyCompact(snapshot.income, snapshot.currency)}
            style={{ fontFamily: WIDGET_FONTS.textSemiBold, fontSize: 13, color: p.text, marginTop: 2 }}
            maxLines={1}
          />
        </FlexWidget>

        <FlexWidget
          style={{
            flex: 1,
            backgroundColor: p.surfaceMuted,
            borderRadius: 12,
            paddingHorizontal: 10,
            paddingVertical: 8,
            flexDirection: 'column',
            marginRight: 6,
          }}
        >
          <TextWidget
            text="Net saved"
            style={{ fontFamily: WIDGET_FONTS.textRegular, fontSize: 10, color: p.textDim }}
          />
          <TextWidget
            text={formatCurrencyCompact(snapshot.netSaved, snapshot.currency)}
            style={{
              fontFamily: WIDGET_FONTS.textSemiBold,
              fontSize: 13,
              color: snapshot.netSaved >= 0 ? p.successText : p.dangerText,
              marginTop: 2,
            }}
            maxLines={1}
          />
        </FlexWidget>

        <FlexWidget
          style={{
            flex: 1,
            backgroundColor: p.surfaceMuted,
            borderRadius: 12,
            paddingHorizontal: 10,
            paddingVertical: 8,
            flexDirection: 'column',
          }}
        >
          <TextWidget
            text={
              snapshot.savingsGoal > 0
                ? `Goal ${formatCurrencyCompact(snapshot.savingsGoal, snapshot.currency)}`
                : '7d total'
            }
            style={{ fontFamily: WIDGET_FONTS.textRegular, fontSize: 10, color: p.textDim }}
            maxLines={1}
          />
          <TextWidget
            text={
              snapshot.savingsGoal > 0
                ? `${Math.round(snapshot.savingsProgressRatio * 100)}%`
                : formatCurrencyCompact(snapshot.weeklyTotal, snapshot.currency)
            }
            style={{ fontFamily: WIDGET_FONTS.textSemiBold, fontSize: 13, color: p.text, marginTop: 2 }}
            maxLines={1}
          />
        </FlexWidget>
      </FlexWidget>

      {/* 7-day bar chart */}
      <FlexWidget
        style={{ width: 'match_parent', flexDirection: 'column', marginBottom: 6 }}
        clickAction="OPEN_URI"
        clickActionData={{ uri: WIDGET_URIS.analytics }}
      >
        <SvgWidget svg={weeklySvg} style={{ width: 'match_parent', height: 52 }} />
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

      {/* Latest 2 expenses */}
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'column' }}>
        {snapshot.recentExpenses.slice(0, 2).map((item, idx) => (
          <FlexWidget
            key={item.id}
            style={{
              width: 'match_parent',
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginTop: idx > 0 ? 5 : 2,
            }}
            clickAction="OPEN_URI"
            clickActionData={{ uri: WIDGET_URIS.expenses }}
          >
            <FlexWidget style={{ flex: 1, flexDirection: 'row', alignItems: 'center', marginRight: 8 }}>
              <SvgWidget
                svg={buildDotSvg(item.color, 6)}
                style={{ width: 6, height: 6, marginRight: 6 }}
              />
              <TextWidget
                text={`${item.description} · ${item.dateLabel}`}
                style={{ fontFamily: WIDGET_FONTS.textRegular, fontSize: 12, color: p.textMuted }}
                maxLines={1}
                truncate="END"
              />
            </FlexWidget>
            <TextWidget
              text={formatCurrencyCompact(item.amount, snapshot.currency)}
              style={{ fontFamily: WIDGET_FONTS.textSemiBold, fontSize: 12, color: p.text }}
              maxLines={1}
            />
          </FlexWidget>
        ))}
      </FlexWidget>
    </FlexWidget>
  );
};
