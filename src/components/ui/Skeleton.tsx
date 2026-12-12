import React from 'react';

export const SkeletonBlock: React.FC<{ className?: string }> = ({ className = 'h-4 w-full' }) => (
  <div className={`animate-pulse rounded-lg bg-[#1B253D]/80 ${className}`} />
);

export const EventCardSkeleton: React.FC = () => (
  <div className="ep-card overflow-hidden p-4 space-y-4">
    <SkeletonBlock className="h-44 w-full rounded-xl" />
    <div className="space-y-2">
      <SkeletonBlock className="h-4 w-24" />
      <SkeletonBlock className="h-6 w-3/4" />
      <SkeletonBlock className="h-4 w-full" />
    </div>
    <div className="flex items-center justify-between pt-2">
      <SkeletonBlock className="h-4 w-28" />
      <SkeletonBlock className="h-9 w-28 rounded-xl" />
    </div>
  </div>
);
