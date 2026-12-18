import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { IconCheck, IconX } from '@tabler/icons-react-native';
import { GLASS, GUTTER, RADII, SCRIM_COLOR, SPACING, TEXT, getElevation } from '../constants/theme';
import { listEntering } from '../constants/motion';
import { useApp } from '../context/AppContext';
import { useAppTheme } from '../hooks/useAppTheme';
import { formatCurrency } from '../utils/formatCurrency';
import { parseExpenseDate, toLocalISODate } from '../utils/formatDate';
import type { RecurringExpense } from '../utils/storage';
import PressableScale from './PressableScale';

const UpcomingBills: React.FC = () => {
  const { recurringExpenses, addExpense, editRecurringExpense, settings } = useApp();
  const currency = settings.currency;
  const { colors, isDark } = useAppTheme();
  const glass = isDark ? GLASS.dark : GLASS.light;
  const elevation = getElevation('sm', isDark);

  const [payingBill, setPayingBill] = useState<RecurringExpense | null>(null);
  const [variableAmount, setVariableAmount] = useState('');

  const upcoming = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const in14Days = new Date(today);
    in14Days.setDate(in14Days.getDate() + 14);

    return recurringExpenses
      .filter((bill) => {
        const dueDate = parseExpenseDate(bill.nextDueDate);
        return dueDate <= in14Days;
      })
      .sort(
        (a, b) =>
          parseExpenseDate(a.nextDueDate).getTime() - parseExpenseDate(b.nextDueDate).getTime(),
      );
  }, [recurringExpenses]);

  const handlePayClick = (bill: RecurringExpense) => {
    if (bill.isVariableAmount) {
      setPayingBill(bill);
      setVariableAmount('');
    } else {
      processPayment(bill, bill.amount);
    }
  };

  const processPayment = (bill: RecurringExpense, amount: number) => {
    void addExpense({
      description: bill.description,
      amount,
      category: bill.category,
      date: toLocalISODate(new Date()),
    });

    const currentDue = parseExpenseDate(bill.nextDueDate);
    if (bill.frequency === 'monthly') {
      currentDue.setMonth(currentDue.getMonth() + 1);
    } else if (bill.frequency === 'weekly') {
      currentDue.setDate(currentDue.getDate() + 7);
    } else if (bill.frequency === 'yearly') {
      currentDue.setFullYear(currentDue.getFullYear() + 1);
    }

    void editRecurringExpense({
      ...bill,
      nextDueDate: toLocalISODate(currentDue),
    });

    setPayingBill(null);
  };

  const submitVariablePayment = () => {
    const amt = parseFloat(variableAmount);
    if (isNaN(amt) || amt <= 0 || !payingBill) return;
    processPayment(payingBill, amt);
  };

  if (upcoming.length === 0) return null;

  const todayYmd = toLocalISODate(new Date());

  return (
    <View style={styles.container}>
      <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Upcoming bills</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {upcoming.map((bill, index) => {
          const isOverdue = bill.nextDueDate < todayYmd;
          return (
            <Animated.View
              key={bill.id}
              entering={listEntering(index)}
              style={[
                styles.card,
                elevation,
                {
                  backgroundColor: glass.card,
                  borderColor: isOverdue ? colors.danger : glass.border,
                },
              ]}
            >
              <View>
                <Text style={[styles.billName, { color: colors.text }]} numberOfLines={1}>
                  {bill.description}
                </Text>
                <Text style={[styles.billAmount, { color: colors.text }]}>
                  {bill.isVariableAmount ? 'Variable' : formatCurrency(bill.amount, currency)}
                </Text>
                <Text
                  style={[
                    styles.billDate,
                    { color: isOverdue ? colors.dangerText : colors.primary },
                  ]}
                >
                  {isOverdue ? 'Overdue: ' : 'Due: '}
                  {bill.nextDueDate}
                </Text>
              </View>
              <PressableScale
                style={[styles.payBtn, { backgroundColor: colors.primary }]}
                onPress={() => handlePayClick(bill)}
                accessibilityRole="button"
                accessibilityLabel={`Pay ${bill.description}`}
              >
                <IconCheck size={16} color={colors.onPrimary} strokeWidth={3} />
                <Text style={[styles.payText, { color: colors.onPrimary }]}>Pay</Text>
              </PressableScale>
            </Animated.View>
          );
        })}
      </ScrollView>

      <Modal visible={!!payingBill} transparent animationType="fade" onRequestClose={() => setPayingBill(null)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.flex}
        >
          <View style={[styles.modalOverlay, { backgroundColor: SCRIM_COLOR }]}>
            <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: colors.text }]} numberOfLines={1}>
                  Pay {payingBill?.description}
                </Text>
                <PressableScale
                  style={styles.closeBtn}
                  onPress={() => setPayingBill(null)}
                  accessibilityRole="button"
                  accessibilityLabel="Close payment dialog"
                >
                  <IconX size={24} color={colors.textDim} />
                </PressableScale>
              </View>
              <Text style={[styles.label, { color: colors.textMuted }]}>
                Enter Amount ({settings.currency})
              </Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.surfaceLight, color: colors.text }]}
                value={variableAmount}
                onChangeText={setVariableAmount}
                placeholder="0.00"
                placeholderTextColor={colors.textDim}
                keyboardType="decimal-pad"
                autoFocus
                accessibilityLabel={`Amount in ${settings.currency}`}
              />
              <PressableScale
                style={[styles.submitBtn, { backgroundColor: colors.primary }]}
                onPress={submitVariablePayment}
                accessibilityRole="button"
                accessibilityLabel="Confirm Payment"
              >
                <Text style={[styles.submitText, { color: colors.onPrimary }]}>Confirm Payment</Text>
              </PressableScale>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: {
    marginBottom: SPACING.xl,
  },
  sectionTitle: {
    ...TEXT.labelSm,
    marginBottom: SPACING.md,
  },
  scrollContent: {
    paddingRight: GUTTER,
    gap: SPACING.md,
  },
  card: {
    width: 164,
    padding: SPACING.lg,
    borderRadius: RADII.md,
    borderWidth: 1,
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  billName: {
    ...TEXT.rowTitle,
    marginBottom: SPACING.xs,
  },
  billAmount: {
    ...TEXT.money,
    marginBottom: SPACING.xs,
  },
  billDate: {
    ...TEXT.caption,
  },
  payBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    minHeight: 44,
    borderRadius: RADII.xs,
  },
  payText: {
    ...TEXT.buttonSm,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  modalContent: {
    borderRadius: RADII.xl,
    padding: SPACING.xl,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.lg,
    gap: SPACING.sm,
  },
  modalTitle: {
    ...TEXT.subheading,
    flex: 1,
  },
  closeBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    ...TEXT.labelSm,
    marginBottom: SPACING.sm,
  },
  input: {
    borderRadius: RADII.sm,
    padding: SPACING.md,
    ...TEXT.moneyLg,
    marginBottom: SPACING.xl,
    minHeight: 48,
  },
  submitBtn: {
    minHeight: 48,
    justifyContent: 'center',
    borderRadius: RADII.sm,
    alignItems: 'center',
  },
  submitText: {
    ...TEXT.button,
  },
});

export default UpcomingBills;
