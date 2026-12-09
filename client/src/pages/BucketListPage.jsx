import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Award, CheckCircle2, Loader2, PenLine, Plus, Sparkles, Trash2 } from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingState, Modal } from '../components/UI';

const EMPTY_GOAL = {
  title: '',
  description: '',
  category: 'Travel & Adventure',
  priority: 'Soon',
  targetDate: '',
  progress: 0,
  reflection: '',
};

export default function BucketListPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [stats, setStats] = useState(null);
  const [tab, setTab] = useState('active'); // active | completed
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_GOAL);
  const [photoFile, setPhotoFile] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/bucket-list', {
        params: { completed: tab === 'completed' ? 'true' : 'false' },
      });
      setItems(data.items || []);
      setStats(data.stats || null);
    } catch {
      showToast('Failed to load bucket list.', 'error');
    } finally {
      setLoading(false);
    }
  }, [tab, showToast]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_GOAL);
    setPhotoFile(null);
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item._id);
    setForm({
      title: item.title,
      description: item.description || '',
      category: item.category || 'Travel & Adventure',
      priority: item.priority || 'Soon',
      targetDate: item.targetDate ? item.targetDate.slice(0, 10) : '',
      progress: item.progress || 0,
      reflection: item.reflection || '',
    });
    setPhotoFile(null);
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, String(v ?? '')));
      if (photoFile) fd.append('photo', photoFile);

      if (editingId) {
        await api.put(`/bucket-list/${editingId}`, fd);
        showToast('Dream goal updated ♡');
      } else {
        await api.post('/bucket-list', fd);
        showToast('Added to your Bucket List ♡');
      }
      setModalOpen(false);
      loadItems();
    } catch {
      showToast('Could not save goal.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleComplete = async (item) => {
    await api.put(`/bucket-list/${item._id}`, { isCompleted: !item.isCompleted });
    showToast(item.isCompleted ? 'Moved back to active goals.' : 'Dream achieved & moved to Achievements Archive! ✨');
    loadItems();
  };

  const handleDelete = async (id) => {
    await api.delete(`/bucket-list/${id}`);
    showToast('Moved to Recycle Bin.');
    loadItems();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa">Bucket List & Dreams</h1>
          <p className="text-sm text-muted">Keep your big wishes, tiny adventures, and achieved dreams in one place.</p>
        </div>
        <button type="button" onClick={openAdd} className="dearly-btn-primary">
          <Plus className="w-4 h-4" /> Add Dream Goal
        </button>
      </div>

      {stats && (
        <div className="grid grid-cols-3 gap-4">
          <div className="dearly-card p-4">
            <p className="text-xs text-muted">Active Dreams</p>
            <p className="font-serif text-2xl text-cocoa mt-1">{stats.activeCount}</p>
          </div>
          <div className="dearly-card p-4">
            <p className="text-xs text-muted">Achieved</p>
            <p className="font-serif text-2xl text-cocoa mt-1">{stats.completedCount}</p>
          </div>
          <div className="dearly-card p-4">
            <p className="text-xs text-muted">Completion Rate</p>
            <p className="font-serif text-2xl text-cocoa mt-1">
              {stats.total ? Math.round((stats.completedCount / stats.total) * 100) : 0}%
            </p>
          </div>
        </div>
      )}

      <div className="flex gap-2">
        {[
          { id: 'active', label: 'Bucket List Goals' },
          { id: 'completed', label: 'Achievements Archive' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-full text-xs border transition ${
              tab === t.id ? 'bg-dusty text-cream border-dusty' : 'bg-white border-roseSoft/50 text-cocoa'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState label="Gathering your dreams..." />
      ) : items.length === 0 ? (
        <EmptyState
          title={tab === 'active' ? 'No bucket list goals yet' : 'No completed achievements yet'}
          description="Write down places to see, skills to learn, and dreams you want to celebrate someday."
          actionLabel="Add First Goal"
          onAction={openAdd}
        />
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((item) => (
            <div key={item._id} className="dearly-card overflow-hidden flex flex-col justify-between">
              {item.photoUrl && (
                <img src={resolveMediaUrl(item.photoUrl)} alt={item.title} className="h-40 w-full object-cover" />
              )}
              <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-blush/65 text-[11px] text-cocoa">
                      {item.category}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-lavender/65 text-[11px] text-cocoa">
                      {item.isCompleted ? <span className="inline-flex items-center gap-1"><Award className="w-3 h-3" /> Achieved</span> : item.priority}
                    </span>
                  </div>
                  <h3 className="font-serif text-xl text-cocoa">{item.title}</h3>
                  {item.description && <p className="text-xs text-cocoa/80">{item.description}</p>}
                  {item.targetDate && !item.isCompleted && (
                    <p className="text-[11px] text-muted">Target: {format(new Date(item.targetDate), 'MMM d, yyyy')}</p>
                  )}
                  {item.completedAt && (
                    <p className="text-[11px] text-dusty">Achieved {format(new Date(item.completedAt), 'MMM d, yyyy')}</p>
                  )}
                  {!item.isCompleted && (
                    <div className="space-y-1 pt-1">
                      <div className="flex justify-between text-[11px] text-muted">
                        <span>Progress</span>
                        <span>{item.progress}%</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-blush/50 overflow-hidden">
                        <div className="h-full bg-dusty rounded-full" style={{ width: `${item.progress}%` }} />
                      </div>
                    </div>
                  )}
                  {item.reflection && (
                    <p className="font-editorial italic text-sm text-cocoa bg-cream p-2.5 rounded-xl border border-roseSoft/30">
                      “{item.reflection}”
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-roseSoft/25">
                  <button
                    type="button"
                    onClick={() => toggleComplete(item)}
                    className="text-xs text-dusty hover:underline flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {item.isCompleted ? 'Reopen' : 'Mark Achieved'}
                  </button>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => openEdit(item)} className="dearly-btn-soft text-xs py-1.5">
                      <PenLine className="w-3.5 h-3.5" />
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
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Dream Goal' : 'Add Bucket List Goal'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Goal title (e.g. Watch cherry blossoms in Kyoto)"
            className="dearly-input"
          />
          <div className="grid sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              placeholder="Category"
              className="dearly-input"
            />
            <select
              value={form.priority}
              onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
              className="dearly-input"
            >
              <option value="Dreamy">Dreamy</option>
              <option value="Soon">Soon</option>
              <option value="Someday">Someday</option>
            </select>
            <input
              type="date"
              value={form.targetDate}
              onChange={(e) => setForm((f) => ({ ...f, targetDate: e.target.value }))}
              className="dearly-input"
            />
          </div>
          <div>
            <label className="text-xs text-muted block mb-1">Progress ({form.progress}%)</label>
            <input
              type="range"
              min="0"
              max="100"
              value={form.progress}
              onChange={(e) => setForm((f) => ({ ...f, progress: Number(e.target.value) }))}
              className="w-full accent-dusty"
            />
          </div>
          <textarea
            rows={2}
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            placeholder="Details..."
            className="dearly-input"
          />
          <textarea
            rows={2}
            value={form.reflection}
            onChange={(e) => setForm((f) => ({ ...f, reflection: e.target.value }))}
            placeholder="Personal reflection..."
            className="dearly-input"
          />
          <label className="dearly-input flex items-center cursor-pointer text-muted">
            <span className="truncate">{photoFile ? photoFile.name : 'Optional inspiration photo'}</span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
              className="hidden"
            />
          </label>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setModalOpen(false)} className="dearly-btn-soft">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="dearly-btn-primary">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Sparkles className="w-4 h-4" /> Save Goal</>}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
