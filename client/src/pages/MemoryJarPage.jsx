import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import { AnimatePresence, motion } from 'framer-motion';
import { Calendar, Heart, Loader2, PenLine, Plus, Sparkles, Trash2 } from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingState, Modal } from '../components/UI';

const JAR_CATEGORIES = [
  'Smile',
  'Special Conversation',
  'Favorite Meal',
  'Sunset',
  'Achievement',
  'Happy Moment',
  'Custom',
];

const PAPER_COLOR = {
  blush: 'bg-blush/75 border-roseSoft',
  lavender: 'bg-lavender/80 border-lavender',
  ivory: 'bg-ivory border-roseSoft/70',
  sage: 'bg-sage/80 border-sage',
};

export default function MemoryJarPage() {
  const { showToast } = useToast();
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ year: '', month: '', category: '' });

  const [pickedNote, setPickedNote] = useState(null);
  const [picking, setPicking] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    note: '',
    memoryDate: format(new Date(), 'yyyy-MM-dd'),
    category: 'Happy Moment',
    tags: '',
    paperColor: 'blush',
  });
  const [photoFile, setPhotoFile] = useState(null);

  const loadNotes = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/memory-jar', {
        params: {
          year: filters.year || undefined,
          month: filters.month || undefined,
          category: filters.category || undefined,
        },
      });
      setNotes(data.notes || []);
    } catch {
      showToast('Could not open your Memory Jar.', 'error');
    } finally {
      setLoading(false);
    }
  }, [filters, showToast]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const handlePickRandom = async () => {
    setPicking(true);
    try {
      const { data } = await api.get('/memory-jar/random', {
        params: {
          year: filters.year || undefined,
          month: filters.month || undefined,
          category: filters.category || undefined,
        },
      });
      if (!data.note) {
        showToast('Add a few folded notes to your jar first ♡', 'info');
      } else {
        setPickedNote(data.note);
      }
    } catch {
      showToast('Could not pick a memory right now.', 'error');
    } finally {
      setPicking(false);
    }
  };

  const openAdd = () => {
    setEditingId(null);
    setForm({
      note: '',
      memoryDate: format(new Date(), 'yyyy-MM-dd'),
      category: 'Happy Moment',
      tags: '',
      paperColor: 'blush',
    });
    setPhotoFile(null);
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item._id);
    setForm({
      note: item.note,
      memoryDate: item.memoryDate ? item.memoryDate.slice(0, 10) : format(new Date(), 'yyyy-MM-dd'),
      category: item.category || 'Happy Moment',
      tags: (item.tags || []).join(', '),
      paperColor: item.paperColor || 'blush',
    });
    setPhotoFile(null);
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (photoFile) fd.append('photo', photoFile);

      if (editingId) {
        await api.put(`/memory-jar/${editingId}`, fd);
        showToast('Jar note updated ♡');
      } else {
        await api.post('/memory-jar', fd);
        showToast('Folded & tucked into your Memory Jar ♡');
      }
      setModalOpen(false);
      loadNotes();
    } catch (err) {
      showToast(err.response?.data?.message || 'Unable to save note.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/memory-jar/${id}`);
      showToast('Moved to Recycle Bin.');
      if (pickedNote?._id === id) setPickedNote(null);
      loadNotes();
    } catch {
      showToast('Could not delete note.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa">Virtual Memory Jar</h1>
          <p className="text-sm text-muted">
            Collect tiny happy moments—sunsets, warm coffees, kind words—and unfold one whenever you need a smile.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" onClick={handlePickRandom} disabled={picking} className="dearly-btn-soft">
            {picking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-dusty" />}
            Pick a random memory ♡
          </button>
          <button type="button" onClick={openAdd} className="dearly-btn-primary">
            <Plus className="w-4 h-4" /> Drop a Memory Note
          </button>
        </div>
      </div>

      {/* Virtual Jar Visual + Filters */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 dearly-card p-6 text-center space-y-5 bg-gradient-to-b from-cream via-blush/25 to-lavender/30">
          <div className="relative mx-auto w-56 h-72 flex flex-col items-center justify-end">
            {/* Lid */}
            <div className="w-36 h-6 rounded-t-xl bg-gradient-to-r from-roseSoft via-dusty/70 to-roseSoft border border-dusty/40 shadow-sm z-10" />
            <div className="w-32 h-3 bg-cream/90 border-x border-roseSoft/60 z-10" />
            {/* Glass Jar Body */}
            <div className="w-52 h-56 rounded-[2.25rem] border-2 border-roseSoft/70 bg-white/55 backdrop-blur-md shadow-soft p-4 flex flex-wrap-reverse content-start justify-center gap-2 overflow-hidden relative">
              {notes.length === 0 ? (
                <p className="text-xs text-muted my-auto">Your jar is waiting for its first note ♡</p>
              ) : (
                notes.slice(0, 18).map((n, idx) => (
                  <motion.button
                    key={n._id}
                    type="button"
                    whileHover={{ scale: 1.12, rotate: 0 }}
                    onClick={() => setPickedNote(n)}
                    style={{ rotate: `${((idx % 5) - 2) * 7}deg` }}
                    className={`w-10 h-7 rounded-md border shadow-sm cursor-pointer ${
                      PAPER_COLOR[n.paperColor] || PAPER_COLOR.blush
                    }`}
                    title={n.category}
                  />
                ))
              )}
            </div>
          </div>

          <div>
            <p className="font-serif text-2xl text-cocoa">{notes.length} Folded Moments</p>
            <p className="text-xs text-muted mt-1">Click any folded paper or pick a random memory above.</p>
          </div>

          <div className="grid grid-cols-3 gap-2 text-left">
            <select
              value={filters.category}
              onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
              className="dearly-input text-xs py-2"
            >
              <option value="">All Moods</option>
              {JAR_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="number"
              placeholder="Year"
              value={filters.year}
              onChange={(e) => setFilters((f) => ({ ...f, year: e.target.value }))}
              className="dearly-input text-xs py-2"
            />
            <select
              value={filters.month}
              onChange={(e) => setFilters((f) => ({ ...f, month: e.target.value }))}
              className="dearly-input text-xs py-2"
            >
              <option value="">All Months</option>
              {Array.from({ length: 12 }).map((_, i) => (
                <option key={i + 1} value={i + 1}>
                  {format(new Date(2026, i, 1), 'MMM')}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Notes List */}
        <div className="lg:col-span-7">
          {loading ? (
            <LoadingState label="Shaking your memory jar gently..." />
          ) : notes.length === 0 ? (
            <EmptyState
              title="No jar notes yet"
              description="Write down small happy moments—like a sunny walk, a kind text, or a favorite meal."
              actionLabel="Add First Memory Note"
              onAction={openAdd}
            />
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {notes.map((n) => (
                <div
                  key={n._id}
                  onClick={() => setPickedNote(n)}
                  className={`rounded-3xl p-5 border cursor-pointer hover:-translate-y-0.5 transition space-y-2.5 ${
                    PAPER_COLOR[n.paperColor] || PAPER_COLOR.blush
                  }`}
                >
                  <div className="flex items-center justify-between text-xs text-cocoa/75">
                    <span className="font-medium">{n.category}</span>
                    <span>{format(new Date(n.memoryDate), 'MMM d, yyyy')}</span>
                  </div>
                  <p className="font-editorial text-lg text-cocoa leading-snug line-clamp-3">{n.note}</p>
                  {n.photoUrl && (
                    <img
                      src={resolveMediaUrl(n.photoUrl)}
                      alt="Jar snapshot"
                      className="h-28 w-full object-cover rounded-xl"
                      loading="lazy"
                    />
                  )}
                  <div className="flex items-center justify-between pt-1">
                    <div className="flex flex-wrap gap-1">
                      {(n.tags || []).slice(0, 3).map((t) => (
                        <span key={t} className="text-[10px] px-2 py-0.5 rounded-full bg-white/70 text-cocoa">
                          #{t}
                        </span>
                      ))}
                    </div>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEdit(n);
                        }}
                        className="p-1.5 text-cocoa/70 hover:text-cocoa"
                      >
                        <PenLine className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(n._id);
                        }}
                        className="p-1.5 text-cocoa/70 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Picked Random Memory Animated Unfold Modal */}
      <AnimatePresence>
        {pickedNote && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPickedNote(null)}
              className="fixed inset-0 bg-cocoa/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.82, rotate: -4, y: 24 }}
              animate={{ opacity: 1, scale: 1, rotate: 0, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 12 }}
              transition={{ type: 'spring', damping: 20, stiffness: 260 }}
              className="relative z-10 max-w-md w-full rounded-3xl bg-cream border-2 border-roseSoft p-7 shadow-soft text-center space-y-4"
            >
              <Heart className="w-7 h-7 text-dusty fill-blush mx-auto" />
              <p className="text-xs uppercase tracking-widest text-dusty font-semibold">{pickedNote.category}</p>
              <p className="font-editorial italic text-2xl text-cocoa leading-relaxed">“{pickedNote.note}”</p>
              {pickedNote.photoUrl && (
                <img
                  src={resolveMediaUrl(pickedNote.photoUrl)}
                  alt="Jar memory"
                  className="max-h-56 mx-auto rounded-2xl object-cover border border-roseSoft/50"
                />
              )}
              <p className="text-xs text-muted flex items-center justify-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-dusty" />
                {format(new Date(pickedNote.memoryDate), 'EEEE, MMMM d, yyyy')}
              </p>
              <div className="flex justify-center gap-3 pt-2">
                <button type="button" onClick={handlePickRandom} className="dearly-btn-soft text-xs">
                  <Sparkles className="w-3.5 h-3.5 text-dusty" /> Pick Another
                </button>
                <button type="button" onClick={() => setPickedNote(null)} className="dearly-btn-primary text-xs">
                  Fold Back Away
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Add/Edit Note Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Memory Jar Note' : 'Fold a New Memory'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <textarea
            rows={4}
            required
            value={form.note}
            onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
            placeholder="What made you smile today?"
            className="dearly-input stationery-lined"
          />
          <div className="grid sm:grid-cols-2 gap-3">
            <select
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              className="dearly-input"
            >
              {JAR_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={form.memoryDate}
              onChange={(e) => setForm((f) => ({ ...f, memoryDate: e.target.value }))}
              className="dearly-input"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={form.tags}
              onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
              placeholder="Tags (coffee, sunset, friends)"
              className="dearly-input"
            />
            <select
              value={form.paperColor}
              onChange={(e) => setForm((f) => ({ ...f, paperColor: e.target.value }))}
              className="dearly-input"
            >
              <option value="blush">Blush Paper</option>
              <option value="lavender">Lavender Paper</option>
              <option value="ivory">Cream Ivory Paper</option>
              <option value="sage">Sage Paper</option>
            </select>
          </div>
          <label className="dearly-input flex items-center cursor-pointer text-muted">
            <span className="truncate">{photoFile ? photoFile.name : 'Optional photograph'}</span>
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
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Note'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
