import { CheckCircle2, Info, X, AlertCircle } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

export function ToastContainer() {
  const toasts = useAppStore((s) => s.toasts);
  const removeToast = useAppStore((s) => s.removeToast);

  if (!toasts.length) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-[90] flex max-w-sm flex-col gap-2.5"
      role="status"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="flex items-start gap-3 border border-[#C9A45C]/50 bg-[#10251E] px-4 py-3 text-sm text-[#FAF7EF] shadow-lg"
        >
          {t.type === 'success' && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#C9A45C]" />}
          {t.type === 'error' && <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />}
          {t.type === 'info' && <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#E8D5AD]" />}
          <span className="flex-1 text-xs leading-relaxed">{t.title}</span>
          <button
            type="button"
            onClick={() => removeToast(t.id)}
            className="text-[#E8D5AD]/70 hover:text-white"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
