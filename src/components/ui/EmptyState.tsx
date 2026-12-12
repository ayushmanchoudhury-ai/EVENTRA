import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}) => (
  <div className="ep-card flex flex-col items-center justify-center px-6 py-12 text-center">
    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#5865F2]/10 text-[#5865F2] ring-1 ring-[#5865F2]/25">
      <Icon className="h-7 w-7" />
    </div>
    <h3 className="mt-4 text-base font-bold text-[#F8FAFC]">{title}</h3>
    <p className="mt-1.5 max-w-md text-sm text-[#94A3B8]">{description}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-5 rounded-xl bg-[#5865F2] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4752C4]"
      >
        {actionLabel}
      </button>
    )}
  </div>
);
