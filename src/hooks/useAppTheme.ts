import { useEffect, useState } from 'react';
import { COLORS, GLASS } from '../constants/theme';
import { useAppOptional } from '../context/AppContext';

export const useAppTheme = () => {
  const app = useAppOptional();
  const preference = app?.settings.theme ?? 'system';

  const [systemDark, setSystemDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const isDark = preference === 'system' ? systemDark : preference === 'dark';
  const colors = isDark ? COLORS.dark : COLORS.light;
  const glass = isDark ? GLASS.dark : GLASS.light;

  return {
    isDark,
    colors,
    glass,
  };
};
