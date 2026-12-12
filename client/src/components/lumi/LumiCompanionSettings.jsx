import { useEffect, useState } from 'react';
import { Loader2, Sparkles, Volume2, VolumeX } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import LumiAvatar from './LumiAvatar';
import LumiPersonalitySelector from './LumiPersonalitySelector';
import { LUMI_EXPRESSIONS, playLumiChime } from './lumiConstants';

export default function LumiCompanionSettings({ compact = false, onSettingsUpdated }) {
  const { user, updateUserState } = useAuth();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewExpression, setPreviewExpression] = useState('happy');
  const [settings, setSettings] = useState({
    personality: user?.preferences?.lumi?.personality || 'Sweetheart',
    randomExpressionsEnabled: user?.preferences?.lumi?.randomExpressionsEnabled ?? true,
    idleAnimationsEnabled: user?.preferences?.lumi?.idleAnimationsEnabled ?? true,
    reducedMotion: user?.preferences?.lumi?.reducedMotion ?? false,
    soundEnabled: user?.preferences?.lumi?.soundEnabled ?? false,
    externalAttachmentAnalysisConsent: false,
  });

  useEffect(() => {
    let active = true;
    api
      .get('/ai/companion')
      .then((res) => {
        if (active && res.data?.lumi) {
          setSettings(res.data.lumi);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const persistUpdate = async (patch) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    setSaving(true);
    try {
      const { data } = await api.patch('/ai/companion', patch);
      if (data.lumi) {
        setSettings(data.lumi);
        if (onSettingsUpdated) onSettingsUpdated(data.lumi);
      }
      if (data.user) updateUserState(data.user);
      if (patch.soundEnabled) playLumiChime(true);
      showToast('Lumi companion settings updated ♡');
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not save Lumi preferences.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="dearly-card p-6 flex items-center gap-2 text-xs text-muted">
        <Loader2 className="w-4 h-4 animate-spin text-dusty" /> Loading Lumi preferences...
      </div>
    );
  }

  return (
    <div className="dearly-card p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-16 h-16 rounded-2xl bg-blush/40 border border-roseSoft/50 flex items-center justify-center shrink-0">
            <LumiAvatar
              size={56}
              expression={previewExpression}
              personality={settings.personality}
              reducedMotion={settings.reducedMotion}
              idleAnimationsEnabled={settings.idleAnimationsEnabled}
              randomExpressionsEnabled={settings.randomExpressionsEnabled}
            />
          </div>
          <div>
            <h2 className="font-serif text-xl text-cocoa flex items-center gap-2">
              Lumi Companion <Sparkles className="w-4 h-4 text-dusty" />
            </h2>
            <p className="text-xs text-muted">
              Customise Lumi&apos;s personality, subtle expressions, and comfort preferences across your devices.
            </p>
          </div>
        </div>
        {saving && <span className="text-[11px] text-dusty font-medium">Saving...</span>}
      </div>

      {/* Expression tester */}
      {!compact && (
        <div>
          <label className="text-xs text-muted block mb-1.5">Test Lumi&apos;s 12 Expressions</label>
          <div className="flex flex-wrap gap-1.5">
            {LUMI_EXPRESSIONS.map((exp) => (
              <button
                key={exp}
                type="button"
                onClick={() => setPreviewExpression(exp)}
                className={`px-2.5 py-1 rounded-full text-[11px] capitalize border transition ${
                  previewExpression === exp
                    ? 'bg-blush text-cocoa border-dusty font-medium'
                    : 'bg-cream border-roseSoft/40 text-muted hover:text-cocoa'
                }`}
              >
                {exp}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 5-Personality Selector + Preview */}
      <LumiPersonalitySelector
        selectedPersonality={settings.personality}
        onSelectSave={(id) => persistUpdate({ personality: id })}
        saving={saving}
        reducedMotion={settings.reducedMotion}
        compact={compact}
      />

      {/* Animation, Reduced Motion, Sound & Consent Toggles */}
      <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
        <label className="flex items-center justify-between gap-3 rounded-xl bg-cream border border-roseSoft/35 px-3.5 py-2.5 cursor-pointer">
          <span className="text-cocoa font-medium">Idle Animations</span>
          <input
            type="checkbox"
            checked={Boolean(settings.idleAnimationsEnabled)}
            onChange={(e) => persistUpdate({ idleAnimationsEnabled: e.target.checked })}
            className="rounded accent-dusty"
          />
        </label>

        <label className="flex items-center justify-between gap-3 rounded-xl bg-cream border border-roseSoft/35 px-3.5 py-2.5 cursor-pointer">
          <span className="text-cocoa font-medium">Random Expressions</span>
          <input
            type="checkbox"
            checked={Boolean(settings.randomExpressionsEnabled)}
            onChange={(e) => persistUpdate({ randomExpressionsEnabled: e.target.checked })}
            className="rounded accent-dusty"
          />
        </label>

        <label className="flex items-center justify-between gap-3 rounded-xl bg-cream border border-roseSoft/35 px-3.5 py-2.5 cursor-pointer">
          <span className="text-cocoa font-medium">Reduced Motion</span>
          <input
            type="checkbox"
            checked={Boolean(settings.reducedMotion)}
            onChange={(e) => persistUpdate({ reducedMotion: e.target.checked })}
            className="rounded accent-dusty"
          />
        </label>

        <label className="flex items-center justify-between gap-3 rounded-xl bg-cream border border-roseSoft/35 px-3.5 py-2.5 cursor-pointer">
          <span className="text-cocoa font-medium inline-flex items-center gap-1.5">
            {settings.soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-dusty" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-muted" />
            )}
            Soft Sound Chimes
          </span>
          <input
            type="checkbox"
            checked={Boolean(settings.soundEnabled)}
            onChange={(e) => persistUpdate({ soundEnabled: e.target.checked })}
            className="rounded accent-dusty"
          />
        </label>

        <label className="sm:col-span-2 flex items-start justify-between gap-3 rounded-xl bg-cream border border-roseSoft/35 px-3.5 py-2.5 cursor-pointer">
          <div>
            <p className="text-cocoa font-medium">Allow External Attachment Analysis (Optional)</p>
            <p className="text-[11px] text-muted mt-0.5">
              Off by default. Your private attachments are never sent to external AI analysis models unless you opt in here and explicitly attach files.
            </p>
          </div>
          <input
            type="checkbox"
            checked={Boolean(settings.externalAttachmentAnalysisConsent)}
            onChange={(e) => persistUpdate({ externalAttachmentAnalysisConsent: e.target.checked })}
            className="rounded accent-dusty mt-1 shrink-0"
          />
        </label>
      </div>
    </div>
  );
}
