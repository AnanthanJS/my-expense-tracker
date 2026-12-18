import type React from 'react';
import {
  IconToolsKitchen2,
  IconReceipt,
  IconBus,
  IconGasStation,
  IconHeart,
  IconShoppingBag,
  IconMovie,
  IconRefresh,
  IconCash,
  IconTrendingUp,
  IconShieldCheck,
  IconDots,
} from '@tabler/icons-react';

export type TablerIconComponent = React.FC<{
  size?: number | string;
  color?: string;
  stroke?: number | string;
  className?: string;
}>;

export const CATEGORY_GROUPS = ['Essentials', 'Lifestyle', 'Money & protection'] as const;
export type CategoryGroup = (typeof CATEGORY_GROUPS)[number];

export const UNGROUPED_LABEL = 'Uncategorised';

export const GROUP_TINTS: Record<string, { fg: string; bg: string }> = {
  Essentials: { fg: '#2563eb', bg: '#2563eb1f' },
  Lifestyle: { fg: '#db2777', bg: '#db27771f' },
  'Money & protection': { fg: '#0f766e', bg: '#0f766e1f' },
  [UNGROUPED_LABEL]: { fg: '#64748b', bg: '#64748b1f' },
};

const CATEGORY_ICONS: Record<string, TablerIconComponent> = {
  food: IconToolsKitchen2,
  bills: IconReceipt,
  transport: IconBus,
  fuel: IconGasStation,
  health: IconHeart,
  shopping: IconShoppingBag,
  entertainment: IconMovie,
  subscriptions: IconRefresh,
  loan: IconCash,
  investments: IconTrendingUp,
  insurance: IconShieldCheck,
};

export function getCategoryIcon(name: string): TablerIconComponent {
  return CATEGORY_ICONS[name.trim().toLowerCase()] ?? IconDots;
}

const DEFAULT_GROUPS: Record<string, CategoryGroup> = {
  food: 'Essentials',
  bills: 'Essentials',
  transport: 'Essentials',
  fuel: 'Essentials',
  health: 'Essentials',
  shopping: 'Lifestyle',
  entertainment: 'Lifestyle',
  subscriptions: 'Lifestyle',
  loan: 'Money & protection',
  investments: 'Money & protection',
  insurance: 'Money & protection',
};

export function getDefaultGroup(name: string): CategoryGroup | undefined {
  return DEFAULT_GROUPS[name.trim().toLowerCase()];
}

export function resolveGroup(
  name: string,
  stored?: Record<string, string>,
): CategoryGroup | typeof UNGROUPED_LABEL {
  const explicit = stored?.[name];
  if (explicit && (CATEGORY_GROUPS as readonly string[]).includes(explicit)) {
    return explicit as CategoryGroup;
  }
  return getDefaultGroup(name) ?? UNGROUPED_LABEL;
}

export const GROUP_ORDER: string[] = [...CATEGORY_GROUPS, UNGROUPED_LABEL];
