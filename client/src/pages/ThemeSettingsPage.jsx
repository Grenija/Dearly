import { useState } from 'react';
import { Check, Moon, Palette, Sparkles, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { DEARLY_THEMES, applyThemeAttributes, resolveThemeAndMode } from '../utils/themes';

function ThemeCard({ themeObj, isSelected, onPreview }) {
  return (
    <button
      type="button"
      onClick={() => onPreview(themeObj)}
      className={`text-left rounded-3xl p-4 border transition-all hover:-translate-y-0.5 ${
        isSelected ? 'ring-2 ring-dusty shadow-card' : 'hover:shadow-soft'
      }`}
      style={{
        backgroundColor: themeObj.card,
        color: themeObj.text,
        borderColor: isSelected ? themeObj.accentDeep : themeObj.accentSoft,
      }}
    >
      {/* Miniature Dearly UI Preview */}
      <div
        className="rounded-2xl p-3 mb-3 border space-y-2.5"
        style={{
          background: `radial-gradient(circle at top right, ${themeObj.accentSoft}, ${themeObj.bg})`,
          borderColor: themeObj.accentSoft,
        }}
      >
        <div className="flex items-center justify-between">
          <span
            className="text-[10px] px-2 py-0.5 rounded-full font-medium"
            style={{ backgroundColor: themeObj.accentSoft, color: themeObj.text }}
          >
            Dearly ♡
          </span>
          <div className="flex gap-1">
            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: themeObj.accentSoft }} />
            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: themeObj.accent }} />
            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: themeObj.accentDeep }} />
          </div>
        </div>
        <div
          className="rounded-xl p-2.5 border space-y-1.5"
          style={{ backgroundColor: themeObj.surface, borderColor: themeObj.accentSoft }}
        >
          <div className="h-2 w-2/3 rounded-full opacity-85" style={{ backgroundColor: themeObj.text }} />
          <div className="h-1.5 w-1/2 rounded-full opacity-45" style={{ backgroundColor: themeObj.text }} />
          <div className="pt-1 flex justify-end">
            <span
              className="px-2.5 py-0.5 rounded-full text-[9px] font-medium"
              style={{
                background: `linear-gradient(135deg, ${themeObj.accent}, ${themeObj.accentDeep})`,
                color: themeObj.mode === 'dark' ? themeObj.bg : '#FFF',
              }}
            >
              Save Memory
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="font-serif text-lg font-medium flex items-center gap-1.5">
            {themeObj.name}
            {isSelected && (
              <span
                className="text-[10px] px-2 py-0.5 rounded-full font-sans"
                style={{ backgroundColor: themeObj.accentSoft, color: themeObj.text }}
              >
                Active
              </span>
            )}
          </p>
          <p className="text-xs opacity-75 line-clamp-2">{themeObj.description}</p>
        </div>
        {isSelected && (
          <span
            className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
            style={{ backgroundColor: themeObj.accentDeep, color: themeObj.bg }}
          >
            <Check className="w-4 h-4" />
          </span>
        )}
      </div>
    </button>
  );
}

export default function ThemeSettingsPage() {
  const { user, changeTheme } = useAuth();
  const { showToast } = useToast();

  const initial = resolveThemeAndMode(user?.preferences?.theme, user?.preferences?.themeMode);
  const [selectedTheme, setSelectedTheme] = useState(initial.theme);
  const [selectedMode, setSelectedMode] = useState(initial.mode);
  const [saving, setSaving] = useState(false);

  const lightThemes = DEARLY_THEMES.filter((t) => t.mode === 'light');
  const darkThemes = DEARLY_THEMES.filter((t) => t.mode === 'dark');
  const previewThemeObj = DEARLY_THEMES.find((t) => t.id === selectedTheme) || DEARLY_THEMES[0];

  const handlePreview = (themeObj) => {
    setSelectedTheme(themeObj.id);
    setSelectedMode(themeObj.mode);
    applyThemeAttributes(themeObj.id, themeObj.mode);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await changeTheme(selectedTheme, selectedMode, true);
      showToast(`"${previewThemeObj.name}" saved to your Dearly account ♡`);
    } catch (err) {
      showToast(err.response?.data?.message || 'Unable to save theme preference.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa flex items-center gap-2">
            <Palette className="w-7 h-7 text-dusty" /> Theme Studio
          </h1>
          <p className="text-sm text-muted">
            Choose from 6 Light Themes and 6 atmospheric Dark Themes. Click any card to preview it live.
          </p>
        </div>

        <button type="button" onClick={handleSave} disabled={saving} className="dearly-btn-primary">
          {saving ? 'Saving...' : 'Save Theme to Account'}
        </button>
      </div>

      {/* Live Preview Banner */}
      <div
        className="rounded-3xl p-6 border transition-all"
        style={{
          background: `radial-gradient(circle at top right, ${previewThemeObj.accentSoft}, ${previewThemeObj.bg})`,
          color: previewThemeObj.text,
          borderColor: previewThemeObj.accent,
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <span
              className="inline-flex items-center gap-1 text-[11px] px-3 py-1 rounded-full font-medium"
              style={{ backgroundColor: previewThemeObj.accentSoft, color: previewThemeObj.text }}
            >
              <Sparkles className="w-3 h-3" /> Selected: {previewThemeObj.name} ({previewThemeObj.mode} mode)
            </span>
            <h2 className="font-serif text-2xl">Every little moment deserves a place to stay ♡</h2>
            <p className="text-xs opacity-80">{previewThemeObj.description}</p>
          </div>
          <button type="button" onClick={handleSave} disabled={saving} className="dearly-btn-primary text-xs">
            {saving ? 'Saving...' : 'Apply & Save'}
          </button>
        </div>
      </div>

      {/* Light Themes Section */}
      <section className="space-y-3">
        <h2 className="font-serif text-2xl text-cocoa flex items-center gap-2">
          <Sun className="w-5 h-5 text-dusty" /> Light Themes (6)
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {lightThemes.map((t) => (
            <ThemeCard key={t.id} themeObj={t} isSelected={selectedTheme === t.id} onPreview={handlePreview} />
          ))}
        </div>
      </section>

      {/* Dark Themes Section */}
      <section className="space-y-3">
        <h2 className="font-serif text-2xl text-cocoa flex items-center gap-2">
          <Moon className="w-5 h-5 text-dusty" /> Dark Themes (6)
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {darkThemes.map((t) => (
            <ThemeCard key={t.id} themeObj={t} isSelected={selectedTheme === t.id} onPreview={handlePreview} />
          ))}
        </div>
      </section>
    </div>
  );
}
