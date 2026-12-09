import { useEffect, useState } from 'react';
import { Palette, Save } from 'lucide-react';
import api from '../../services/api';
import { DEARLY_THEMES } from '../../utils/themes';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { AdminBadge, useAdminSurface } from '../../components/AdminUI';

export function AdminWebsiteSettingsPage() {
  const s = useAdminSurface();
  const [settings, setSettings] = useState(null);
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get('/admin/settings')
      .then((res) => setSettings(res.data.settings))
      .catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setNotice('');
    try {
      const { data } = await api.patch('/admin/settings', settings);
      setSettings(data.settings);
      setNotice(data.message);
    } catch (err) {
      setNotice(err.response?.data?.message || 'Unable to update website settings.');
    } finally {
      setSaving(false);
    }
  };

  if (!settings) return <div className={`p-8 text-xs ${s.muted}`}>Loading website settings...</div>;

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold">Website Settings</h1>
        <p className={`text-xs mt-0.5 ${s.muted}`}>
          Super Admin configuration for Dearly identity, maintenance status, registration &amp; email verification rules.
        </p>
      </div>

      {notice && (
        <div className={`${s.subCard} px-4 py-2.5 text-xs flex justify-between`}>
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="underline">
            Dismiss
          </button>
        </div>
      )}

      <form onSubmit={handleSave} className={`${s.card} p-6 space-y-4 text-xs`}>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="font-medium block mb-1">Website Name</label>
            <input
              type="text"
              value={settings.websiteName || ''}
              onChange={(e) => setSettings((p) => ({ ...p, websiteName: e.target.value }))}
              className={s.input}
            />
          </div>
          <div>
            <label className="font-medium block mb-1">Website Tagline</label>
            <input
              type="text"
              value={settings.websiteTagline || ''}
              onChange={(e) => setSettings((p) => ({ ...p, websiteTagline: e.target.value }))}
              className={s.input}
            />
          </div>
          <div>
            <label className="font-medium block mb-1">Contact Email</label>
            <input
              type="email"
              value={settings.contactEmail || ''}
              onChange={(e) => setSettings((p) => ({ ...p, contactEmail: e.target.value }))}
              className={s.input}
            />
          </div>
          <div>
            <label className="font-medium block mb-1">Support Email</label>
            <input
              type="email"
              value={settings.supportEmail || ''}
              onChange={(e) => setSettings((p) => ({ ...p, supportEmail: e.target.value }))}
              className={s.input}
            />
          </div>
          <div>
            <label className="font-medium block mb-1">Terms Link</label>
            <input
              type="text"
              value={settings.termsUrl || ''}
              onChange={(e) => setSettings((p) => ({ ...p, termsUrl: e.target.value }))}
              className={s.input}
            />
          </div>
          <div>
            <label className="font-medium block mb-1">Privacy Policy Link</label>
            <input
              type="text"
              value={settings.privacyUrl || ''}
              onChange={(e) => setSettings((p) => ({ ...p, privacyUrl: e.target.value }))}
              className={s.input}
            />
          </div>
        </div>

        <div>
          <label className="font-medium block mb-1">Site-Wide Announcement Banner (optional)</label>
          <input
            type="text"
            value={settings.announcementBanner || ''}
            onChange={(e) => setSettings((p) => ({ ...p, announcementBanner: e.target.value }))}
            placeholder="Optional gentle notice shown across the top of public/member pages"
            className={s.input}
          />
        </div>

        <div className="grid sm:grid-cols-3 gap-3 pt-2">
          <label className={`${s.subCard} p-3 flex items-center gap-2 cursor-pointer`}>
            <input
              type="checkbox"
              checked={Boolean(settings.registrationEnabled)}
              onChange={(e) => setSettings((p) => ({ ...p, registrationEnabled: e.target.checked }))}
            />
            <span>Allow New Registrations</span>
          </label>
          <label className={`${s.subCard} p-3 flex items-center gap-2 cursor-pointer`}>
            <input
              type="checkbox"
              checked={Boolean(settings.emailVerificationRequired)}
              onChange={(e) => setSettings((p) => ({ ...p, emailVerificationRequired: e.target.checked }))}
            />
            <span>Require Email Verification</span>
          </label>
          <label className={`${s.subCard} p-3 flex items-center gap-2 cursor-pointer`}>
            <input
              type="checkbox"
              checked={Boolean(settings.maintenanceMode)}
              onChange={(e) => setSettings((p) => ({ ...p, maintenanceMode: e.target.checked }))}
            />
            <span>Maintenance Mode</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-full bg-[#C98FA5] text-white px-5 py-2 font-medium hover:opacity-90"
        >
          <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Website Settings'}
        </button>
      </form>
    </div>
  );
}

