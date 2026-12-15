import { CheckCircle2, Info, RotateCcw, X } from 'lucide-react';
import { ToastState } from '../types';

interface ToastBannerProps {
  toast: ToastState | null;
  onDismiss: () => void;
}

export function ToastBanner({ toast, onDismiss }: ToastBannerProps) {
  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md"
    >
      <div className="bg-slate-900 text-white rounded-2xl shadow-lg px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {toast.variant === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          ) : (
            <Info className="h-4 w-4 text-indigo-300 shrink-0" />
          )}
          <span className="text-sm font-medium truncate">{toast.message}</span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {toast.variant === 'undo' && toast.onUndo && (
            <button
              type="button"
              onClick={toast.onUndo}
              className="min-h-[36px] px-3 py-1 text-xs font-semibold text-indigo-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Undo
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
