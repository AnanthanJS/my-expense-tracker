import React from 'react';
import { useApp } from '../context/AppContext';
import { useAppTheme } from '../hooks/useAppTheme';

interface MainHeaderProps {
  title: string;
  subtitle?: string;
}

const MainHeader: React.FC<MainHeaderProps> = ({ title, subtitle }) => {
  const { settings } = useApp();
  const { colors, glass } = useAppTheme();

  return (
    <header
      className="w-full max-w-[640px] mx-auto flex items-center justify-between gap-3 px-5 pt-3 pb-3"
      style={{ backgroundColor: colors.background }}
    >
      <div className="flex-1 min-w-0">
        <h1
          className="font-display text-[28px] leading-[34px] font-bold tracking-[-0.6px] truncate m-0"
          style={{ color: colors.text }}
        >
          {title}
        </h1>
        {subtitle && (
          <p className="text-[12px] leading-[16px] font-medium mt-0.5 truncate m-0" style={{ color: colors.textMuted }}>
            {subtitle}
          </p>
        )}
      </div>
      <div
        className="shrink-0 rounded-[12px] border px-3 py-2"
        style={{
          backgroundColor: glass.card,
          borderColor: glass.border,
          boxShadow: `${glass.shine}, ${glass.shadow}`,
        }}
      >
        <span className="font-display text-[17px] leading-[22px] font-semibold" style={{ color: colors.text }}>
          {settings.currency}
        </span>
      </div>
    </header>
  );
};

export default MainHeader;
