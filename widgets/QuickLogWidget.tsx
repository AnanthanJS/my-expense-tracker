import React from 'react';
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { formatCurrencyCompact } from '../utils/formatCurrency';
import {
  WIDGET_CLICK_ACTIONS,
  WIDGET_URIS,
  type WidgetSnapshot,
} from '../utils/widgetSnapshot';
import {
  buildDotSvg,
  buildPlusSvg,
  getWidgetPalette,
  WIDGET_FONTS,
  widgetTint,
} from './widgetTheme';

interface QuickLogWidgetProps {
  snapshot: WidgetSnapshot;
  isDark: boolean;
  width?: number;
  height?: number;
}

export const QuickLogWidget: React.FC<QuickLogWidgetProps> = ({
  snapshot,
  isDark,
  width = 180,
  height = 68,
}) => {
  const p = getWidgetPalette(isDark);
  const plusSvg = buildPlusSvg(p.onPrimary, 12);
  const isWide = width >= 250;
  const isTall = height >= 108;

  const allowanceColor =
    snapshot.todayVsAllowance === 'over'
      ? p.danger
      : snapshot.todayVsAllowance === 'near'
        ? p.warning
        : p.success;

  const allowanceText =
    snapshot.todayVsAllowance === 'over'
      ? 'Over daily pace'
      : snapshot.todayVsAllowance === 'near'
        ? 'Near daily pace'
        : snapshot.dailyAllowance > 0
          ? `${formatCurrencyCompact(snapshot.dailyAllowance, snapshot.currency)}/d left`
          : '';

  // Compact 2x1
  if (!isWide && !isTall) {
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
        clickActionData={{ uri: WIDGET_URIS.quickAdd }}
        accessibilityLabel={`Quick add expense. Today's spend ${formatCurrencyCompact(snapshot.todaySpent, snapshot.currency)}`}
      >
        <FlexWidget style={{ flexDirection: 'column', marginRight: 8 }}>
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
            {snapshot.todayVsAllowance !== 'none' && (
              <SvgWidget
                svg={buildDotSvg(allowanceColor, 6)}
                style={{ width: 6, height: 6, marginRight: 4 }}
              />
            )}
            <TextWidget
              text="Today"
              style={{
                fontFamily: WIDGET_FONTS.textMedium,
                fontSize: 11,
                color: p.textDim,
              }}
              maxLines={1}
            />
          </FlexWidget>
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
          clickActionData={{ uri: WIDGET_URIS.quickAdd }}
          accessibilityLabel="Add expense"
        >
          <SvgWidget svg={plusSvg} style={{ width: 12, height: 12, marginRight: 4 }} />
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
  }

  // Wide 4x1 bar (Today + 1-tap presets + Add button)
  if (isWide && !isTall) {
    const barPresets = snapshot.quickPresets.slice(0, 2);
    return (
      <FlexWidget
        style={{
          height: 'match_parent',
          width: 'match_parent',
          backgroundColor: p.surface,
          borderRadius: 18,
          borderWidth: 1,
          borderColor: p.border,
          paddingHorizontal: 12,
          paddingVertical: 8,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
        clickAction="OPEN_URI"
        clickActionData={{ uri: WIDGET_URIS.quickAdd }}
      >
        <FlexWidget style={{ flexDirection: 'column', marginRight: 8 }}>
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
            {snapshot.todayVsAllowance !== 'none' && (
              <SvgWidget
                svg={buildDotSvg(allowanceColor, 6)}
                style={{ width: 6, height: 6, marginRight: 4 }}
              />
            )}
            <TextWidget
              text="Today"
              style={{ fontFamily: WIDGET_FONTS.textMedium, fontSize: 10, color: p.textDim }}
            />
          </FlexWidget>
          <TextWidget
            text={formatCurrencyCompact(snapshot.todaySpent, snapshot.currency)}
            style={{ fontFamily: WIDGET_FONTS.displayBold, fontSize: 16, color: p.text }}
            maxLines={1}
          />
        </FlexWidget>

        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
          {barPresets.map((preset) => (
            <FlexWidget
              key={preset.key}
              style={{
                flexDirection: 'column',
                alignItems: 'center',
                backgroundColor: p.surfaceMuted,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: p.border,
                paddingHorizontal: 8,
                paddingVertical: 5,
                marginRight: 6,
              }}
              clickAction={WIDGET_CLICK_ACTIONS.logPreset}
              clickActionData={{
                description: preset.description,
                amount: preset.amount,
                category: preset.category,
              }}
              accessibilityLabel={`Log ${preset.description} for ${formatCurrencyCompact(preset.amount, snapshot.currency)}`}
            >
              <TextWidget
                text={`+${formatCurrencyCompact(preset.amount, snapshot.currency)}`}
                style={{ fontFamily: WIDGET_FONTS.textSemiBold, fontSize: 10, color: p.text }}
                maxLines={1}
              />
              <TextWidget
                text={preset.description.slice(0, 8)}
                style={{ fontFamily: WIDGET_FONTS.textRegular, fontSize: 9, color: p.textDim }}
                maxLines={1}
                truncate="END"
              />
            </FlexWidget>
          ))}

          <FlexWidget
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: p.primary,
              borderRadius: 999,
              paddingHorizontal: 11,
              paddingVertical: 8,
            }}
            clickAction="OPEN_URI"
            clickActionData={{ uri: WIDGET_URIS.quickAdd }}
          >
            <SvgWidget svg={plusSvg} style={{ width: 12, height: 12 }} />
          </FlexWidget>
        </FlexWidget>
      </FlexWidget>
    );
  }

  // Expanded 4x2 Quick Action + Smart Presets Hub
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
      clickActionData={{ uri: WIDGET_URIS.quickAdd }}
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
        <FlexWidget style={{ flexDirection: 'column' }}>
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
            {snapshot.todayVsAllowance !== 'none' && (
              <SvgWidget
                svg={buildDotSvg(allowanceColor, 7)}
                style={{ width: 7, height: 7, marginRight: 5 }}
              />
            )}
            <TextWidget
              text={`Today ${formatCurrencyCompact(snapshot.todaySpent, snapshot.currency)}`}
              style={{ fontFamily: WIDGET_FONTS.displayBold, fontSize: 16, color: p.text }}
              maxLines={1}
            />
          </FlexWidget>
          {Boolean(allowanceText) && (
            <TextWidget
              text={allowanceText}
              style={{
                fontFamily: WIDGET_FONTS.textRegular,
                fontSize: 10,
                color: snapshot.todayVsAllowance === 'over' ? p.dangerText : p.textDim,
              }}
              maxLines={1}
            />
          )}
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
        >
          <SvgWidget svg={plusSvg} style={{ width: 12, height: 12, marginRight: 4 }} />
          <TextWidget
            text="Add"
            style={{ fontFamily: WIDGET_FONTS.textSemiBold, fontSize: 12, color: p.onPrimary }}
          />
        </FlexWidget>
      </FlexWidget>

      {/* One-tap smart presets */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          justifyContent: 'space-between',
          marginVertical: 6,
        }}
      >
        {snapshot.quickPresets.length > 0 ? (
          snapshot.quickPresets.slice(0, 3).map((preset, idx) => (
            <FlexWidget
              key={preset.key}
              style={{
                flex: 1,
                flexDirection: 'column',
                backgroundColor: p.surfaceMuted,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: p.border,
                paddingHorizontal: 8,
                paddingVertical: 6,
                marginRight: idx < Math.min(3, snapshot.quickPresets.length) - 1 ? 6 : 0,
              }}
              clickAction={WIDGET_CLICK_ACTIONS.logPreset}
              clickActionData={{
                description: preset.description,
                amount: preset.amount,
                category: preset.category,
              }}
              accessibilityLabel={`One-tap log ${preset.description} ${formatCurrencyCompact(preset.amount, snapshot.currency)}`}
            >
              <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
                <SvgWidget
                  svg={buildDotSvg(preset.color, 6)}
                  style={{ width: 6, height: 6, marginRight: 4 }}
                />
                <TextWidget
                  text={`+${formatCurrencyCompact(preset.amount, snapshot.currency)}`}
                  style={{ fontFamily: WIDGET_FONTS.textSemiBold, fontSize: 11, color: p.text }}
                  maxLines={1}
                />
              </FlexWidget>
              <TextWidget
                text={preset.description}
                style={{ fontFamily: WIDGET_FONTS.textRegular, fontSize: 10, color: p.textDim }}
                maxLines={1}
                truncate="END"
              />
            </FlexWidget>
          ))
        ) : (
          <FlexWidget
            style={{
              width: 'match_parent',
              backgroundColor: p.surfaceMuted,
              borderRadius: 12,
              paddingHorizontal: 10,
              paddingVertical: 8,
            }}
          >
            <TextWidget
              text="Log a few expenses to unlock 1-tap presets here"
              style={{ fontFamily: WIDGET_FONTS.textRegular, fontSize: 10, color: p.textDim }}
              maxLines={1}
            />
          </FlexWidget>
        )}
      </FlexWidget>

      {/* Quick actions row */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          justifyContent: 'space-between',
        }}
      >
        <FlexWidget
          style={{
            flex: 1,
            alignItems: 'center',
            backgroundColor: widgetTint(p.success, '1A'),
            borderRadius: 10,
            paddingVertical: 6,
            marginRight: 5,
          }}
          clickAction="OPEN_URI"
          clickActionData={{ uri: WIDGET_URIS.addLent }}
        >
          <TextWidget
            text="+ Lent"
            style={{ fontFamily: WIDGET_FONTS.textSemiBold, fontSize: 10, color: p.successText }}
          />
        </FlexWidget>
        <FlexWidget
          style={{
            flex: 1,
            alignItems: 'center',
            backgroundColor: widgetTint(p.danger, '1A'),
            borderRadius: 10,
            paddingVertical: 6,
            marginRight: 5,
          }}
          clickAction="OPEN_URI"
          clickActionData={{ uri: WIDGET_URIS.addBorrowed }}
        >
          <TextWidget
            text="+ Borrowed"
            style={{ fontFamily: WIDGET_FONTS.textSemiBold, fontSize: 10, color: p.dangerText }}
          />
        </FlexWidget>
        <FlexWidget
          style={{
            flex: 1,
            alignItems: 'center',
            backgroundColor: widgetTint(p.primary, '1A'),
            borderRadius: 10,
            paddingVertical: 6,
          }}
          clickAction="OPEN_URI"
          clickActionData={{ uri: WIDGET_URIS.analytics }}
        >
          <TextWidget
            text="Analytics"
            style={{ fontFamily: WIDGET_FONTS.textSemiBold, fontSize: 10, color: p.primary }}
          />
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
};
