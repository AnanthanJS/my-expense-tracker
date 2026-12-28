import React from 'react';
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { formatCurrencyCompact } from '../utils/formatCurrency';
import {
  WIDGET_CLICK_ACTIONS,
  WIDGET_URIS,
  type WidgetSnapshot,
} from '../utils/widgetSnapshot';
import { buildDotSvg, buildPlusSvg, getWidgetPalette, WIDGET_FONTS } from './widgetTheme';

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
  const plusSvg = buildPlusSvg(p.onPrimary, 15);
  const isWide = width >= 240;
  const isTall = height >= 105;

  const allowanceColor =
    snapshot.todayVsAllowance === 'over'
      ? p.danger
      : snapshot.todayVsAllowance === 'near'
        ? p.warning
        : p.success;

  const squareAddButton = (size = 38) => (
    <FlexWidget
      style={{
        width: size,
        height: size,
        borderRadius: 12,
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

  // 2×1 · pace dot
  if (!isWide && !isTall) {
    return (
      <FlexWidget
        style={{
          height: 'match_parent',
          width: 'match_parent',
          backgroundColor: p.surface,
          borderRadius: 20,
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
          <TextWidget
            text="Today"
            style={{ fontFamily: WIDGET_FONTS.textRegular, fontSize: 11, color: p.textDim }}
            maxLines={1}
          />
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
            {snapshot.todayVsAllowance !== 'none' && (
              <SvgWidget
                svg={buildDotSvg(allowanceColor, 7)}
                style={{ width: 7, height: 7, marginRight: 5 }}
              />
            )}
            <TextWidget
              text={formatCurrencyCompact(snapshot.todaySpent, snapshot.currency)}
              style={{ fontFamily: WIDGET_FONTS.displayBold, fontSize: 20, color: p.text }}
              maxLines={1}
            />
          </FlexWidget>
        </FlexWidget>

        {squareAddButton(38)}
      </FlexWidget>
    );
  }

  // 4×1 · two smart presets (single-line pills)
  if (isWide && !isTall) {
    const barPresets = snapshot.quickPresets.slice(0, 2);
    return (
      <FlexWidget
        style={{
          height: 'match_parent',
          width: 'match_parent',
          backgroundColor: p.surface,
          borderRadius: 20,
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
      >
        <FlexWidget style={{ flexDirection: 'column', marginRight: 8 }}>
          <TextWidget
            text="Today"
            style={{ fontFamily: WIDGET_FONTS.textRegular, fontSize: 11, color: p.textDim }}
          />
          <TextWidget
            text={formatCurrencyCompact(snapshot.todaySpent, snapshot.currency)}
            style={{ fontFamily: WIDGET_FONTS.displayBold, fontSize: 19, color: p.text }}
            maxLines={1}
          />
        </FlexWidget>

        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
          {barPresets.map((preset) => (
            <FlexWidget
              key={preset.key}
              style={{
                backgroundColor: p.surfaceMuted,
                borderRadius: 999,
                paddingHorizontal: 12,
                paddingVertical: 9,
                marginRight: 7,
              }}
              clickAction={WIDGET_CLICK_ACTIONS.logPreset}
              clickActionData={{
                description: preset.description,
                amount: preset.amount,
                category: preset.category,
              }}
              accessibilityLabel={`Log ${preset.description} ${formatCurrencyCompact(preset.amount, snapshot.currency)}`}
            >
              <TextWidget
                text={`${preset.description} ${formatCurrencyCompact(preset.amount, snapshot.currency)}`}
                style={{ fontFamily: WIDGET_FONTS.textSemiBold, fontSize: 11, color: p.text }}
                maxLines={1}
                truncate="END"
              />
            </FlexWidget>
          ))}
          {squareAddButton(36)}
        </FlexWidget>
      </FlexWidget>
    );
  }

  // 4×2 · presets and shortcuts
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
      clickActionData={{ uri: WIDGET_URIS.quickAdd }}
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
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
          <TextWidget
            text="Today"
            style={{
              fontFamily: WIDGET_FONTS.textRegular,
              fontSize: 13,
              color: p.textDim,
              marginRight: 6,
            }}
          />
          <TextWidget
            text={formatCurrencyCompact(snapshot.todaySpent, snapshot.currency)}
            style={{ fontFamily: WIDGET_FONTS.displayBold, fontSize: 22, color: p.text }}
            maxLines={1}
          />
        </FlexWidget>
        {squareAddButton(38)}
      </FlexWidget>

      {/* 3 pill presets */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          justifyContent: 'space-between',
          marginVertical: 6,
        }}
      >
        {snapshot.quickPresets.length > 0 ? (
          snapshot.quickPresets.slice(0, 3).map((preset, idx, arr) => (
            <FlexWidget
              key={preset.key}
              style={{
                flex: 1,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: p.surfaceMuted,
                borderRadius: 999,
                paddingHorizontal: 8,
                paddingVertical: 9,
                marginRight: idx < arr.length - 1 ? 6 : 0,
              }}
              clickAction={WIDGET_CLICK_ACTIONS.logPreset}
              clickActionData={{
                description: preset.description,
                amount: preset.amount,
                category: preset.category,
              }}
            >
              <TextWidget
                text={`${preset.description} ${formatCurrencyCompact(preset.amount, snapshot.currency)}`}
                style={{ fontFamily: WIDGET_FONTS.textSemiBold, fontSize: 11, color: p.text }}
                maxLines={1}
                truncate="END"
              />
            </FlexWidget>
          ))
        ) : (
          <FlexWidget
            style={{
              width: 'match_parent',
              alignItems: 'center',
              backgroundColor: p.surfaceMuted,
              borderRadius: 999,
              paddingVertical: 9,
            }}
          >
            <TextWidget
              text="Log repeat expenses to unlock 1-tap presets"
              style={{ fontFamily: WIDGET_FONTS.textRegular, fontSize: 11, color: p.textDim }}
              maxLines={1}
            />
          </FlexWidget>
        )}
      </FlexWidget>

      {/* 3 outlined shortcut buttons */}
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
            justifyContent: 'center',
            backgroundColor: p.surface,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: p.border,
            paddingVertical: 10,
            marginRight: 6,
          }}
          clickAction="OPEN_URI"
          clickActionData={{ uri: WIDGET_URIS.addLent }}
        >
          <TextWidget
            text="+ Lent"
            style={{ fontFamily: WIDGET_FONTS.textMedium, fontSize: 11, color: p.text }}
          />
        </FlexWidget>
        <FlexWidget
          style={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: p.surface,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: p.border,
            paddingVertical: 10,
            marginRight: 6,
          }}
          clickAction="OPEN_URI"
          clickActionData={{ uri: WIDGET_URIS.addBorrowed }}
        >
          <TextWidget
            text="+ Borrowed"
            style={{ fontFamily: WIDGET_FONTS.textMedium, fontSize: 11, color: p.text }}
          />
        </FlexWidget>
        <FlexWidget
          style={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: p.surface,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: p.border,
            paddingVertical: 10,
          }}
          clickAction="OPEN_URI"
          clickActionData={{ uri: WIDGET_URIS.analytics }}
        >
          <TextWidget
            text="Analytics"
            style={{ fontFamily: WIDGET_FONTS.textSemiBold, fontSize: 11, color: p.primary }}
          />
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
};
