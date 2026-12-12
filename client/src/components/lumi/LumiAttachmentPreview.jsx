import { FileText, Film, Music, X } from 'lucide-react';
import { resolveMediaUrl } from '../../services/api';
import { SAVE_DESTINATIONS, formatBytes } from './lumiConstants';

export default function LumiAttachmentPreview({
  attachments = [],
  selectedDestination = '',
  onRemove,
  onSelectDestination,
  showDestinations = true,
}) {
  if (!attachments || attachments.length === 0) return null;

  return (
    <div className="space-y-2 text-xs">
      <div className="flex flex-wrap gap-1.5">
        {attachments.map((att) => (
          <div
            key={att._id}
            className="rounded-xl border border-roseSoft/55 bg-cream p-1.5 flex items-center gap-2 max-w-[210px] shadow-sm"
          >
            {att.mediaType === 'image' ? (
              <img
                src={resolveMediaUrl(att.url)}
                alt={att.originalName}
                className="w-9 h-9 rounded-lg object-cover shrink-0 border border-roseSoft/30"
              />
            ) : (
              <span className="w-9 h-9 rounded-lg bg-blush/60 flex items-center justify-center shrink-0 text-dusty">
                {att.mediaType === 'video' ? (
                  <Film className="w-4 h-4" />
                ) : att.mediaType === 'audio' ? (
                  <Music className="w-4 h-4" />
                ) : (
                  <FileText className="w-4 h-4" />
                )}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-medium text-cocoa truncate">{att.originalName}</p>
              <p className="text-[10px] text-muted uppercase">
                {att.mediaType} · {formatBytes(att.sizeBytes)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onRemove(att._id)}
              className="text-muted hover:text-rose-600 p-0.5 shrink-0"
              title="Remove attachment"
              aria-label={`Remove ${att.originalName}`}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {showDestinations && onSelectDestination && (
        <div className="space-y-1">
          <p className="text-[11px] font-medium text-cocoa">Choose where to save with Lumi:</p>
          <div className="flex flex-wrap gap-1">
            {SAVE_DESTINATIONS.map((dest) => (
              <button
                key={dest.id}
                type="button"
                onClick={() => onSelectDestination(dest.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] border transition ${
                  selectedDestination === dest.id
                    ? 'bg-btnBg text-btnText border-transparent shadow-sm'
                    : 'bg-cream border-roseSoft/55 text-cocoa hover:bg-blush/50'
                }`}
              >
                {dest.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
