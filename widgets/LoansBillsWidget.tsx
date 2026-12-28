import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { formatCurrencyCompact } from '../utils/formatCurrency';
import {
  WIDGET_CLICK_ACTIONS,
  WIDGET_URIS,
  type LoansWidgetTab,
  type WidgetSnapshot,
} from '../utils/widgetSnapshot';
import { getWidgetPalette, WIDGET_FONTS } from './widgetTheme';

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
  const isTall = height >= 175;

  const showBills = activeTab === 'all' || activeTab === 'bills';
  const showLoans = activeTab === 'all' || activeTab === 'loans';

  const billRows =
    activeTab === 'bills'
      ? snapshot.upcomingBills.slice(0, isTall ? 4 : 2)
      : snapshot.upcomingBills.slice(0, isTall ? 3 : 1);

  const loanRows =
    activeTab === 'loans'
      ? snapshot.openLoans.slice(0, isTall ? 4 : 2)
      : snapshot.openLoans.slice(0, isTall ? 2 : 1);

  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: p.surface,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: p.border,
        padding: 14,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
      clickAction="OPEN_URI"
      clickActionData={{ uri: activeTab === 'bills' ? WIDGET_URIS.recurring : WIDGET_URIS.loans }}
      accessibilityLabel="Loans and upcoming bills overview"
    >
      {/* Segmented pill tab bar */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: p.surfaceMuted,
          borderRadius: 999,
          padding: 3,
          marginBottom: isTall ? 8 : 4,
        }}
      >
        {TABS.map((tab) => {
          const active = tab.key === activeTab;
          return (
            <FlexWidget
              key={tab.key}
              style={{
                flex: 1,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: active ? p.primary : '#00000000',
                borderRadius: 999,
                paddingVertical: 7,
              }}
              clickAction={WIDGET_CLICK_ACTIONS.switchLoansTab}
              clickActionData={{ tab: tab.key, widgetId: widgetId ?? -1 }}
            >
              <TextWidget
                text={tab.label}
                style={{
                  fontFamily: active ? WIDGET_FONTS.textSemiBold : WIDGET_FONTS.textMedium,
                  fontSize: 12,
                  color: active ? p.onPrimary : p.text,
                }}
              />
            </FlexWidget>
          );
        })}
      </FlexWidget>

      {/* Upcoming bills */}
      {showBills && (
        <FlexWidget
          style={{ width: 'match_parent', flexDirection: 'column' }}
          clickAction="OPEN_URI"
          clickActionData={{ uri: WIDGET_URIS.recurring }}
        >
          {isTall && (
            <TextWidget
              text="Upcoming bills"
              style={{
                fontFamily: WIDGET_FONTS.textRegular,
                fontSize: 11,
                color: p.textDim,
                marginBottom: 4,
              }}
            />
          )}

          {billRows.length > 0 ? (
            billRows.map((bill, idx) => (
              <FlexWidget
                key={bill.id}
                style={{
                  width: 'match_parent',
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingVertical: isTall ? 5 : 4,
                  marginTop: idx > 0 ? 2 : 0,
                }}
              >
                <FlexWidget style={{ flex: 1, flexDirection: 'column', marginRight: 8 }}>
                  <TextWidget
                    text={bill.description}
                    style={{
                      fontFamily: WIDGET_FONTS.textSemiBold,
                      fontSize: 13,
                      color: p.text,
                    }}
                    maxLines={1}
                    truncate="END"
                  />
                  <TextWidget
                    text={bill.dueLabel}
                    style={{
                      fontFamily: WIDGET_FONTS.textRegular,
                      fontSize: 11,
                      color: bill.isOverdue
                        ? p.dangerText
                        : bill.isDueToday || bill.dueLabel.startsWith('Due in')
                          ? p.warningText
                          : p.textDim,
                    }}
                    maxLines={1}
                  />
                </FlexWidget>

                <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <TextWidget
                    text={formatCurrencyCompact(bill.amount, snapshot.currency)}
                    style={{
                      fontFamily: WIDGET_FONTS.textSemiBold,
                      fontSize: 13,
                      color: p.text,
                      marginRight: 10,
                    }}
                    maxLines={1}
                  />
                  <FlexWidget
                    style={{
                      backgroundColor: p.primary,
                      borderRadius: 999,
                      paddingHorizontal: 14,
                      paddingVertical: 8,
                    }}
                    clickAction={WIDGET_CLICK_ACTIONS.markBillPaid}
                    clickActionData={{ billId: bill.id }}
                    accessibilityLabel={`Mark ${bill.description} paid`}
                  >
                    <TextWidget
                      text="Paid"
                      style={{
                        fontFamily: WIDGET_FONTS.textSemiBold,
                        fontSize: 12,
                        color: p.onPrimary,
                      }}
                    />
                  </FlexWidget>
                </FlexWidget>
              </FlexWidget>
            ))
          ) : (
            <FlexWidget style={{ width: 'match_parent', paddingVertical: 8 }}>
              <TextWidget
                text="No recurring bills due soon"
                style={{ fontFamily: WIDGET_FONTS.textRegular, fontSize: 12, color: p.textDim }}
              />
            </FlexWidget>
          )}
        </FlexWidget>
      )}

      {/* Open loans */}
      {showLoans && (
        <FlexWidget
          style={{
            width: 'match_parent',
            flexDirection: 'column',
            marginTop: isTall && showBills ? 8 : 2,
            paddingTop: !isTall && showBills ? 6 : 0,
            borderTopWidth: !isTall && showBills ? 1 : 0,
            borderTopColor: p.border,
          }}
          clickAction="OPEN_URI"
          clickActionData={{ uri: WIDGET_URIS.loans }}
        >
          {isTall && (
            <TextWidget
              text="Open loans"
              style={{
                fontFamily: WIDGET_FONTS.textRegular,
                fontSize: 11,
                color: p.textDim,
                marginBottom: 4,
              }}
            />
          )}

          {loanRows.length > 0 ? (
            loanRows.map((loan, idx) => (
              <FlexWidget
                key={loan.id}
                style={{
                  width: 'match_parent',
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingVertical: isTall ? 4 : 2,
                  marginTop: idx > 0 ? 2 : 0,
                }}
              >
                <TextWidget
                  text={
                    loan.direction === 'lent'
                      ? `${loan.contactName} owes you`
                      : `You owe ${loan.contactName}`
                  }
                  style={{
                    fontFamily: isTall ? WIDGET_FONTS.textSemiBold : WIDGET_FONTS.textRegular,
                    fontSize: isTall ? 13 : 12,
                    color: isTall ? p.text : p.textDim,
                    marginRight: 8,
                  }}
                  maxLines={1}
                  truncate="END"
                />
                <TextWidget
                  text={formatCurrencyCompact(loan.amount, snapshot.currency)}
                  style={{
                    fontFamily: WIDGET_FONTS.textSemiBold,
                    fontSize: isTall ? 13 : 12,
                    color: loan.direction === 'lent' ? p.successText : p.dangerText,
                  }}
                  maxLines={1}
                />
              </FlexWidget>
            ))
          ) : (
            <FlexWidget style={{ width: 'match_parent', paddingVertical: 4 }}>
              <TextWidget
                text="No open loans tracked"
                style={{ fontFamily: WIDGET_FONTS.textRegular, fontSize: 12, color: p.textDim }}
              />
            </FlexWidget>
          )}
        </FlexWidget>
      )}
    </FlexWidget>
  );
};
