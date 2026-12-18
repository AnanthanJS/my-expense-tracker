import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { IconSearch, IconUser, IconUserPlus, IconX, IconAddressBook } from '@tabler/icons-react';
import { SCRIM_COLOR, tint } from '../constants/theme';
import { useAppTheme } from '../hooks/useAppTheme';
import { useSheetDrag, triggerHaptic } from '../hooks/useMotion';
import type { ExpenseContact } from '../utils/loans';
import type { Expense } from '../utils/storage';
import ModalPortal from './ModalPortal';

interface BrowserContactsManager {
  select: (
    properties: string[],
    options?: { multiple?: boolean },
  ) => Promise<Array<{ name?: string[]; tel?: string[] }>>;
}

interface ContactPickerSheetProps {
  visible: boolean;
  expenses: Expense[];
  onSelect: (contact: ExpenseContact) => void;
  onClose: () => void;
}

const ContactPickerSheet: React.FC<ContactPickerSheetProps> = ({
  visible,
  expenses,
  onSelect,
  onClose,
}) => {
  const { colors, glass } = useAppTheme();
  const { dragHandlers, sheetDragStyle } = useSheetDrag(onClose);
  const [query, setQuery] = useState('');
  const [deviceError, setDeviceError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setQuery('');
      setDeviceError(null);
    }
  }, [visible]);

  const supportsDevicePicker = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    const nav = navigator as Navigator & { contacts?: BrowserContactsManager };
    return Boolean(nav.contacts && typeof nav.contacts.select === 'function');
  }, []);

  // Derive known contacts strictly from previously tagged entries (never storing a directory)
  const knownContacts = useMemo(() => {
    const map = new Map<string, ExpenseContact>();
    for (const e of expenses) {
      if (!e.contact?.name?.trim()) continue;
      const name = e.contact.name.trim();
      const key = e.contact.id ? `id:${e.contact.id}` : `name:${name.toLowerCase()}`;
      if (!map.has(key)) {
        map.set(key, e.contact);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [expenses]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return knownContacts;
    return knownContacts.filter((c) => c.name.toLowerCase().includes(q));
  }, [knownContacts, query]);

  const trimmedQuery = query.trim();
  const hasExactMatch = useMemo(
    () =>
      trimmedQuery.length > 0 &&
      knownContacts.some((c) => c.name.toLowerCase() === trimmedQuery.toLowerCase()),
    [knownContacts, trimmedQuery],
  );

  const handlePickDevice = useCallback(async () => {
    setDeviceError(null);
    try {
      const nav = navigator as Navigator & { contacts?: BrowserContactsManager };
      if (!nav.contacts?.select) {
        setDeviceError('Device contact picker is not supported in this browser.');
        return;
      }
      const picked = await nav.contacts.select(['name'], { multiple: false });
      const firstName = picked?.[0]?.name?.find((n) => n && n.trim())?.trim();
      if (!firstName) {
        setDeviceError('Selected contact has no name.');
        return;
      }
      onSelect({ name: firstName });
      onClose();
    } catch {
      setDeviceError('Could not access device contacts. You can type a name below.');
    }
  }, [onSelect, onClose]);

  if (!visible) return null;

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-6 animate-scrim-in"
      style={{ backgroundColor: SCRIM_COLOR }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tag a contact"
        className="w-full max-w-[480px] max-h-[82vh] flex flex-col rounded-t-[28px] sm:rounded-[28px] overflow-hidden pb-6 animate-sheet-up"
        style={{
          backgroundColor: colors.surface,
          boxShadow: glass.shadowLg,
          ...sheetDragStyle,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          {...dragHandlers}
          className="flex flex-col pt-3 pb-3 px-6 border-b shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
          style={{
            backgroundColor: glass.floating,
            borderColor: glass.border,
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
          }}
        >
          <div
            className="w-11 h-[5px] rounded-full self-center mb-3"
            style={{ backgroundColor: colors.surfaceLight }}
          />
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[20px] font-semibold m-0" style={{ color: colors.text }}>
              Tag a contact
            </h2>
            <button
              type="button"
              onClick={onClose}
              onPointerDown={(e) => e.stopPropagation()}
              aria-label="Close contact picker"
              className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center cursor-pointer pressable-scale"
            >
              <IconX size={22} color={colors.textDim} />
            </button>
          </div>
        </div>

        <div className="px-6 pt-3 pb-3 shrink-0 flex flex-col gap-3">
          <div
            className="flex items-center rounded-[14px] border px-4 min-h-[48px]"
            style={{ backgroundColor: colors.surfaceLight, borderColor: glass.border }}
          >
            <IconSearch size={17} color={colors.textDim} stroke={2} className="mr-2 shrink-0" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search or type a person's name..."
              aria-label="Search or type a contact name"
              className="flex-1 bg-transparent text-[15px] outline-none min-w-0"
              style={{ color: colors.text }}
            />
            {query.length > 0 && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear contact search"
                className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center cursor-pointer pressable-scale"
              >
                <IconX size={15} color={colors.textDim} stroke={2.5} />
              </button>
            )}
          </div>

          {supportsDevicePicker && (
            <button
              type="button"
              onClick={() => void handlePickDevice()}
              className="w-full min-h-[44px] rounded-[12px] border px-4 flex items-center justify-center gap-2 text-[13px] font-semibold cursor-pointer pressable-scale"
              style={{
                borderColor: glass.border,
                backgroundColor: colors.surfaceLight,
                color: colors.primary,
              }}
            >
              <IconAddressBook size={17} stroke={2} />
              <span>Choose from device contacts</span>
            </button>
          )}

          {deviceError && (
            <p className="text-[12px] m-0 px-1" style={{ color: colors.textMuted }}>
              {deviceError}
            </p>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-6 flex flex-col gap-2">
          {trimmedQuery.length > 0 && !hasExactMatch && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onSelect({ name: trimmedQuery });
                  onClose();
                }}
                className="w-full min-h-[52px] rounded-[14px] px-4 flex items-center gap-3 text-left cursor-pointer pressable-scale"
                style={{ backgroundColor: tint(colors.primary, '14') }}
              >
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                  style={{ backgroundColor: tint(colors.primary, '24') }}
                >
                  <IconUserPlus size={18} color={colors.primary} stroke={2.2} />
                </div>
                <span className="text-[15px] font-semibold truncate" style={{ color: colors.primary }}>
                  Use “{trimmedQuery}”
                </span>
              </button>
            )}

            {filtered.length > 0 ? (
              filtered.map((contact) => (
                <button
                  key={contact.id ?? contact.name.toLowerCase()}
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    onSelect(contact);
                    onClose();
                  }}
                  className="w-full min-h-[52px] rounded-[14px] px-4 flex items-center gap-3 text-left cursor-pointer transition-colors pressable-scale"
                  style={{ backgroundColor: colors.surfaceLight }}
                >
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                  style={{ backgroundColor: colors.surface }}
                >
                  <IconUser size={18} color={colors.textMuted} stroke={2} />
                </div>
                <span className="text-[15px] font-medium truncate" style={{ color: colors.text }}>
                  {contact.name}
                </span>
              </button>
            ))
          ) : (
            trimmedQuery.length === 0 && (
              <p className="text-[13px] text-center py-6 m-0" style={{ color: colors.textDim }}>
                Type a name above to tag someone. Names are saved on the entry only.
              </p>
            )
          )}
        </div>
      </div>
      </div>
    </ModalPortal>
  );
};

export default React.memo(ContactPickerSheet);
