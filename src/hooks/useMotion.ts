import { useCallback, useEffect, useRef, useState } from 'react';
import type React from 'react';
import { DURATION, EASING } from '../constants/motion';

export type HapticKind = 'light' | 'success' | 'warning';

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Subtle progressive haptic feedback via navigator.vibrate where supported.
 * Always disabled when reduced motion is active and guaranteed never to throw.
 */
export function triggerHaptic(kind: HapticKind = 'light'): void {
  try {
    if (prefersReducedMotion()) return;
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    const pattern = kind === 'success' ? [10, 24, 14] : kind === 'warning' ? [14, 24, 14] : 8;
    navigator.vibrate(pattern);
  } catch {
    // Ignore unsupported or blocked vibration calls
  }
}

export function useMotion() {
  const [reducedMotion, setReducedMotion] = useState<boolean>(prefersReducedMotion);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return { reducedMotion };
}

/**
 * Touch/pointer vertical drag-to-dismiss hook for bottom sheet headers/handles.
 * Uses transform-only translateY and velocity-based settle.
 */
export function useSheetDrag(onDismiss: () => void) {
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startYRef = useRef<number | null>(null);
  const lastYRef = useRef(0);
  const lastTimeRef = useRef(0);
  const velocityRef = useRef(0);

  const onPointerDown = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    startYRef.current = e.clientY;
    lastYRef.current = e.clientY;
    lastTimeRef.current = performance.now();
    velocityRef.current = 0;
    setDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer capture errors
    }
  }, []);

  const onPointerMove = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (startYRef.current === null) return;
    const delta = Math.max(0, e.clientY - startYRef.current);
    const now = performance.now();
    const dt = Math.max(1, now - lastTimeRef.current);
    velocityRef.current = (e.clientY - lastYRef.current) / dt;
    lastYRef.current = e.clientY;
    lastTimeRef.current = now;
    setDragY(delta);
  }, []);

  const finishDrag = useCallback(() => {
    if (startYRef.current === null) return;
    const shouldDismiss = dragY > 110 || (dragY > 36 && velocityRef.current > 0.45);
    startYRef.current = null;
    setDragging(false);
    setDragY(0);
    if (shouldDismiss) {
      triggerHaptic('light');
      onDismiss();
    }
  }, [dragY, onDismiss]);

  const sheetDragStyle: React.CSSProperties =
    dragY > 0 || dragging
      ? {
          transform: `translateY(${dragY}px)`,
          transition: dragging ? 'none' : `transform ${DURATION.quick}ms ${EASING.out}`,
        }
      : {
          transition: `transform ${DURATION.quick}ms ${EASING.out}`,
        };

  const dragHandlers = {
    onPointerDown,
    onPointerMove,
    onPointerUp: finishDrag,
    onPointerCancel: finishDrag,
  };

  return { dragHandlers, sheetDragStyle, isDragging: dragging };
}
