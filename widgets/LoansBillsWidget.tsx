import React from 'react';
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { formatCurrencyCompact } from '../utils/formatCurrency';
import {
  WIDGET_CLICK_ACTIONS,
  WIDGET_URIS,
  type LoansWidgetTab,
  type WidgetSnapshot,
} from '../utils/widgetSnapshot';
import {
  buildCheckSvg,
  buildPlusSvg,
  getWidgetPalette,
  WIDGET_FONTS,
  widgetTint,
} from './widgetTheme';

interface LoansBillsWidgetProps {
  snapshot: WidgetSnapshot;
  isDark: boolean;
  height?: number;
  activeTab?: LoansWidgetTab;
  widgetId?: number;
}

const TABS: { key: LoansWidgetTab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'bills', label: 'Bills' },
  { key: 'loans', label: 'Loans' },
];

export const LoansBillsWidget: React.FC<LoansBillsWidgetProps> = ({
  snapshot,
  isDark,
  height = 140,
  activeTab = 'all',
  widgetId,
}) => {
  const p = getWidgetPalette(isDark);
  const plusSvg = buildPlusSvg(p.onPrimary, 11);
  const checkSvg = buildCheckSvg(p.successText, 12);
  const isTall = height >= 180;

  const loanAlertColor =
    snapshot.overdueLoansCount > 0
      ? p.dangerText
      : snapshot.dueSoonLoansCount > 0
        ? p.warningText
        : p.textDim;

  const showBills = activeTab === 'all' || activeTab === 'bills';
  const showLoans = activeTab === 'all' || activeTab === 'loans';

  const billRows =
    activeTab === 'bills'
      ? snapshot.upcomingBills.slice(0, isTall ? 4 : 2)
      : snapshot.upcomingBills.slice(0, isTall ? 2 : 1);

  const loanRows =
    activeTab === 'loans'
      ? snapshot.openLoans.slice(0, isTall ? 4 : 2)
      : snapshot.openLoans.slice(0, isTall ? 2 : 0);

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
      clickActionData={{ uri: activeTab === 'bills' ? WIDGET_URIS.recurring : WIDGET_URIS.loans }}
      accessibilityLabel="Loans and upcoming bills overview"
    >
      {/* Header with tab switcher + Log button */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 4,
        }}
      >
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
          {TABS.map((tab) => {
            const active = tab.key === activeTab;
            return (
              <FlexWidget
                key={tab.key}
                style={{
                  backgroundColor: active ? widgetTint(p.primary, '22') : p.surfaceMuted,
                  borderRadius: 999,
                  paddingHorizontal: 9,
                  paddingVertical: 4,
                  marginRight: 4,
                }}
                clickAction={WIDGET_CLICK_ACTIONS.switchLoansTab}
                clickActionData={{ tab: tab.key, widgetId: widgetId ?? -1 }}
              >
                <TextWidget
                  text={tab.label}
                  style={{
                    fontFamily: active ? WIDGET_FONTS.textSemiBold : WIDGET_FONTS.textRegular,
                    fontSize: 10,
                    color: active ? p.primary : p.textDim,
                  }}
                />
              </FlexWidget>
            );
          })}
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
          accessibilityLabel="Log new expense or loan"
        >
          <SvgWidget svg={plusSvg} style={{ width: 11, height: 11, marginRight: 4 }} />
          <TextWidget
            text="Log"
            style={{
              fontFamily: WIDGET_FONTS.textSemiBold,
              fontSize: 11,
              color: p.onPrimary,
            }}
          />
        </FlexWidget>
      </FlexWidget>

      {/* Loans section */}
      {showLoans && (
        <FlexWidget
          style={{
            width: 'match_parent',
            backgroundColor: p.surfaceMuted,
            borderRadius: 12,
            paddingHorizontal: 10,
            paddingVertical: 7,
            flexDirection: 'column',
            marginVertical: 3,
          }}
          clickAction="OPEN_URI"
          clickActionData={{ uri: WIDGET_URIS.loans }}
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
              text={`Owed ${formatCurrencyCompact(snapshot.totalLent, snapshot.currency)}`}
              style={{
                fontFamily: WIDGET_FONTS.textSemiBold,
                fontSize: 12,
                color: snapshot.totalLent > 0 ? p.successText : p.textMuted,
              }}
              maxLines={1}
            />
            <TextWidget
              text={`You owe ${formatCurrencyCompact(snapshot.totalBorrowed, snapshot.currency)}`}
              style={{
                fontFamily: WIDGET_FONTS.textSemiBold,
                fontSize: 12,
                color: snapshot.totalBorrowed > 0 ? p.dangerText : p.textMuted,
              }}
              maxLines={1}
            />
          </FlexWidget>

          {loanRows.length > 0 ? (
            loanRows.map((loan) => (
              <FlexWidget
                key={loan.id}
                style={{
                  width: 'match_parent',
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: 4,
                }}
              >
                <TextWidget
                  text={`${loan.contactName} · ${loan.dueLabel}`}
                  style={{
                    fontFamily: WIDGET_FONTS.textRegular,
                    fontSize: 10,
                    color:
                      loan.state === 'overdue'
                        ? p.dangerText
                        : loan.state === 'due-soon'
                          ? p.warningText
                          : p.textDim,
                    marginRight: 6,
                  }}
                  maxLines={1}
                  truncate="END"
                />
                <TextWidget
                  text={`${loan.direction === 'lent' ? '+' : '-'}${formatCurrencyCompact(loan.amount, snapshot.currency)}`}
                  style={{
                    fontFamily: WIDGET_FONTS.textSemiBold,
                    fontSize: 10,
                    color: loan.direction === 'lent' ? p.successText : p.dangerText,
                  }}
                  maxLines={1}
                />
              </FlexWidget>
            ))
          ) : (
            <TextWidget
              text={snapshot.topLoanSummary ?? 'No open loans tracked'}
              style={{
                fontFamily: WIDGET_FONTS.textRegular,
                fontSize: 10,
                color: loanAlertColor,
                marginTop: 2,
              }}
              maxLines={1}
              truncate="END"
            />
          )}
        </FlexWidget>
      )}

      {/* Bills section with 1-tap Mark Paid */}
      {showBills && (
        <FlexWidget
          style={{
            width: 'match_parent',
            flexDirection: 'column',
            marginTop: 2,
          }}
          clickAction="OPEN_URI"
          clickActionData={{ uri: WIDGET_URIS.recurring }}
        >
          {billRows.length > 0 ? (
            billRows.map((bill, idx) => (
              <FlexWidget
                key={bill.id}
                style={{
                  width: 'match_parent',
                  backgroundColor: bill.isOverdue ? widgetTint(p.danger, '1A') : p.surfaceMuted,
                  borderRadius: 11,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: idx > 0 ? 4 : 0,
                }}
              >
                <FlexWidget style={{ flex: 1, flexDirection: 'column', marginRight: 6 }}>
                  <TextWidget
                    text={bill.description}
                    style={{
                      fontFamily: WIDGET_FONTS.textSemiBold,
                      fontSize: 11,
                      color: p.text,
                    }}
                    maxLines={1}
                    truncate="END"
                  />
                  <TextWidget
                    text={`${formatCurrencyCompact(bill.amount, snapshot.currency)} · ${bill.dueLabel}`}
                    style={{
                      fontFamily: WIDGET_FONTS.textRegular,
                      fontSize: 10,
                      color: bill.isOverdue
                        ? p.dangerText
                        : bill.isDueToday
                          ? p.warningText
                          : p.textDim,
                    }}
                    maxLines={1}
                  />
                </FlexWidget>

                <FlexWidget
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: widgetTint(p.success, '20'),
                    borderRadius: 999,
                    paddingHorizontal: 8,
                    paddingVertical: 5,
                  }}
                  clickAction={WIDGET_CLICK_ACTIONS.markBillPaid}
                  clickActionData={{ billId: bill.id }}
                  accessibilityLabel={`Mark ${bill.description} paid`}
                >
                  <SvgWidget svg={checkSvg} style={{ width: 11, height: 11, marginRight: 3 }} />
                  <TextWidget
                    text="Paid"
                    style={{
                      fontFamily: WIDGET_FONTS.textSemiBold,
                      fontSize: 10,
                      color: p.successText,
                    }}
                  />
                </FlexWidget>
              </FlexWidget>
            ))
          ) : (
            <FlexWidget
              style={{
                width: 'match_parent',
                backgroundColor: p.surfaceMuted,
                borderRadius: 11,
                paddingHorizontal: 10,
                paddingVertical: 8,
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <TextWidget
                text="No recurring bills due soon"
                style={{ fontFamily: WIDGET_FONTS.textMedium, fontSize: 11, color: p.textDim }}
                maxLines={1}
              />
              <TextWidget
                text="Clear"
                style={{ fontFamily: WIDGET_FONTS.textSemiBold, fontSize: 11, color: p.successText }}
              />
            </FlexWidget>
          )}
        </FlexWidget>
      )}
    </FlexWidget>
  );
};
