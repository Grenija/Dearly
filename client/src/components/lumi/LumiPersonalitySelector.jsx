import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import LumiAvatar from './LumiAvatar';
import { LUMI_PERSONALITIES } from './lumiConstants';

export default function LumiPersonalitySelector({
  selectedPersonality,
  onSelectSave,
  saving = false,
  reducedMotion = false,
  compact = false,
}) {
  const [previewId, setPreviewId] = useState(selectedPersonality || 'Sweetheart');
  const activePreview = LUMI_PERSONALITIES.find((p) => p.id === previewId) || LUMI_PERSONALITIES[0];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-medium text-cocoa">Lumi&apos;s Speaking Personality</label>
        <span className="text-[11px] text-muted">
          Personality changes how Lumi speaks — expressions still adapt to the moment.
        </span>
      </div>

      {/* Live Speaking Preview Box BEFORE saving */}
      <div className="rounded-2xl border border-roseSoft/55 bg-blush/25 p-3.5 flex items-start gap-3">
        <div className="shrink-0">
          <LumiAvatar
            size={compact ? 44 : 52}
            personality={activePreview.id}
            expression={activePreview.defaultExpression}
            interactionState="responding"
            reducedMotion={reducedMotion}
          />
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-cocoa flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-dusty" />
              {activePreview.label} Preview
            </span>
            {previewId !== selectedPersonality ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => onSelectSave(activePreview.id)}
                className="dearly-btn-primary py-1 px-3 text-[11px]"
              >
                {saving ? 'Saving...' : `Apply ${activePreview.label}`}
              </button>
            ) : (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-sage/70 text-cocoa font-medium">
                Active Personality
              </span>
            )}
          </div>
          <p className="text-xs text-cocoa/90 italic leading-relaxed">
            &ldquo;{activePreview.exampleMessage}&rdquo;
          </p>
        </div>
      </div>

      {/* Personality Cards */}
      <div className={`grid gap-2 ${compact ? 'grid-cols-1 sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
        {LUMI_PERSONALITIES.map((p) => {
          const isSaved = selectedPersonality === p.id;
          const isPreviewing = previewId === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setPreviewId(p.id)}
              className={`text-left rounded-2xl border p-3 transition flex flex-col justify-between gap-1.5 ${
                isSaved
                  ? 'border-dusty bg-blush/45 shadow-sm'
                  : isPreviewing
                    ? 'border-roseSoft bg-ivory shadow-sm'
                    : 'border-roseSoft/40 bg-cream/75 hover:bg-blush/25'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-cocoa">{p.label}</span>
                {isSaved && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-btnBg text-btnText">Selected</span>
                )}
              </div>
              <p className="text-[11px] text-muted leading-snug">{p.summary}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
