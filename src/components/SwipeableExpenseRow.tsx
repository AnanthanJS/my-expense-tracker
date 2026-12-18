import React, { useState, useRef, useCallback, useEffect } from 'react';
import { IconTrash } from '@tabler/icons-react';
import { DURATION, EASING } from '../constants/motion';
import { useAppTheme } from '../hooks/useAppTheme';
import { useMotion, triggerHaptic } from '../hooks/useMotion';

interface SwipeableExpenseRowProps {
  disabled?: boolean;
  onDelete: () => void;
  deleteLabel: string;
  children: React.ReactNode;
}

const ACTION_WIDTH = 88;
const OPEN_THRESHOLD = 44;
const AUTO_DELETE_THRESHOLD = 160;

const SwipeableExpenseRow: React.FC<SwipeableExpenseRowProps> = ({
  disabled = false,
  onDelete,
  deleteLabel,
  children,
}) => {
  const { colors, isDark } = useAppTheme();
  const { reducedMotion } = useMotion();

  const [offsetX, setOffsetX] = useState(0);
  const [dragging, setDragging] = useState(false);

  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const baseOffsetRef = useRef(0);
  const directionRef = useRef<'none' | 'horizontal' | 'vertical'>('none');
  const didSwipeRef = useRef(false);
  const activePointerRef = useRef<number | null>(null);

  useEffect(() => {
    if (disabled) {
      setOffsetX(0);
      setDragging(false);
      activePointerRef.current = null;
      directionRef.current = 'none';
    }
  }, [disabled]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (disabled) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      activePointerRef.current = e.pointerId;
      startXRef.current = e.clientX;
      startYRef.current = e.clientY;
      baseOffsetRef.current = offsetX;
      directionRef.current = 'none';
      didSwipeRef.current = false;
    },
    [disabled, offsetX],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (disabled || activePointerRef.current !== e.pointerId) return;
      const dx = e.clientX - startXRef.current;
      const dy = e.clientY - startYRef.current;

      if (directionRef.current === 'none') {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dy) > Math.abs(dx) * 1.1) {
          directionRef.current = 'vertical';
          activePointerRef.current = null;
          return;
        }
        directionRef.current = 'horizontal';
        didSwipeRef.current = true;
        setDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic pointer capture errors
        }
      }

      if (directionRef.current === 'horizontal') {
        const next = Math.min(0, Math.max(-AUTO_DELETE_THRESHOLD - 24, baseOffsetRef.current + dx));
        setOffsetX(next);
      }
    },
    [disabled],
  );

  const finishSwipe = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (activePointerRef.current !== e.pointerId) return;
      activePointerRef.current = null;
      if (directionRef.current !== 'horizontal') {
        directionRef.current = 'none';
        return;
      }
      directionRef.current = 'none';
      setDragging(false);

      if (offsetX <= -AUTO_DELETE_THRESHOLD) {
        triggerHaptic('warning');
        setOffsetX(0);
        onDelete();
        return;
      }

      if (offsetX <= -OPEN_THRESHOLD) {
        triggerHaptic('light');
        setOffsetX(-ACTION_WIDTH);
      } else {
        setOffsetX(0);
      }
    },
    [offsetX, onDelete],
  );

  const handleClickCapture = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (didSwipeRef.current) {
      didSwipeRef.current = false;
      e.stopPropagation();
      e.preventDefault();
      return;
    }
    if (offsetX < 0) {
      setOffsetX(0);
      e.stopPropagation();
      e.preventDefault();
    }
  }, [offsetX]);

  const isRevealed = !disabled && offsetX < -2;

  return (
    <div className="relative rounded-[16px] overflow-hidden">
      {isRevealed && (
        <div
          className="absolute inset-y-0 right-0 flex items-stretch justify-end"
          style={{ width: `${Math.max(ACTION_WIDTH, Math.abs(offsetX))}px` }}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerHaptic('warning');
              setOffsetX(0);
              onDelete();
            }}
            aria-label={deleteLabel}
            className="w-[88px] min-h-[44px] flex flex-col items-center justify-center gap-1 cursor-pointer pressable-scale"
            style={{
              backgroundColor: isDark ? colors.danger : colors.dangerText,
              color: colors.onDanger,
            }}
          >
            <IconTrash size={18} color={colors.onDanger} stroke={2} />
            <span className="text-[12px] font-semibold">Delete</span>
          </button>
        </div>
      )}

      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishSwipe}
        onPointerCancel={finishSwipe}
        onClickCapture={handleClickCapture}
        style={{
          touchAction: 'pan-y',
          transform: offsetX !== 0 ? `translateX(${offsetX}px)` : undefined,
          backgroundColor: isRevealed ? colors.surface : undefined,
          transition:
            dragging || reducedMotion
              ? 'none'
              : `transform ${DURATION.quick}ms ${EASING.out}`,
        }}
      >
        {children}
      </div>
    </div>
  );
};

export default React.memo(SwipeableExpenseRow);
