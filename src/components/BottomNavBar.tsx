import React from 'react';
import {
  IconHome,
  IconReceipt2,
  IconSettings,
  IconChartPie,
} from '@tabler/icons-react';
import type { TablerIconComponent } from '../constants/categories';
import { DURATION, EASING } from '../constants/motion';
import { useAppTheme } from '../hooks/useAppTheme';
import { useMotion, triggerHaptic } from '../hooks/useMotion';

export type TabName = 'Home' | 'Expenses' | 'Analytics' | 'Settings';

interface NavItem {
  key: TabName;
  label: string;
  icon: TablerIconComponent;
}

const NAV_ITEMS: NavItem[] = [
  { key: 'Home', label: 'Home', icon: IconHome },
  { key: 'Expenses', label: 'Expenses', icon: IconReceipt2 },
  { key: 'Analytics', label: 'Analytics', icon: IconChartPie },
  { key: 'Settings', label: 'Settings', icon: IconSettings },
];

interface BottomNavBarProps {
  activeTab: TabName;
  onSelect: (tab: TabName) => void;
}

const BottomNavBar: React.FC<BottomNavBarProps> = ({ activeTab, onSelect }) => {
  const { colors, glass } = useAppTheme();
  const { reducedMotion } = useMotion();
  const activeIndex = Math.max(0, NAV_ITEMS.findIndex((item) => item.key === activeTab));

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-0 left-0 right-0 z-30 border-t px-2 pt-2 pb-[max(8px,env(safe-area-inset-bottom))]"
      style={{
        backgroundColor: glass.floating,
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        borderTopColor: glass.border,
        boxShadow: `${glass.shine}, ${glass.shadowMd}`,
      }}
    >
      <div className="relative max-w-[640px] mx-auto grid grid-cols-4 gap-1 items-center" role="tablist">
        {/* Sliding active pill */}
        <div
          aria-hidden="true"
          className="absolute top-0 bottom-0 rounded-[16px] pointer-events-none"
          style={{
            backgroundColor: colors.primary,
            width: 'calc((100% - 12px) / 4)',
            transform: `translateX(calc(${activeIndex * 100}% + ${activeIndex * 4}px))`,
            transition: reducedMotion ? 'none' : `transform ${DURATION.standard}ms ${EASING.out}`,
          }}
        />
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.key;
          const Icon = item.icon;
          const color = isActive ? colors.onPrimary : colors.textMuted;

          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={`${item.label} tab`}
              onClick={() => {
                if (item.key !== activeTab) triggerHaptic('light');
                onSelect(item.key);
              }}
              className="relative z-10 flex flex-col items-center justify-center py-2 rounded-[16px] gap-1 cursor-pointer pressable-scale"
            >
              <Icon
                size={22}
                color={color}
                stroke={2}
                className={isActive && !reducedMotion ? 'scale-108 transition-transform' : 'transition-transform'}
              />
              <span
                className="text-[11px] leading-[14px] tracking-[0.2px] text-center truncate w-full px-0.5"
                style={{
                  color,
                  fontWeight: isActive ? 600 : 500,
                }}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default React.memo(BottomNavBar);
