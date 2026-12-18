import React, { useEffect, useRef, useState } from 'react';
import { DURATION } from '../constants/motion';
import { useMotion } from '../hooks/useMotion';

interface AnimatedNumberProps {
  value: number;
  formatter: (n: number) => string;
  className?: string;
  style?: React.CSSProperties;
}

const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  formatter,
  className,
  style,
}) => {
  const { reducedMotion } = useMotion();
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (reducedMotion || Math.abs(value - fromRef.current) < 0.01) {
      fromRef.current = value;
      setDisplay(value);
      return;
    }

    const startVal = fromRef.current;
    const delta = value - startVal;
    const startTime = performance.now();
    const duration = DURATION.standard;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      const next = startVal + delta * eased;
      setDisplay(next);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        fromRef.current = value;
        setDisplay(value);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      fromRef.current = value;
    };
  }, [value, reducedMotion]);

  return (
    <span className={className} style={style}>
      {formatter(display)}
    </span>
  );
};

export default React.memo(AnimatedNumber);
