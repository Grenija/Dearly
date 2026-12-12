import { ArrowRight, CheckCircle2, Edit3, Loader2 } from 'lucide-react';
import { resolveMediaUrl } from '../../services/api';
import { SAVE_DESTINATIONS } from './lumiConstants';

export default function LumiActionConfirmation({
  pendingAction,
  onChangePreview,
  onSwitchDestination,
  onConfirm,
  onCancel,
  onNavigate,
  onDone,
  confirming = false,
}) {
  if (!pendingAction?.preview) return null;

  const { preview, albums = [], visionBoards = [], warnings = [], savedResult } = pendingAction;

  if (savedResult) {
    return (
      <div className="rounded-2xl border border-sage bg-sage/25 p-3.5 space-y-2 text-xs">
        <p className="font-semibold text-cocoa flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          {savedResult.message || 'Saved safely to your Dearly sanctuary ♡'}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate(savedResult.destinationRoute)}
            className="dearly-btn-primary py-1.5 px-3 text-[11px]"
          >
            Open {savedResult.destinationLabel || 'Saved Memory'} <ArrowRight className="w-3 h-3" />
          </button>
          <button type="button" onClick={onDone} className="dearly-btn-soft py-1.5 px-3 text-[11px]">
            Done
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-roseSoft/65 bg-cream p-3 space-y-2.5 text-xs shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-cocoa flex items-center gap-1.5">
          <Edit3 className="w-3.5 h-3.5 text-dusty" />
          Confirm Save Preview
        </span>
        <select
          value={preview.destination}
          onChange={(e) => onSwitchDestination(e.target.value)}
          className="dearly-input py-1 text-[11px] max-w-[165px]"
          aria-label="Save destination"
        >
          {SAVE_DESTINATIONS.map((d) => (
            <option key={d.id} value={d.id}>
              {d.label}
            </option>
          ))}
        </select>
      </div>

      {warnings?.length > 0 && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-[11px] text-amber-800">
          {warnings.join(' ')}
        </div>
      )}

      {/* Thumbnails preview of included attachments */}
      {Array.isArray(preview.attachments) && preview.attachments.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {preview.attachments.map((att) => (
            <div key={att._id} className="inline-flex items-center gap-1.5 rounded-xl bg-blush/30 px-2 py-1 text-[11px]">
              {att.mediaType === 'image' && (
                <img src={resolveMediaUrl(att.url)} alt={att.originalName} className="w-6 h-6 rounded object-cover" />
              )}
              <span className="max-w-[120px] truncate text-cocoa">{att.originalName}</span>
            </div>
          ))}
        </div>
      )}

      {/* Editable fields */}
      <input
        type="text"
        value={preview.title || ''}
        onChange={(e) => onChangePreview({ title: e.target.value })}
        placeholder="Title"
        className="dearly-input py-1.5 text-xs"
      />

      <textarea
        rows={2}
        value={preview.content || ''}
        onChange={(e) => onChangePreview({ content: e.target.value })}
        placeholder="Caption, note, or reflection (optional)"
        className="dearly-input py-1.5 text-xs"
      />

      {(preview.destination === 'album_item' || preview.destination === 'album_create') && (
        <div className="space-y-1.5">
          {preview.destination === 'album_item' && albums.length > 0 && (
            <select
              value={preview.albumId || ''}
              onChange={(e) => onChangePreview({ albumId: e.target.value })}
              className="dearly-input py-1.5 text-xs"
            >
              {albums.map((a) => (
                <option key={a._id} value={a._id}>
                  Album: {a.title}
                </option>
              ))}
            </select>
          )}
          {(preview.destination === 'album_create' || albums.length === 0) && (
            <input
              type="text"
              value={preview.newAlbumTitle || ''}
              onChange={(e) => onChangePreview({ newAlbumTitle: e.target.value })}
              placeholder="New album name"
              className="dearly-input py-1.5 text-xs"
            />
          )}
        </div>
      )}

      {preview.destination === 'vision_board' && visionBoards.length > 0 && (
        <select
          value={preview.visionBoardId || ''}
          onChange={(e) => onChangePreview({ visionBoardId: e.target.value })}
          className="dearly-input py-1.5 text-xs"
        >
          {visionBoards.map((vb) => (
            <option key={vb._id} value={vb._id}>
              Board: {vb.title}
            </option>
          ))}
        </select>
      )}

      {preview.destination === 'collection' && (
        <input
          type="text"
          value={preview.collectionCategory || ''}
          onChange={(e) => onChangePreview({ collectionCategory: e.target.value })}
          placeholder="Collection category (e.g., Cafés, Little Moments)"
          className="dearly-input py-1.5 text-xs"
        />
      )}

      <div className="grid grid-cols-2 gap-2">
        <input
          type="date"
          value={preview.memoryDate || ''}
          onChange={(e) => onChangePreview({ memoryDate: e.target.value })}
          className="dearly-input py-1 text-[11px]"
          title="Optional date"
        />
        <input
          type="text"
          value={Array.isArray(preview.tags) ? preview.tags.join(', ') : preview.tags || ''}
          onChange={(e) => onChangePreview({ tags: e.target.value })}
          placeholder="Tags (comma separated)"
          className="dearly-input py-1 text-[11px]"
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <select
            value={preview.visibility || 'only_me'}
            onChange={(e) => onChangePreview({ visibility: e.target.value })}
            className="dearly-input py-1 text-[11px] max-w-[140px]"
            aria-label="Privacy setting"
          >
            <option value="only_me">Only Me</option>
            <option value="followers">Followers</option>
            <option value="public">Public</option>
            <option value="selected_people">Selected People</option>
          </select>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={confirming}
              onClick={onCancel}
              className="dearly-btn-soft py-1.5 px-3 text-[11px]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={confirming}
              onClick={onConfirm}
              className="dearly-btn-primary py-1.5 px-3.5 text-[11px]"
            >
              {confirming ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Confirm & Save'}
            </button>
          </div>
        </div>

        {preview.visibility === 'selected_people' && (
          <input
            type="text"
            value={preview.allowedUsernames || ''}
            onChange={(e) => onChangePreview({ allowedUsernames: e.target.value })}
            placeholder="Allowed @usernames (comma-separated)"
            className="dearly-input py-1 text-[11px]"
          />
        )}
      </div>
    </div>
  );
}
