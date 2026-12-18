import React from 'react';
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { formatCurrencyCompact } from '../utils/formatCurrency';
import { WIDGET_URIS, type WidgetSnapshot } from '../utils/widgetSnapshot';
import { buildPlusSvg, getWidgetPalette, WIDGET_FONTS, widgetTint } from './widgetTheme';

interface LoansBillsWidgetProps {
  snapshot: WidgetSnapshot;
  isDark: boolean;
}

export const LoansBillsWidget: React.FC<LoansBillsWidgetProps> = ({ snapshot, isDark }) => {
  const p = getWidgetPalette(isDark);
  const plusSvg = buildPlusSvg(p.onPrimary, 12);

  const loanAlertColor =
    snapshot.overdueLoansCount > 0
      ? p.dangerText
      : snapshot.dueSoonLoansCount > 0
        ? p.warningText
        : p.textDim;

  const billAlertColor = snapshot.overdueBillsCount > 0 ? p.dangerText : p.textDim;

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
      clickActionData={{ uri: WIDGET_URIS.loans }}
      accessibilityLabel="Loans and upcoming bills overview"
    >
      {/* Header */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <TextWidget
          text="Loans & Bills"
          style={{
            fontFamily: WIDGET_FONTS.displaySemiBold,
            fontSize: 13,
            color: p.text,
          }}
          maxLines={1}
        />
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
          clickActionData={{ uri: WIDGET_URIS.addExpense }}
          accessibilityLabel="Log new expense or loan"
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

      {/* Loans section */}
      <FlexWidget
        style={{
          width: 'match_parent',
          backgroundColor: p.surfaceMuted,
          borderRadius: 12,
          paddingHorizontal: 10,
          paddingVertical: 8,
          flexDirection: 'column',
          marginVertical: 4,
        }}
        clickAction="OPEN_URI"
        clickActionData={{ uri: WIDGET_URIS.loans }}
        accessibilityLabel="Open loans tab"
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
        <TextWidget
          text={snapshot.topLoanSummary ?? 'No open loans tracked'}
          style={{
            fontFamily: WIDGET_FONTS.textRegular,
            fontSize: 11,
            color: loanAlertColor,
            marginTop: 2,
          }}
          maxLines={1}
          truncate="END"
        />
      </FlexWidget>

      {/* Bills section */}
      <FlexWidget
        style={{
          width: 'match_parent',
          backgroundColor:
            snapshot.overdueBillsCount > 0 ? widgetTint(p.danger, '18') : p.surfaceMuted,
          borderRadius: 12,
          paddingHorizontal: 10,
          paddingVertical: 7,
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
        clickAction="OPEN_URI"
        clickActionData={{ uri: WIDGET_URIS.recurring }}
        accessibilityLabel="Open recurring bills tab"
      >
        <TextWidget
          text={snapshot.topBillSummary ?? 'No recurring bills due soon'}
          style={{
            fontFamily: WIDGET_FONTS.textMedium,
            fontSize: 11,
            color: snapshot.overdueBillsCount > 0 ? p.dangerText : p.textMuted,
            marginRight: 8,
          }}
          maxLines={1}
          truncate="END"
        />
        <TextWidget
          text={snapshot.upcomingBillsCount > 0 ? `${snapshot.upcomingBillsCount} due` : 'Clear'}
          style={{
            fontFamily: WIDGET_FONTS.textSemiBold,
            fontSize: 11,
            color: snapshot.upcomingBillsCount > 0 ? billAlertColor : p.textDim,
          }}
          maxLines={1}
        />
      </FlexWidget>
    </FlexWidget>
  );
};
