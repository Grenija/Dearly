import { Loader2 } from 'lucide-react';

export default function LumiUploadProgress({ progress = 0, label = 'Uploading attachments...' }) {
  return (
    <div className="rounded-xl border border-roseSoft/55 bg-cream px-3 py-2 space-y-1.5 text-[11px]">
      <div className="flex items-center justify-between gap-2 text-cocoa font-medium">
        <span className="inline-flex items-center gap-1.5">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-dusty" />
          {label}
        </span>
        <span>{Math.min(100, Math.max(0, Math.round(progress)))}%</span>
      </div>
      <div className="w-full h-1.5 rounded-full bg-blush/60 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-dusty to-roseSoft transition-all duration-200"
          style={{ width: `${Math.min(100, Math.max(5, progress))}%` }}
        />
      </div>
    </div>
  );
}
