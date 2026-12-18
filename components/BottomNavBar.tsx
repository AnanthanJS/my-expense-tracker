import React, { useEffect, useState } from 'react';
import { Text, StyleSheet, Animated } from 'react-native';
import type { LayoutChangeEvent } from 'react-native';
import Reanimated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import type { MaterialTopTabBarProps } from '@react-navigation/material-top-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  IconHome,
  IconReceipt2,
  IconSettings,
  IconChartPie,
} from '@tabler/icons-react-native';
import type { IconProps } from '@tabler/icons-react-native';
import { FONTS, SPACING, GLASS, TEXT, RADII, getElevation } from '../constants/theme';
import { SPRING } from '../constants/motion';
import { useAppTheme } from '../hooks/useAppTheme';
import { useReduceMotion } from '../hooks/useMotion';
import PressableScale from './PressableScale';

export type TabName = 'home' | 'recent' | 'analytics' | 'settings';

interface NavItem {
  key: TabName;
  label: string;
  icon: React.FC<IconProps>;
  routeName: string;
}

const NAV_ITEMS: NavItem[] = [
  { key: 'home',      label: 'Home',      icon: IconHome,     routeName: 'Home' },
  { key: 'recent',    label: 'Expenses',  icon: IconReceipt2, routeName: 'Expenses' },
  { key: 'analytics', label: 'Analytics', icon: IconChartPie, routeName: 'Analytics' },
  { key: 'settings',  label: 'Settings',  icon: IconSettings, routeName: 'Settings' },
];

const PILL_PADDING = 8;
const TAB_GAP = 4;
const ICON_POP = 1.08;

interface TabIconProps {
  Icon: React.FC<IconProps>;
  isActive: boolean;
  color: string;
}

const TabIcon: React.FC<TabIconProps> = ({ Icon, isActive, color }) => {
  const scale = useSharedValue(1);
  const reduceMotion = useReduceMotion();

  useEffect(() => {
    if (!isActive || reduceMotion) return;
    scale.value = withSequence(
      withSpring(ICON_POP, SPRING.press),
      withSpring(1, SPRING.gentle),
    );
  }, [isActive, reduceMotion, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Reanimated.View style={animatedStyle}>
      <Icon size={22} color={color} strokeWidth={2} />
    </Reanimated.View>
  );
};

const BottomNavBar: React.FC<MaterialTopTabBarProps> = ({
  state,
  navigation,
  position,
}) => {
  const { colors, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const currentRouteName = state.routeNames[state.index];
  const elevation = getElevation('md', isDark);

  const [containerWidth, setContainerWidth] = useState(0);

  const handleLayout = (event: LayoutChangeEvent) => {
    const { width } = event.nativeEvent.layout;
    setContainerWidth(width);
  };

  const handlePress = (routeName: string) => {
    const targetRoute = state.routes.find((route) => route.name === routeName);
    const event = navigation.emit({
      type: 'tabPress',
      target: targetRoute?.key,
      canPreventDefault: true,
    });

    if (currentRouteName !== routeName && !event.defaultPrevented) {
      navigation.navigate(routeName);
    }
  };

  const numTabs = state.routes.length;
  const usableWidth = containerWidth - TAB_GAP * (numTabs - 1);
  const tabWidth = containerWidth > 0 ? usableWidth / numTabs : 0;

  const translateX = position.interpolate({
    inputRange: state.routes.map((_, i) => i),
    outputRange: state.routes.map((_, i) => i * (tabWidth + TAB_GAP)),
  });

  const bottomOffset = Math.max(insets.bottom, SPACING.sm);
  const glass = isDark ? GLASS.dark : GLASS.light;

  return (
    <Animated.View
      style={[
        styles.bar,
        elevation,
        {
          backgroundColor: colors.surface,
          borderTopColor: glass.border,
          paddingBottom: bottomOffset,
        },
      ]}
    >
      <Animated.View
        style={styles.row}
        onLayout={handleLayout}
        accessible={true}
        accessibilityRole="tablist"
      >
        {tabWidth > 0 && (
          <Animated.View
            style={[
              styles.animatedPill,
              {
                backgroundColor: colors.primary,
                width: tabWidth,
                transform: [{ translateX }],
              },
            ]}
          />
        )}

        {NAV_ITEMS.map((item, index) => {
          const isActive = state.index === index;
          const Icon = item.icon;

          return (
            <PressableScale
              key={item.key}
              style={styles.tab}
              onPress={() => handlePress(item.routeName)}
              accessibilityLabel={`${item.label} tab`}
              accessibilityHint={`Navigates to ${item.label} screen`}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
            >
              <TabIcon
                Icon={Icon}
                isActive={isActive}
                color={isActive ? colors.onPrimary : colors.textMuted}
              />
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
                maxFontSizeMultiplier={1.2}
                style={[
                  styles.label,
                  {
                    color: isActive ? colors.onPrimary : colors.textMuted,
                    fontFamily: isActive ? FONTS.text.semibold : FONTS.text.medium,
                  },
                ]}
              >
                {item.label}
              </Text>
            </PressableScale>
          );
        })}
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    paddingTop: SPACING.sm,
    paddingHorizontal: PILL_PADDING,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: TAB_GAP,
    position: 'relative',
  },
  animatedPill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: RADII.md,
    zIndex: 0,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.sm,
    minHeight: 48,
    borderRadius: RADII.md,
    gap: SPACING.xs,
    zIndex: 1,
  },
  label: {
    ...TEXT.tabLabel,
    textAlign: 'center',
    width: '100%',
  },
});

export default React.memo(BottomNavBar);
