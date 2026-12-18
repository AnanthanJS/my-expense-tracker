import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Contacts from 'expo-contacts';
import {
  IconAddressBook,
  IconSearch,
  IconUser,
  IconUserPlus,
  IconX,
} from '@tabler/icons-react-native';
import { ELEVATION, GLASS, RADII, SCRIM_COLOR, SPACING, TEXT, tint } from '../constants/theme';
import { useAppTheme } from '../hooks/useAppTheme';
import { triggerHaptic } from '../hooks/useMotion';
import type { ExpenseContact } from '../utils/loans';
import type { Expense } from '../utils/storage';
import PressableScale from './PressableScale';

interface ContactPickerSheetProps {
  visible: boolean;
  expenses: Expense[];
  onSelect: (contact: ExpenseContact) => void;
  onClose: () => void;
}

/**
 * Searchable contact picker bottom sheet.
 *
 * Reads the device address book per opening when permission is granted and
 * never writes or persists it; only the selected `{ id?, name }` snapshot is
 * stored on the expense. Always allows free-text entry ("Use ...").
 */
const ContactPickerSheet: React.FC<ContactPickerSheetProps> = ({
  visible,
  expenses,
  onSelect,
  onClose,
}) => {
  const { colors, isDark } = useAppTheme();
  const glass = isDark ? GLASS.dark : GLASS.light;

  const [query, setQuery] = useState('');
  const [deviceContacts, setDeviceContacts] = useState<ExpenseContact[]>([]);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [loadingContacts, setLoadingContacts] = useState(false);

  // Load device contacts fresh on open; release when closed
  useEffect(() => {
    if (!visible) {
      setQuery('');
      setDeviceContacts([]);
      setPermissionDenied(false);
      return;
    }

    let active = true;
    setLoadingContacts(true);
    setPermissionDenied(false);

    (async () => {
      try {
        const { status } = await Contacts.requestPermissionsAsync();
        if (!active) return;

        if (status !== Contacts.PermissionStatus.GRANTED) {
          setPermissionDenied(true);
          setDeviceContacts([]);
          return;
        }

        const result = await Contacts.getContactsAsync({
          fields: [Contacts.Fields.Name],
          sort: Contacts.SortTypes.FirstName,
        });
        if (!active) return;

        const mapped: ExpenseContact[] = [];
        for (const item of result.data) {
          const name = item.name?.trim();
          if (!name) continue; // Skip contacts with no name
          mapped.push({ id: item.id, name });
        }
        setDeviceContacts(mapped);
      } catch {
        if (active) {
          setPermissionDenied(true);
          setDeviceContacts([]);
        }
      } finally {
        if (active) setLoadingContacts(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [visible]);

  // Merge previously tagged contacts from expenses + freshly read device contacts
  const allContacts = useMemo(() => {
    const map = new Map<string, ExpenseContact>();
    for (const c of deviceContacts) {
      const key = c.id ? `id:${c.id}` : `name:${c.name.toLowerCase()}`;
      if (!map.has(key)) map.set(key, c);
    }
    for (const e of expenses) {
      if (!e.contact?.name?.trim()) continue;
      const name = e.contact.name.trim();
      const key = e.contact.id ? `id:${e.contact.id}` : `name:${name.toLowerCase()}`;
      if (!map.has(key)) map.set(key, { id: e.contact.id, name });
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [deviceContacts, expenses]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allContacts;
    return allContacts.filter((c) => c.name.toLowerCase().includes(q));
  }, [allContacts, query]);

  const trimmedQuery = query.trim();
  const hasExactMatch = useMemo(
    () =>
      trimmedQuery.length > 0 &&
      allContacts.some((c) => c.name.toLowerCase() === trimmedQuery.toLowerCase()),
    [allContacts, trimmedQuery],
  );

  const handleSelect = useCallback(
    (contact: ExpenseContact) => {
      triggerHaptic('light');
      onSelect(contact);
      onClose();
    },
    [onSelect, onClose],
  );

  const handleIosSystemPicker = useCallback(async () => {
    try {
      const picked = await Contacts.presentContactPickerAsync();
      const name = picked?.name?.trim();
      if (!name) return;
      handleSelect({ id: picked?.id, name });
    } catch {
      // User cancelled or system picker unavailable
    }
  }, [handleSelect]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.overlay, { backgroundColor: SCRIM_COLOR }]}>
        <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: glass.border }]}>
          <View style={[styles.grabber, { backgroundColor: colors.surfaceLight }]} />

          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.text }]}>Tag a contact</Text>
            <PressableScale
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityLabel="Close contact picker"
              accessibilityRole="button"
            >
              <IconX size={22} color={colors.textDim} />
            </PressableScale>
          </View>

          <View style={styles.searchSection}>
            <View
              style={[
                styles.searchBar,
                { backgroundColor: colors.surfaceLight, borderColor: glass.border },
              ]}
            >
              <IconSearch size={18} color={colors.textDim} strokeWidth={2} />
              <TextInput
                style={[styles.searchInput, { color: colors.text }]}
                value={query}
                onChangeText={setQuery}
                placeholder="Search contacts or type a name..."
                placeholderTextColor={colors.textDim}
                accessibilityLabel="Search or type a contact name"
                autoFocus
              />
              {query.length > 0 && (
                <PressableScale
                  onPress={() => setQuery('')}
                  style={styles.clearBtn}
                  accessibilityLabel="Clear contact search"
                  accessibilityRole="button"
                >
                  <IconX size={16} color={colors.textDim} strokeWidth={2.5} />
                </PressableScale>
              )}
            </View>

            {permissionDenied && (
              <View style={[styles.notice, { backgroundColor: colors.surfaceLight }]}>
                <Text style={[styles.noticeText, { color: colors.textMuted }]}>
                  Contacts access is turned off. You can still type a name below
                  {Platform.OS === 'ios' ? ' or choose one from the system picker.' : '.'}
                </Text>
                {Platform.OS === 'ios' && (
                  <PressableScale
                    style={[styles.iosPickerBtn, { backgroundColor: colors.surface, borderColor: glass.border }]}
                    onPress={() => void handleIosSystemPicker()}
                    accessibilityRole="button"
                    accessibilityLabel="Choose from iOS contacts"
                  >
                    <IconAddressBook size={18} color={colors.primary} strokeWidth={2} />
                    <Text style={[styles.iosPickerText, { color: colors.primary }]}>
                      Open Contacts Picker
                    </Text>
                  </PressableScale>
                )}
              </View>
            )}
          </View>

          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {trimmedQuery.length > 0 && !hasExactMatch && (
              <PressableScale
                style={[styles.contactRow, { backgroundColor: tint(colors.primary, '14') }]}
                onPress={() => handleSelect({ name: trimmedQuery })}
                accessibilityRole="button"
                accessibilityLabel={`Use ${trimmedQuery}`}
              >
                <View style={[styles.avatar, { backgroundColor: tint(colors.primary, '24') }]}>
                  <IconUserPlus size={18} color={colors.primary} strokeWidth={2.2} />
                </View>
                <Text style={[styles.useCustomText, { color: colors.primary }]} numberOfLines={1}>
                  Use “{trimmedQuery}”
                </Text>
              </PressableScale>
            )}

            {filtered.length > 0 ? (
              filtered.map((contact) => (
                <PressableScale
                  key={contact.id ?? contact.name.toLowerCase()}
                  style={[styles.contactRow, { backgroundColor: colors.surfaceLight }]}
                  onPress={() => handleSelect(contact)}
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${contact.name}`}
                >
                  <View style={[styles.avatar, { backgroundColor: colors.surface }]}>
                    <IconUser size={18} color={colors.textMuted} strokeWidth={2} />
                  </View>
                  <Text style={[styles.contactName, { color: colors.text }]} numberOfLines={1}>
                    {contact.name}
                  </Text>
                </PressableScale>
              ))
            ) : (
              trimmedQuery.length === 0 && (
                <Text style={[styles.emptyText, { color: colors.textDim }]}>
                  {loadingContacts
                    ? 'Loading contacts…'
                    : 'Type a name above to tag someone. Names are saved on the entry only.'}
                </Text>
              )
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: RADII.xxl,
    borderTopRightRadius: RADII.xxl,
    borderWidth: 1,
    maxHeight: '82%',
    paddingTop: SPACING.md,
    paddingBottom: Platform.OS === 'ios' ? SPACING.xxl : SPACING.xl,
    ...ELEVATION.lg,
  },
  grabber: {
    width: 44,
    height: 5,
    borderRadius: RADII.pill,
    alignSelf: 'center',
    marginBottom: SPACING.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.xl,
    marginBottom: SPACING.md,
  },
  title: { ...TEXT.heading },
  closeBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -SPACING.sm,
  },
  searchSection: {
    paddingHorizontal: SPACING.xl,
    gap: SPACING.md,
    marginBottom: SPACING.md,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    minHeight: 48,
    gap: SPACING.sm,
  },
  searchInput: {
    flex: 1,
    ...TEXT.body,
    paddingVertical: SPACING.sm,
  },
  clearBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -SPACING.sm,
  },
  notice: {
    borderRadius: RADII.md,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  noticeText: {
    ...TEXT.caption,
  },
  iosPickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    minHeight: 44,
    borderRadius: RADII.sm,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
  },
  iosPickerText: {
    ...TEXT.buttonSm,
  },
  list: {
    flexGrow: 0,
  },
  listContent: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.lg,
    gap: SPACING.sm,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 52,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactName: {
    ...TEXT.rowTitle,
    flex: 1,
  },
  useCustomText: {
    ...TEXT.button,
    flex: 1,
  },
  emptyText: {
    ...TEXT.label,
    textAlign: 'center',
    paddingVertical: SPACING.xl,
  },
});

export default React.memo(ContactPickerSheet);
