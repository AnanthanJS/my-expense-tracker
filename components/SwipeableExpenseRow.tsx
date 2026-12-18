import React, { useCallback, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import AnimatedRN from 'react-native-reanimated';
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';
import {
  IconCheck,
  IconReceipt,
  IconRepeat,
  IconSquare,
  IconSquareCheck,
  IconTrash,
  IconUser,
} from '@tabler/icons-react-native';
import { listLayout, rowEntering, rowExiting } from '../constants/motion';
import {
  GLASS,
  RADII,
  SPACING,
  TEXT,
  getCategoryColor,
  getElevation,
  tint,
  type ThemeColors,
} from '../constants/theme';
import { formatCurrency } from '../utils/formatCurrency';
import { formatDate, toLocalISODate } from '../utils/formatDate';
import { dueLabel, loanState } from '../utils/loans';
import type { Expense } from '../utils/storage';
import PressableScale from './PressableScale';

interface SwipeableExpenseRowProps {
  item: Expense;
  currency: string;
  colors: ThemeColors;
  isDark: boolean;
  isRecurring: boolean;
  selectMode: boolean;
  selected: boolean;
  onToggleSelect: (id: string) => void;
  onEdit: (expense: Expense) => void;
  onDelete: (id: string) => void;
  onViewReceipt?: (uri: string) => void;
}

const ROW_MIN_HEIGHT = 72;

const SwipeableExpenseRow: React.FC<SwipeableExpenseRowProps> = ({
  item,
  currency,
  colors,
  isDark,
  isRecurring,
  selectMode,
  selected,
  onToggleSelect,
  onEdit,
  onDelete,
  onViewReceipt,
}) => {
  const swipeRef = useRef<SwipeableMethods | null>(null);
  const glass = isDark ? GLASS.dark : GLASS.light;
  const elevation = getElevation('sm', isDark);
  const categoryColor = getCategoryColor(item.category);

  const handlePress = useCallback(() => {
    if (selectMode) {
      onToggleSelect(item.id);
    } else {
      onEdit(item);
    }
  }, [selectMode, onToggleSelect, onEdit, item]);

  const handleLongPress = useCallback(() => {
    if (!selectMode) {
      onToggleSelect(item.id);
    }
  }, [selectMode, onToggleSelect, item.id]);

  const handleDeleteSwipe = useCallback(() => {
    swipeRef.current?.close();
    onDelete(item.id);
  }, [item.id, onDelete]);

  const todayYmd = toLocalISODate(new Date());
  const loanSt = item.loan ? loanState(item.loan, todayYmd) : null;
  const loanBadgeText = item.loan
    ? `${item.loan.direction === 'lent' ? 'Lent' : 'Borrowed'} · ${dueLabel(item.loan, todayYmd)}`
    : null;
  const loanTextTone =
    loanSt === 'overdue'
      ? colors.dangerText
      : loanSt === 'due-soon'
        ? colors.warningText
        : loanSt === 'settled'
          ? colors.successText
          : colors.primary;

  const renderRightActions = useCallback(
    () => (
      <View style={styles.swipeActionWrap}>
        <PressableScale
          style={[styles.swipeDeleteBtn, { backgroundColor: colors.danger }]}
          onPress={handleDeleteSwipe}
          accessibilityRole="button"
          accessibilityLabel={`Delete ${item.description}`}
        >
          <IconTrash size={18} color={colors.onDanger} strokeWidth={2.2} />
          <Text style={[styles.swipeDeleteText, { color: colors.onDanger }]}>Delete</Text>
        </PressableScale>
      </View>
    ),
    [colors.danger, colors.onDanger, handleDeleteSwipe, item.description],
  );

  const card = (
    <AnimatedRN.View
      entering={rowEntering()}
      exiting={rowExiting()}
      layout={listLayout()}
      style={[
        styles.item,
        elevation,
        {
          backgroundColor: selected ? tint(colors.primary, '12') : glass.card,
          borderColor: selected ? colors.primary : glass.border,
        },
      ]}
    >
      <PressableScale
        style={styles.itemMain}
        onPress={handlePress}
        onLongPress={handleLongPress}
        accessibilityRole="button"
        accessibilityState={selectMode ? { selected } : undefined}
        accessibilityLabel={
          isRecurring
            ? `${item.description}, ${formatCurrency(item.amount, currency)}, ${item.category}, repeating`
            : `${item.description}, ${formatCurrency(item.amount, currency)}, ${item.category}`
        }
        accessibilityHint={
          selectMode ? 'Toggles selection' : 'Opens this expense for editing. Swipe left to delete.'
        }
      >
        {selectMode ? (
          <View style={styles.checkWrap}>
            {selected ? (
              <IconSquareCheck size={22} color={colors.primary} strokeWidth={2.2} />
            ) : (
              <IconSquare size={22} color={colors.textDim} strokeWidth={2} />
            )}
          </View>
        ) : (
          <View style={[styles.categoryPill, { backgroundColor: tint(categoryColor, '28') }]}>
            <View style={[styles.categoryDot, { backgroundColor: categoryColor }]} />
          </View>
        )}

        <View style={styles.itemInfo}>
          <Text
            style={[styles.itemDesc, { color: colors.text }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.3}
          >
            {item.description}
          </Text>

          <View style={styles.itemMetaRow}>
            {isRecurring && <IconRepeat size={13} color={colors.primary} strokeWidth={2.4} />}
            <Text
              style={[styles.itemMeta, { color: colors.textDim }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.3}
            >
              {item.category} · {formatDate(item.date)}
              {item.contact ? ` · ${item.contact.name}` : ''}
            </Text>
          </View>

          {loanBadgeText && (
            <View style={styles.loanMetaRow}>
              <IconUser size={12} color={loanTextTone} strokeWidth={2.2} />
              <Text style={[styles.loanMetaText, { color: loanTextTone }]} numberOfLines={1}>
                {loanBadgeText}
              </Text>
              {loanSt === 'settled' && (
                <IconCheck size={12} color={colors.successText} strokeWidth={2.5} />
              )}
            </View>
          )}
        </View>
      </PressableScale>

      <View style={styles.itemRight}>
        <Text
          style={[
            styles.itemAmount,
            { color: item.loan ? loanTextTone : colors.text },
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {item.loan
            ? formatCurrency(item.amount, currency)
            : formatCurrency(item.amount, currency, { negative: true })}
        </Text>
        {item.receiptUri && !selectMode && (
          <PressableScale
            style={styles.receiptChip}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel={`View receipt for ${item.description}`}
            accessibilityRole="button"
            onPress={() => onViewReceipt?.(item.receiptUri!)}
          >
            <IconReceipt size={13} color={colors.primary} />
            <Text style={[styles.receiptChipText, { color: colors.primary }]}>Receipt</Text>
          </PressableScale>
        )}
      </View>
    </AnimatedRN.View>
  );

  if (selectMode) {
    return card;
  }

  return (
    <ReanimatedSwipeable
      ref={swipeRef}
      friction={2}
      rightThreshold={40}
      dragOffsetFromRightEdge={16}
      overshootRight={false}
      renderRightActions={renderRightActions}
    >
      {card}
    </ReanimatedSwipeable>
  );
};

const styles = StyleSheet.create({
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADII.lg,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    gap: SPACING.md,
    minHeight: ROW_MIN_HEIGHT,
  },
  swipeActionWrap: {
    marginBottom: SPACING.sm,
    paddingLeft: SPACING.sm,
    justifyContent: 'center',
  },
  swipeDeleteBtn: {
    minWidth: 84,
    flex: 1,
    borderRadius: RADII.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    paddingHorizontal: SPACING.md,
  },
  swipeDeleteText: {
    ...TEXT.buttonSm,
  },
  checkWrap: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryPill: {
    width: 32,
    height: 32,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryDot: {
    width: 10,
    height: 10,
    borderRadius: RADII.pill,
  },
  itemMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  itemInfo: {
    flex: 1,
    gap: 2,
  },
  itemDesc: {
    ...TEXT.rowTitle,
  },
  itemMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  itemMeta: {
    ...TEXT.caption,
  },
  loanMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    marginTop: 2,
  },
  loanMetaText: {
    ...TEXT.caption,
  },
  itemRight: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 2,
  },
  itemAmount: {
    ...TEXT.money,
  },
  receiptChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    minHeight: 24,
  },
  receiptChipText: {
    ...TEXT.caption,
  },
});

export default React.memo(SwipeableExpenseRow);
