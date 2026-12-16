import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Eye,
  GripVertical,
  Loader2,
  RotateCcw,
  Save,
  Sparkles,
} from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Modal } from '../components/UI';

const ACCENT_PRESETS = ['#C98FA5', '#9A84C2', '#7B9B76', '#B58778', '#A86B74', '#7193B2'];

const DEPRECATED_SECTION_TYPES = new Set(['timelines', 'bucketList', 'littleThings']);

export default function CustomiseProfilePage() {
  const { user, updateUserState, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [form, setForm] = useState(null);
  const [sections, setSections] = useState([]);
  const [featureItems, setFeatureItems] = useState({});
  const [dragIndex, setDragIndex] = useState(null);
  const [saving, setSaving] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  const hydrateFromUser = (u) => {
    if (!u) return;
    setForm({
      name: u.name || '',
      bio: u.bio || '',
      location: u.location || '',
      websiteUrl: u.websiteUrl || '',
      birthday: u.birthday ? u.birthday.slice(0, 10) : '',
      profileAccentColor: u.profileAccentColor || '#C98FA5',
      profileLayout: u.profileLayout || 'scrapbook',
      hiddenProfileFields: {
        location: Boolean(u.hiddenProfileFields?.location),
        website: Boolean(u.hiddenProfileFields?.website),
        socialLinks: Boolean(u.hiddenProfileFields?.socialLinks),
        joinedAt: Boolean(u.hiddenProfileFields?.joinedAt),
      },
      socialLinks: {
        instagram: u.socialLinks?.instagram || '',
        pinterest: u.socialLinks?.pinterest || '',
        spotify: u.socialLinks?.spotify || '',
        youtube: u.socialLinks?.youtube || '',
      },
      featuredMemory: u.featuredMemory || { itemType: 'memory', itemId: '', caption: '' },
    });
    const sorted = [...(u.profileSections || [])]
      .filter((s) => !DEPRECATED_SECTION_TYPES.has(s.type))
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    setSections(sorted);
  };

  useEffect(() => {
    hydrateFromUser(user);
    api
      .get('/profiles/me/feature-items')
      .then((res) => setFeatureItems(res.data.items || {}))
      .catch(() => null);
  }, [user]);

  const handleCoverUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('cover', file);
    try {
      const { data } = await api.post('/profiles/me/cover', fd);
      updateUserState(data.user);
      showToast('Cover photo updated ♡');
    } catch (err) {
      showToast(err.response?.data?.message || 'Cover upload failed.', 'error');
    }
  };

  const moveSection = (fromIdx, toIdx) => {
    if (toIdx < 0 || toIdx >= sections.length || fromIdx === toIdx) return;
    const next = [...sections];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setSections(next.map((s, idx) => ({ ...s, order: idx })));
  };

  const updateSectionField = (idx, patch) => {
    setSections((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const handlePreview = async () => {
    try {
      const { data } = await api.post('/profiles/me/preview', {
        ...form,
        profileSections: sections,
      });
      setPreviewData(data);
      setPreviewOpen(true);
    } catch {
      showToast('Unable to generate preview.', 'error');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/profiles/me/customise', {
        ...form,
        profileSections: sections.map((s, idx) => ({ ...s, order: idx })),
      });
      updateUserState(data.user);
      showToast('Profile customisation saved ♡');
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not save profile changes.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    try {
      const { data } = await api.post('/profiles/me/reset-layout');
      updateUserState(data.user);
      hydrateFromUser(data.user);
      setResetOpen(false);
      showToast('Profile layout reset to default.');
    } catch {
      showToast('Unable to reset layout.', 'error');
    }
  };

  if (!form) return null;

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa flex items-center gap-2">
            <Sparkles className="w-7 h-7 text-dusty" /> Customise Your Dearly Profile
          </h1>
          <p className="text-sm text-muted">
            Choose what appears on <span className="text-dusty">/profile/{user?.username}</span> and drag sections to
            arrange your scrapbook.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={`/profile/${user?.username}`} className="dearly-btn-soft text-xs">
            View Live Profile
          </Link>
          <button type="button" onClick={handlePreview} className="dearly-btn-soft text-xs">
            <Eye className="w-3.5 h-3.5" /> Preview Changes
          </button>
          <button type="button" onClick={() => refreshUser().then(hydrateFromUser)} className="dearly-btn-soft text-xs">
            Cancel Changes
          </button>
          <button type="submit" disabled={saving} className="dearly-btn-primary text-xs">
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />} Save
            Changes
          </button>
        </div>
      </div>

      {/* Cover Photo & Core Details */}
      <section className="dearly-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-xl text-cocoa">Cover Photo, Privacy & Bio</h2>
          <label className="dearly-btn-soft text-xs cursor-pointer">
            <Camera className="w-3.5 h-3.5 text-dusty" /> Upload Cover Photo
            <input type="file" accept="image/*" onChange={handleCoverUpload} className="hidden" />
          </label>
        </div>

        {user?.coverUrl && (
          <img
            src={resolveMediaUrl(user.coverUrl)}
            alt="Profile cover"
            className="w-full h-36 object-cover rounded-2xl border border-roseSoft/40"
          />
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-muted block mb-1">Display Name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="dearly-input"
            />
          </div>
          <div className="rounded-2xl border border-roseSoft/45 bg-cream px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
            <div>
              <p className="text-muted">Account Discoverability</p>
              <p className="font-medium text-cocoa">
                {user?.accountPrivacy === 'private' ? 'Private Account' : 'Public Account'}
              </p>
            </div>
            <Link to="/app/settings" className="text-dusty font-medium hover:underline shrink-0">
              Edit in Account Setting →
            </Link>
          </div>
        </div>

        <div>
          <div className="flex justify-between text-xs text-muted mb-1">
            <span>Biography (optional — leave blank if preferred)</span>
            <span>{form.bio.length}/300</span>
          </div>
          <textarea
            rows={2}
            maxLength={300}
            value={form.bio}
            onChange={(e) => setForm((f) => ({ ...f, bio: e.target.value }))}
            placeholder="Write a little something about yourself..."
            className="dearly-input"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-muted block mb-1">Location (optional)</label>
            <input
              type="text"
              value={form.location}
              onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
              placeholder="Paris, France"
              className="dearly-input"
            />
          </div>
          <div>
            <label className="text-xs text-muted block mb-1">Website (optional)</label>
            <input
              type="url"
              value={form.websiteUrl}
              onChange={(e) => setForm((f) => ({ ...f, websiteUrl: e.target.value }))}
              placeholder="https://..."
              className="dearly-input"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-4 text-xs text-cocoa pt-1">
          {[
            ['location', 'Hide location from visitors'],
            ['website', 'Hide website link'],
            ['socialLinks', 'Hide social links'],
            ['joinedAt', 'Hide join date'],
          ].map(([key, label]) => (
            <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={form.hiddenProfileFields[key]}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    hiddenProfileFields: { ...f.hiddenProfileFields, [key]: e.target.checked },
                  }))
                }
              />
              {label}
            </label>
          ))}
        </div>

        <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-roseSoft/30">
          <div>
            <label className="text-xs text-muted block mb-1.5">Accent Colour</label>
            <div className="flex items-center gap-2">
              {ACCENT_PRESETS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, profileAccentColor: hex }))}
                  style={{ backgroundColor: hex }}
                  className={`w-7 h-7 rounded-full border-2 transition ${
                    form.profileAccentColor === hex ? 'border-cocoa scale-110' : 'border-transparent'
                  }`}
                />
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs text-muted block mb-1.5">Featured Memory Highlight</label>
            <select
              value={form.featuredMemory?.itemId || ''}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  featuredMemory: { ...(f.featuredMemory || {}), itemType: 'memory', itemId: e.target.value || null },
                }))
              }
              className="dearly-input text-xs"
            >
              <option value="">None selected</option>
              {(featureItems.gallery || []).map((m) => (
                <option key={m._id} value={m._id}>
                  {m.title} ({m.visibility})
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Drag-and-Drop Profile Sections */}
      <section className="dearly-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-xl text-cocoa">Profile Section Visibility &amp; Order</h2>
            <p className="text-xs text-muted">
              Hiding a section removes it from your profile without deleting any memories. Changing a section to Public also enables it automatically.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSections((prev) => prev.map((s) => ({ ...s, enabled: true, visibility: 'public' })))}
              className="dearly-btn-soft text-xs"
            >
              Set All Public
            </button>
            <button
              type="button"
              onClick={() => setResetOpen(true)}
              className="dearly-btn-soft text-xs text-rose-600"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Layout
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {sections.map((section, idx) => (
            <div
              key={section.id}
              draggable
              onDragStart={() => setDragIndex(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIndex !== null) moveSection(dragIndex, idx);
                setDragIndex(null);
              }}
              className={`rounded-2xl border p-4 bg-cream/70 transition ${
                dragIndex === idx ? 'opacity-60 border-dusty' : 'border-roseSoft/45'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <GripVertical className="w-4 h-4 text-muted cursor-grab" />
                  <label className="inline-flex items-center gap-2 text-sm font-medium text-cocoa cursor-pointer">
                    <input
                      type="checkbox"
                      checked={section.enabled}
                      onChange={(e) => updateSectionField(idx, { enabled: e.target.checked })}
                    />
                    {section.title || section.type}
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={section.visibility}
                    onChange={(e) => {
                      const nextVis = e.target.value;
                      updateSectionField(idx, {
                        visibility: nextVis,
                        ...(nextVis === 'public' || nextVis === 'followers' ? { enabled: true } : {}),
                      });
                    }}
                    className="dearly-input py-1 px-3 text-xs w-auto"
                  >
                    <option value="public">Public</option>
                    <option value="followers">Followers</option>
                    <option value="only_me">Only Me</option>
                  </select>
                  <select
                    value={section.layout}
                    onChange={(e) => updateSectionField(idx, { layout: e.target.value })}
                    className="dearly-input py-1 px-3 text-xs w-auto"
                  >
                    <option value="grid">Grid</option>
                    <option value="list">List</option>
                    <option value="masonry">Masonry</option>
                    <option value="carousel">Carousel</option>
                  </select>
                  <select
                    value={section.size}
                    onChange={(e) => updateSectionField(idx, { size: e.target.value })}
                    className="dearly-input py-1 px-3 text-xs w-auto"
                  >
                    <option value="full">Full Width</option>
                    <option value="half">Half Width</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => moveSection(idx, idx - 1)}
                    disabled={idx === 0}
                    className="p-1.5 rounded-full border border-roseSoft/40 text-muted hover:text-cocoa disabled:opacity-40"
                    title="Move up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveSection(idx, idx + 1)}
                    disabled={idx === sections.length - 1}
                    className="p-1.5 rounded-full border border-roseSoft/40 text-muted hover:text-cocoa disabled:opacity-40"
                    title="Move down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-2.5 mt-3">
                <input
                  type="text"
                  value={section.title}
                  onChange={(e) => updateSectionField(idx, { title: e.target.value })}
                  placeholder="Custom section title"
                  className="dearly-input text-xs py-1.5"
                />
                <input
                  type="text"
                  value={section.description || ''}
                  onChange={(e) => updateSectionField(idx, { description: e.target.value })}
                  placeholder="Short section description..."
                  className="dearly-input text-xs py-1.5"
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <Modal open={previewOpen} onClose={() => setPreviewOpen(false)} title="Profile Layout Preview">
        {previewData && (
          <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
            <div className="rounded-2xl bg-blush/30 p-4 space-y-1">
              <p className="font-serif text-xl text-cocoa">{previewData.profile.name}</p>
              <p className="text-xs text-dusty">@{previewData.profile.username}</p>
              {previewData.profile.bio && <p className="text-xs text-cocoa/80">{previewData.profile.bio}</p>}
            </div>
            <p className="text-xs font-medium text-muted">
              Active Sections Order ({previewData.sections.length} visible):
            </p>
            <div className="space-y-2">
              {previewData.sections.map((s) => (
                <div key={s.id} className="rounded-xl border border-roseSoft/40 p-3 flex justify-between text-xs">
                  <span className="font-medium text-cocoa">{s.title}</span>
                  <span className="text-muted">
                    {s.layout} · {s.size} · {s.items.length} items
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>

      <Modal open={resetOpen} onClose={() => setResetOpen(false)} title="Reset Profile Layout?">
        <div className="space-y-4">
          <p className="text-sm text-cocoa/85">
            This restores all profile sections to their original scrapbook order without deleting any memories.
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setResetOpen(false)} className="dearly-btn-soft">
              Cancel
            </button>
            <button type="button" onClick={handleReset} className="dearly-btn-primary">
              Reset Layout
            </button>
          </div>
        </div>
      </Modal>
    </form>
  );
}
