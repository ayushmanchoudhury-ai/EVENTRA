import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useToast } from '@/context/ToastContext';

const VARIANT_STYLES = {
  success: {
    border: 'border-[#22C55E]/35',
    bg: 'bg-[#101625]/95',
    icon: <CheckCircle2 className="h-5 w-5 text-[#22C55E] shrink-0" />,
  },
  error: {
    border: 'border-[#EF4444]/35',
    bg: 'bg-[#101625]/95',
    icon: <XCircle className="h-5 w-5 text-[#EF4444] shrink-0" />,
  },
  warning: {
    border: 'border-[#F59E0B]/35',
    bg: 'bg-[#101625]/95',
    icon: <AlertTriangle className="h-5 w-5 text-[#F59E0B] shrink-0" />,
  },
  info: {
    border: 'border-[#5865F2]/35',
    bg: 'bg-[#101625]/95',
    icon: <Info className="h-5 w-5 text-[#5865F2] shrink-0" />,
  },
};

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-[100] flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
    >
      {toasts.map((toast) => {
        const style = VARIANT_STYLES[toast.variant];
        return (
          <div
            key={toast.id}
            className={`animate-fade-slide-up flex items-start gap-3 rounded-xl border ${style.border} ${style.bg} p-4 shadow-2xl backdrop-blur-xl`}
          >
            {style.icon}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#F8FAFC]">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs leading-relaxed text-[#94A3B8]">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="rounded-lg p-1 text-[#94A3B8] transition hover:bg-white/5 hover:text-[#F8FAFC]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
