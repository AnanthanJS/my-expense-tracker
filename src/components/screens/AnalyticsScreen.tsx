import React, { useCallback, useMemo, useState } from 'react';
import { IconChevronDown, IconChevronUp, IconArrowUpRight, IconArrowDownRight } from '@tabler/icons-react';
import { useApp } from '../../context/AppContext';
import { useAppTheme } from '../../hooks/useAppTheme';
import { getCategoryColor } from '../../constants/theme';
import { useMonthlyStats } from '../../hooks/useMonthlyStats';
import { getWeeklyPace, getSixMonthSeries, getSixMonthCashflow } from '../../utils/insights';
import { formatCurrency, formatCurrencyCompact } from '../../utils/formatCurrency';
import { formatDate } from '../../utils/formatDate';
import { getMonthName } from '../../utils/storage';
import MonthPill from '../MonthPill';
import DonutChart from '../charts/DonutChart';
import WeeklyChart from '../charts/WeeklyChart';
import MonthlyTrendChart from '../charts/MonthlyTrendChart';
import CashflowChart from '../charts/CashflowChart';

const LEGEND_LIMIT = 4;
const DRILLDOWN_LIMIT = 8;

export default function AnalyticsScreen() {
  const { expenses, settings, selectedDate, setSelectedDate } = useApp();
  const currency = settings.currency;
  const { colors, glass } = useAppTheme();

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const stats = useMonthlyStats(expenses, selectedDate);
  const budget = useMemo(() => parseFloat(settings.budget) || 0, [settings.budget]);
  const income = useMemo(() => parseFloat(settings.income) || 0, [settings.income]);

  const cashflowSeries = useMemo(
    () => (income > 0 ? getSixMonthCashflow(expenses, selectedDate, income) : []),
    [expenses, selectedDate, income],
  );

  const pieData = useMemo(
    () =>
      stats.byCategory.map((slice) => ({
        value: slice.amount,
        color: getCategoryColor(slice.category),
        text: slice.category,
        focused: slice.category === selectedCategory,
      })),
    [stats.byCategory, selectedCategory],
  );

  const { visible, rolled } = useMemo(() => {
    if (showAll || stats.byCategory.length <= LEGEND_LIMIT + 1) {
      return { visible: stats.byCategory, rolled: null };
    }
    const head = stats.byCategory.slice(0, LEGEND_LIMIT);
    const tail = stats.byCategory.slice(LEGEND_LIMIT);
    return {
      visible: head,
      rolled: {
        count: tail.length,
        amount: tail.reduce((sum, s) => sum + s.amount, 0),
        share: tail.reduce((sum, s) => sum + s.share, 0),
        colors: tail.slice(0, 3).map((s) => getCategoryColor(s.category)),
      },
    };
  }, [stats.byCategory, showAll]);

  const weekly = useMemo(
    () => getWeeklyPace(stats.expenses, selectedDate, budget),
    [stats.expenses, selectedDate, budget],
  );

  const series = useMemo(
    () => getSixMonthSeries(expenses, selectedDate),
    [expenses, selectedDate],
  );

  const monthExpenses = stats.expenses;
  const expensesByCategory = useMemo(() => {
    const grouped = new Map<string, typeof monthExpenses>();
    monthExpenses.forEach((expense) => {
      const list = grouped.get(expense.category);
      if (list) list.push(expense);
      else grouped.set(expense.category, [expense]);
    });
    grouped.forEach((list) => list.sort((a, b) => b.amount - a.amount));
    return grouped;
  }, [monthExpenses]);

  const toggleCategory = useCallback((category: string) => {
    setSelectedCategory((prev) => (prev === category ? null : category));
  }, []);

  const previousLabel = series.length > 1 ? series[series.length - 2].label : null;
  const trend = stats.trendPct;
  const trendUp = trend !== null && trend > 0;
  const trendTextTone = trendUp ? colors.dangerText : colors.successText;
  const TrendIcon = trendUp ? IconArrowUpRight : IconArrowDownRight;

  return (
    <div className="w-full max-w-[640px] mx-auto px-5 pt-2 pb-32">
      <MonthPill selectedDate={selectedDate} onDateChange={setSelectedDate} />

      <div key={selectedDate.getFullYear() * 12 + selectedDate.getMonth()} className="flex flex-col gap-4 animate-fade-up">
        {stats.count === 0 ? (
          <div className="py-16 text-center">
            <h2 className="font-display text-[17px] font-semibold m-0 mb-2" style={{ color: colors.textMuted }}>
              Nothing to chart for {getMonthName(selectedDate)}
            </h2>
            <p className="text-[15px] m-0" style={{ color: colors.textDim }}>
              Add an expense, or use the month picker above to look at another month.
            </p>
          </div>
        ) : (
          <>
            {/* Where it went */}
            <section
              className="rounded-[20px] border p-4"
              style={{
                backgroundColor: glass.card,
                borderColor: glass.border,
                boxShadow: glass.shadow,
              }}
            >
              <h2 className="font-display text-[17px] leading-[22px] font-semibold m-0" style={{ color: colors.text }}>
                Where it went
              </h2>

              <DonutChart
                data={pieData}
                total={stats.total}
                currency={currency}
                categoryCount={stats.byCategory.length}
                onSelect={toggleCategory}
              />

              <div className="mt-2">
                {visible.map((slice, index) => {
                  const isActive = slice.category === selectedCategory;
                  const rows = expensesByCategory.get(slice.category) ?? [];
                  const shown = rows.slice(0, DRILLDOWN_LIMIT);
                  const hidden = rows.length - shown.length;

                  return (
                    <div key={slice.category}>
                      <button
                        type="button"
                        onClick={() => toggleCategory(slice.category)}
                        aria-expanded={isActive}
                        className="w-full flex items-center gap-2.5 min-h-[52px] text-left cursor-pointer"
                        style={
                          index > 0
                            ? { borderTop: `1px solid ${colors.surfaceLight}` }
                            : undefined
                        }
                      >
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: getCategoryColor(slice.category) }}
                        />
                        <span
                          className="flex-1 text-[15px] font-medium truncate"
                          style={{ color: isActive ? colors.primary : colors.text }}
                        >
                          {slice.category}
                        </span>
                        <span className="text-[15px] font-semibold tabular-nums" style={{ color: colors.text }}>
                          {formatCurrencyCompact(slice.amount, currency)}
                        </span>
                        <span
                          className="text-[12px] min-w-[32px] text-right tabular-nums"
                          style={{ color: colors.textDim }}
                        >
                          {Math.round(slice.share * 100)}%
                        </span>
                        {isActive ? (
                          <IconChevronUp size={16} color={colors.primary} stroke={2.4} />
                        ) : (
                          <IconChevronDown size={16} color={colors.textDim} stroke={2.4} />
                        )}
                      </button>

                      {isActive && rows.length > 0 && (
                        <div
                          className="border-l-2 pl-3 ml-[5px] mb-2 flex flex-col gap-2 animate-fade-up"
                          style={{ borderColor: getCategoryColor(slice.category) }}
                        >
                          {shown.map((expense) => (
                            <div key={expense.id} className="flex items-center gap-2">
                              <div className="flex-1 min-w-0">
                                <p className="text-[15px] truncate m-0" style={{ color: colors.text }}>
                                  {expense.description}
                                </p>
                                <p className="text-[12px] truncate m-0" style={{ color: colors.textDim }}>
                                  {formatDate(expense.date)}
                                </p>
                              </div>
                              <span
                                className="text-[13px] font-medium tabular-nums shrink-0"
                                style={{ color: colors.text }}
                              >
                                {formatCurrency(expense.amount, currency)}
                              </span>
                            </div>
                          ))}

                          {hidden > 0 && (
                            <p className="text-[12px] italic m-0" style={{ color: colors.textDim }}>
                              +{hidden} smaller {hidden === 1 ? 'expense' : 'expenses'} in this category
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

                {rolled && (
                  <div
                    className="flex items-center gap-2.5 min-h-[52px]"
                    style={{ borderTop: `1px solid ${colors.surfaceLight}` }}
                  >
                    <div className="flex gap-[1.5px] w-3 shrink-0">
                      {rolled.colors.map((c, i) => (
                        <span key={i} className="w-[3px] h-3 rounded-[1.5px]" style={{ backgroundColor: c }} />
                      ))}
                    </div>
                    <span className="flex-1 text-[15px] font-medium truncate" style={{ color: colors.textMuted }}>
                      {rolled.count} smaller categor{rolled.count === 1 ? 'y' : 'ies'}
                    </span>
                    <span className="text-[15px] font-semibold tabular-nums" style={{ color: colors.textMuted }}>
                      {formatCurrencyCompact(rolled.amount, currency)}
                    </span>
                    <span className="text-[12px] min-w-[32px] text-right tabular-nums" style={{ color: colors.textDim }}>
                      {Math.round(rolled.share * 100)}%
                    </span>
                  </div>
                )}
              </div>

              {stats.byCategory.length > LEGEND_LIMIT + 1 && (
                <button
                  type="button"
                  onClick={() => setShowAll((v) => !v)}
                  className="w-full flex items-center justify-center gap-1 min-h-[52px] rounded-[16px] mt-3 text-[15px] font-semibold cursor-pointer"
                  style={{ backgroundColor: colors.surfaceLight, color: colors.primary }}
                >
                  <span>{showAll ? 'Show fewer' : 'Show every category'}</span>
                  {showAll ? (
                    <IconChevronUp size={18} color={colors.primary} stroke={2.4} />
                  ) : (
                    <IconChevronDown size={18} color={colors.primary} stroke={2.4} />
                  )}
                </button>
              )}
            </section>

            {/* Week by week */}
            <section
              className="rounded-[20px] border p-4"
              style={{
                backgroundColor: glass.card,
                borderColor: glass.border,
                boxShadow: glass.shadow,
              }}
            >
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-[17px] leading-[22px] font-semibold m-0" style={{ color: colors.text }}>
                  Week by week
                </h2>
                <span className="text-[12px]" style={{ color: colors.textDim }}>
                  {weekly.daysIn} days in
                </span>
              </div>
              {weekly.headline && (
                <p className="text-[15px] leading-[22px] mt-1 m-0" style={{ color: colors.textMuted }}>
                  {weekly.headline}
                </p>
              )}
              <WeeklyChart pace={weekly} currency={currency} />
            </section>

            {/* Last six months */}
            <section
              className="rounded-[20px] border p-4"
              style={{
                backgroundColor: glass.card,
                borderColor: glass.border,
                boxShadow: glass.shadow,
              }}
            >
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-[17px] leading-[22px] font-semibold m-0" style={{ color: colors.text }}>
                  Last six months
                </h2>
                {trend !== null && Math.abs(trend) >= 1 && previousLabel && (
                  <div className="flex items-center gap-0.5 shrink-0">
                    <TrendIcon size={15} color={trendTextTone} stroke={2.6} />
                    <span className="text-[13px] font-semibold tabular-nums" style={{ color: trendTextTone }}>
                      {Math.abs(Math.round(trend))}% vs {previousLabel}
                    </span>
                  </div>
                )}
              </div>
              <MonthlyTrendChart points={series} budget={budget} currency={currency} />
            </section>
          </>
        )}

        {income > 0 && cashflowSeries.length > 0 && (
          <section
            className="rounded-[20px] border p-4"
            style={{
              backgroundColor: glass.card,
              borderColor: glass.border,
              boxShadow: glass.shadow,
            }}
          >
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-[17px] leading-[22px] font-semibold m-0" style={{ color: colors.text }}>
                Income vs spend
              </h2>
              <span className="text-[12px] tabular-nums" style={{ color: colors.textDim }}>
                {formatCurrencyCompact(income, currency)} / mo
              </span>
            </div>
            <CashflowChart points={cashflowSeries} currency={currency} />
          </section>
        )}
      </div>
    </div>
  );
}