export function AdminThemesPage() {
  const s = useAdminSurface();
  const { hasPerm } = useAdminAuth();
  const [defaultTheme, setDefaultTheme] = useState('blush');
  const [disabledThemes, setDisabledThemes] = useState([]);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    api
      .get('/admin/themes')
      .then((res) => {
        setDefaultTheme(res.data.defaultTheme || 'blush');
        setDisabledThemes(res.data.disabledThemes || []);
      })
      .catch(() => {});
  }, []);

  const toggleDisabled = (id) => {
    setDisabledThemes((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSave = async () => {
    setNotice('');
    try {
      const { data } = await api.patch('/admin/themes', { defaultTheme, disabledThemes });
      setNotice(data.message);
    } catch (err) {
      setNotice(err.response?.data?.message || 'Unable to save theme configuration.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold">Theme Management</h1>
          <p className={`text-xs mt-0.5 ${s.muted}`}>
            Configure theme availability &amp; new-user default without overriding existing member choices.
          </p>
        </div>
        {hasPerm('themes:manage') && (
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#C98FA5] text-white px-4 py-2 text-xs font-medium"
          >
            <Save className="w-4 h-4" /> Save Theme Config
          </button>
        )}
      </div>

      {notice && <div className={`${s.subCard} px-4 py-2.5 text-xs`}>{notice}</div>}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {DEARLY_THEMES.map((t) => {
          const isDisabled = disabledThemes.includes(t.id);
          const isDefault = defaultTheme === t.id;
          return (
            <div key={t.id} className={`${s.card} p-4 space-y-3 text-xs`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Palette className="w-4 h-4 text-[#C98FA5]" />
                    <span className="font-serif text-base font-semibold">{t.name}</span>
                  </div>
                  <p className={`text-[11px] capitalize ${s.muted}`}>{t.mode} mode</p>
                </div>
                {isDefault && <AdminBadge tone="rose">Default</AdminBadge>}
              </div>

              <div className="flex gap-1.5">
                {[t.bg, t.surface, t.accent, t.deep].map((col, idx) => (
                  <span
                    key={idx}
                    className="h-5 flex-1 rounded-lg border border-black/10"
                    style={{ backgroundColor: col }}
                  />
                ))}
              </div>

              <p className={s.muted}>{t.desc}</p>

              {hasPerm('themes:manage') && (
                <div className="flex items-center justify-between pt-2 border-t border-inherit">
                  <button
                    type="button"
                    onClick={() => setDefaultTheme(t.id)}
                    className={`rounded-full px-3 py-1 text-[11px] font-medium ${
                      isDefault ? 'bg-[#C98FA5] text-white' : 'border border-inherit'
                    }`}
                  >
                    {isDefault ? 'Default for New Users' : 'Set Default'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleDisabled(t.id)}
                    className={`rounded-full px-3 py-1 text-[11px] ${
                      isDisabled ? 'bg-amber-100 text-amber-800' : 'border border-inherit'
                    }`}
                  >
                    {isDisabled ? 'Disabled' : 'Enabled'}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
