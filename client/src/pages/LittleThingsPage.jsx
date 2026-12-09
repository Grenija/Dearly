import { useCallback, useEffect, useState } from 'react';
import { Heart, Loader2, MapPin, PenLine, Plus, Search, Trash2 } from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingState, Modal } from '../components/UI';

const DEFAULT_CATEGORIES = [
  'Favorite Outfits',
  'Cafés',
  'Flowers',
  'Foods',
  'Places',
  'Perfumes',
  'Songs',
  'Quotes',
  'Books',
  'Movies',
  'Recommendations',
];

export default function LittleThingsPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [activeCat, setActiveCat] = useState('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category: 'Cafés',
    notes: '',
    location: '',
    tags: '',
    imageUrl: '',
  });
  const [imageFile, setImageFile] = useState(null);

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/favorites', {
        params: { category: activeCat || undefined, q: q || undefined },
      });
      setItems(data.items || []);
      const merged = Array.from(new Set([...DEFAULT_CATEGORIES, ...(data.categories || [])]));
      setCategories(merged);
    } catch {
      showToast('Failed to load collection.', 'error');
    } finally {
      setLoading(false);
    }
  }, [activeCat, q, showToast]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const openAdd = () => {
    setEditingId(null);
    setForm({
      title: '',
      category: activeCat || 'Cafés',
      notes: '',
      location: '',
      tags: '',
      imageUrl: '',
    });
    setImageFile(null);
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item._id);
    setForm({
      title: item.title,
      category: item.category,
      notes: item.notes || '',
      location: item.location || '',
      tags: (item.tags || []).join(', '),
      imageUrl: item.imageUrl || '',
    });
    setImageFile(null);
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (imageFile) fd.append('image', imageFile);

      if (editingId) {
        await api.put(`/favorites/${editingId}`, fd);
        showToast('Updated ♡');
      } else {
        await api.post('/favorites', fd);
        showToast('Saved to Little Things I Love ♡');
      }
      setModalOpen(false);
      loadItems();
    } catch {
      showToast('Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    await api.delete(`/favorites/${id}`);
    showToast('Removed.');
    loadItems();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa">Little Things I Love</h1>
          <p className="text-sm text-muted">
            Preserve your favorite cafés, perfumes, flowers, outfits, comfort foods, quotes, and recommendations.
          </p>
        </div>
        <button type="button" onClick={openAdd} className="dearly-btn-primary">
          <Plus className="w-4 h-4" /> Add Favorite Thing
        </button>
      </div>

      {/* Category Pills + Search */}
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveCat('')}
            className={`px-3.5 py-1.5 rounded-full text-xs border transition ${
              !activeCat ? 'bg-dusty text-cream border-dusty' : 'bg-white border-roseSoft/50 text-cocoa'
            }`}
          >
            All
          </button>
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setActiveCat(c)}
              className={`px-3.5 py-1.5 rounded-full text-xs border transition ${
                activeCat === c ? 'bg-dusty text-cream border-dusty' : 'bg-white border-roseSoft/50 text-cocoa'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="relative max-w-sm">
          <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search favorites, notes, tags..."
            className="dearly-input pl-10"
          />
        </div>
      </div>

      {loading ? (
        <LoadingState label="Opening your favorite things..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="Curate the little things you adore"
          description="Save your signature perfume, favorite matcha spot, floral bouquets, or cozy outfit inspiration."
          actionLabel="Add Favorite"
          onAction={openAdd}
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((item) => (
            <div key={item._id} className="dearly-card overflow-hidden flex flex-col justify-between">
              {item.imageUrl && (
                <img
                  src={resolveMediaUrl(item.imageUrl)}
                  alt={item.title}
                  className="h-44 w-full object-cover"
                  loading="lazy"
                />
              )}
              <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-full bg-blush/65 text-[11px] text-cocoa">
                      {item.category}
                    </span>
                    <Heart className="w-4 h-4 text-dusty fill-blush" />
                  </div>
                  <h3 className="font-serif text-xl text-cocoa">{item.title}</h3>
                  {item.notes && <p className="text-sm text-cocoa/80">{item.notes}</p>}
                  {item.location && (
                    <p className="text-xs text-muted flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-dusty" /> {item.location}
                    </p>
                  )}
                  {item.tags?.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {item.tags.map((t) => (
                        <span key={t} className="px-2 py-0.5 rounded-full bg-lavender/60 text-[10px] text-cocoa">
                          #{t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-roseSoft/25">
                  <button type="button" onClick={() => openEdit(item)} className="dearly-btn-soft text-xs py-1.5">
                    <PenLine className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item._id)}
                    className="dearly-btn-soft text-xs py-1.5 text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Favorite Thing' : 'Add to Little Things I Love'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Name (e.g. Jo Malone Peony & Blush Suede)"
            className="dearly-input"
          />
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="text"
              list="dearly-fav-cats"
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              placeholder="Category (or type custom)"
              className="dearly-input"
            />
            <datalist id="dearly-fav-cats">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            <input
              type="text"
              value={form.location}
              onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
              placeholder="Location / Shop (optional)"
              className="dearly-input"
            />
          </div>
          <textarea
            rows={3}
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            placeholder="Why you love it..."
            className="dearly-input"
          />
          <input
            type="text"
            value={form.tags}
            onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
            placeholder="Tags (floral, cozy, weekend)"
            className="dearly-input"
          />
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={form.imageUrl}
              onChange={(e) => setForm((f) => ({ ...f, imageUrl: e.target.value }))}
              placeholder="Image URL (optional)"
              className="dearly-input"
            />
            <label className="dearly-input flex items-center cursor-pointer text-muted">
              <span className="truncate">{imageFile ? imageFile.name : 'Or upload photo'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setModalOpen(false)} className="dearly-btn-soft">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="dearly-btn-primary">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
