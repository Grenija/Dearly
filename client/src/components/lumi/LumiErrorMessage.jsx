import { AlertCircle, RefreshCw, X } from 'lucide-react';

export default function LumiErrorMessage({ message, onRetry, onDismiss }) {
  if (!message) return null;
  return (
    <div className="rounded-2xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800 flex items-start justify-between gap-2">
      <div className="flex items-start gap-2 min-w-0">
        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="leading-snug">{message}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 hover:underline"
            >
              <RefreshCw className="w-3 h-3" /> Retry
            </button>
          )}
        </div>
      </div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} className="text-rose-500 hover:text-rose-800 p-0.5 shrink-0">
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
