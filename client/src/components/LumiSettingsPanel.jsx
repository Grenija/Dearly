import { useEffect, useState } from 'react';
import { Loader2, Sparkles, Volume2, VolumeX } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import LumiMascot, { LUMI_EXPRESSIONS, LUMI_PERSONALITIES, playLumiChime } from './LumiMascot';

export default function LumiSettingsPanel({ compact = false }) {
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
      if (data.lumi) setSettings(data.lumi);
      if (data.user) updateUserState(data.user);
      if (patch.soundEnabled) playLumiChime(true);
      showToast('Lumi preferences saved ♡');
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not update Lumi settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="dearly-card p-6 flex items-center gap-2 text-xs text-muted">
        <Loader2 className="w-4 h-4 animate-spin text-dusty" /> Loading Lumi companion preferences...
      </div>
    );
  }

  return (
    <div className="dearly-card p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-16 h-16 rounded-2xl bg-blush/40 border border-roseSoft/50 flex items-center justify-center shrink-0">
            <LumiMascot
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
              Personalise Lumi&apos;s personality, expressions, and gentle motion across all your devices.
            </p>
          </div>
        </div>
        {saving && <span className="text-[11px] text-dusty">Saving...</span>}
      </div>

      {/* Expression Tester */}
      {!compact && (
        <div>
          <label className="text-xs text-muted block mb-1.5">Preview Lumi&apos;s Expressions</label>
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

      {/* Personality Selector */}
      <div>
        <label className="text-xs text-muted block mb-2">Personality Style</label>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {LUMI_PERSONALITIES.map((p) => {
            const active = settings.personality === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => persistUpdate({ personality: p.id })}
                className={`text-left rounded-2xl border p-3 transition ${
                  active
                    ? 'border-dusty bg-blush/45 shadow-sm'
                    : 'border-roseSoft/40 bg-cream/70 hover:bg-blush/25'
                }`}
              >
                <p className="text-xs font-semibold text-cocoa">{p.label}</p>
                <p className="text-[11px] text-muted mt-0.5 leading-snug">{p.summary}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Behavior Toggles */}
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
      </div>
    </div>
  );
}
