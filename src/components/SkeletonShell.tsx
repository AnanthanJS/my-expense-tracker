import React from 'react';
import { useAppTheme } from '../hooks/useAppTheme';

interface SkeletonShellProps {
  compact?: boolean;
}

const SkeletonShell: React.FC<SkeletonShellProps> = ({ compact = false }) => {
  const { isDark, colors } = useAppTheme();
  const shimmerBg = isDark
    ? 'linear-gradient(90deg, rgba(255,255,255,0.04) 25%, rgba(255,255,255,0.10) 50%, rgba(255,255,255,0.04) 75%)'
    : 'linear-gradient(90deg, #e2e8f0 25%, #f1f5f9 50%, #e2e8f0 75%)';

  return (
    <div
      className="w-full max-w-[640px] mx-auto px-5 pt-4 pb-28 flex flex-col gap-4"
      aria-busy="true"
      aria-label="Loading"
    >
      {!compact && (
        <div
          className="h-10 w-44 rounded-[12px] skeleton-shimmer"
          style={{ backgroundImage: shimmerBg }}
        />
      )}
      <div
        className="h-[52px] w-full rounded-[20px] skeleton-shimmer"
        style={{ backgroundImage: shimmerBg }}
      />
      <div
        className="h-[196px] w-full rounded-[20px] skeleton-shimmer border"
        style={{ backgroundImage: shimmerBg, borderColor: colors.surfaceLight }}
      />
      <div
        className="h-[140px] w-full rounded-[20px] skeleton-shimmer border"
        style={{ backgroundImage: shimmerBg, borderColor: colors.surfaceLight }}
      />
      <div
        className="h-[112px] w-full rounded-[20px] skeleton-shimmer border"
        style={{ backgroundImage: shimmerBg, borderColor: colors.surfaceLight }}
      />
    </div>
  );
};

export default SkeletonShell;
