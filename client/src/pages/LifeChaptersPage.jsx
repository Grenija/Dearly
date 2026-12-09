import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  BookOpen,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  PenLine,
  Plus,
  Quote,
  Sparkles,
  Trash2,
} from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingState, Modal } from '../components/UI';

const CHAPTER_PRESETS = [
  'My School Era',
  'University Era',
  'My First Job',
  'My Travel Era',
  'Learning to Love Myself',
  'My 2026 Chapter',
];

export default function LifeChaptersPage() {
  const { showToast } = useToast();
  const [chapters, setChapters] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showArchived, setShowArchived] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const [options, setOptions] = useState({
    entries: [],
    albums: [],
    memories: [],
    milestones: [],
    books: [],
    media: [],
  });

  const [form, setForm] = useState({
    title: '',
    description: '',
    startDate: '',
    endDate: '',
    achievements: '',
    favoriteQuotes: '',
    closingReflection: '',
    journalEntries: [],
    albums: [],
    milestones: [],
    books: [],
    mediaItems: [],
  });
  const [coverFile, setCoverFile] = useState(null);

  const loadChapters = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/chapters', { params: { archived: showArchived ? 'true' : 'false' } });
      const list = data.chapters || [];
      setChapters(list);
      if (list.length > 0 && (!selected || !list.some((c) => c._id === selected._id))) {
        setSelected(list[0]);
      } else if (list.length === 0) {
        setSelected(null);
      }
    } catch {
      showToast('Failed to load Life Chapters.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showArchived, selected, showToast]);

  const loadLinkOptions = async () => {
    try {
      const [j, a, m, ms, b, mv] = await Promise.all([
        api.get('/journal', { params: { limit: 30 } }),
        api.get('/memories/albums'),
        api.get('/memories', { params: { limit: 30 } }),
        api.get('/milestones'),
        api.get('/books', { params: { limit: 30 } }),
        api.get('/media', { params: { limit: 30 } }),
      ]);
      setOptions({
        entries: j.data.entries || [],
        albums: a.data.albums || [],
        memories: m.data.memories || [],
        milestones: ms.data.milestones || [],
        books: b.data.books || [],
        media: mv.data.items || [],
      });
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadChapters();
  }, [loadChapters]);

  const openCreate = () => {
    loadLinkOptions();
    setEditingId(null);
    setForm({
      title: '',
      description: '',
      startDate: '',
      endDate: '',
      achievements: '',
      favoriteQuotes: '',
      closingReflection: '',
      journalEntries: [],
      albums: [],
      milestones: [],
      books: [],
      mediaItems: [],
    });
    setCoverFile(null);
    setModalOpen(true);
  };

  const openEdit = (ch) => {
    loadLinkOptions();
    setEditingId(ch._id);
    setForm({
      title: ch.title || '',
      description: ch.description || '',
      startDate: ch.startDate ? ch.startDate.slice(0, 10) : '',
      endDate: ch.endDate ? ch.endDate.slice(0, 10) : '',
      achievements: (ch.achievements || []).join('\n'),
      favoriteQuotes: (ch.favoriteQuotes || []).join('\n'),
      closingReflection: ch.closingReflection || '',
      journalEntries: (ch.journalEntries || []).map((x) => x._id || x),
      albums: (ch.albums || []).map((x) => x._id || x),
      milestones: (ch.milestones || []).map((x) => x._id || x),
      books: (ch.books || []).map((x) => x._id || x),
      mediaItems: (ch.mediaItems || []).map((x) => x._id || x),
    });
    setCoverFile(null);
    setModalOpen(true);
  };

  const toggleIdInForm = (field, id) => {
    setForm((prev) => {
      const exists = prev[field].includes(id);
      return {
        ...prev,
        [field]: exists ? prev[field].filter((x) => x !== id) : [...prev[field], id],
      };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('description', form.description);
      fd.append('startDate', form.startDate);
      fd.append('endDate', form.endDate);
      fd.append('achievements', form.achievements);
      fd.append('favoriteQuotes', form.favoriteQuotes);
      fd.append('closingReflection', form.closingReflection);
      fd.append('journalEntries', JSON.stringify(form.journalEntries));
      fd.append('albums', JSON.stringify(form.albums));
      fd.append('milestones', JSON.stringify(form.milestones));
      fd.append('books', JSON.stringify(form.books));
      fd.append('mediaItems', JSON.stringify(form.mediaItems));
      if (coverFile) fd.append('cover', coverFile);

      if (editingId) {
        await api.put(`/chapters/${editingId}`, fd);
        showToast('Life Chapter updated ♡');
      } else {
        const res = await api.post('/chapters', fd);
        setSelected(res.data.chapter);
        showToast('New Life Chapter created ♡');
      }
      setModalOpen(false);
      loadChapters();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not save chapter.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const moveChapter = async (idx, dir) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= chapters.length) return;
    const copy = [...chapters];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    setChapters(copy);
    await api.put('/chapters/reorder', { orderedIds: copy.map((c) => c._id) }).catch(() => null);
  };

  const toggleArchive = async (ch) => {
    await api.put(`/chapters/${ch._id}`, { isArchived: !ch.isArchived });
    showToast(ch.isArchived ? 'Chapter restored.' : 'Chapter archived.');
    loadChapters();
  };

  const handleDelete = async (id) => {
    await api.delete(`/chapters/${id}`);
    showToast('Chapter moved to Recycle Bin.');
    loadChapters();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa">Life Chapters</h1>
          <p className="text-sm text-muted">
            Organize your life into meaningful eras—university, travel seasons, growth chapters, and new beginnings.
          </p>
        </div>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => setShowArchived((s) => !s)}
            className="dearly-btn-soft"
          >
            <Archive className="w-4 h-4 text-dusty" /> {showArchived ? 'Active Chapters' : 'Archived'}
          </button>
          <button type="button" onClick={openCreate} className="dearly-btn-primary">
            <Plus className="w-4 h-4" /> New Life Chapter
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Opening your life chapters..." />
      ) : chapters.length === 0 ? (
        <EmptyState
          title={showArchived ? 'No archived chapters' : 'Begin your first Life Chapter'}
          description="Group journal entries, albums, books, films, and milestones under eras like 'University Era' or 'My Travel Era'."
          actionLabel="Create Chapter"
          onAction={openCreate}
        />
      ) : (
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Chapter Timeline Spine */}
          <div className="lg:col-span-4 space-y-3 border-l-2 border-roseSoft/60 pl-4 ml-2">
            {chapters.map((ch, idx) => (
              <div
                key={ch._id}
                onClick={() => setSelected(ch)}
                className={`dearly-card p-4 cursor-pointer relative transition ${
                  selected?._id === ch._id ? 'ring-2 ring-dusty bg-white' : 'hover:bg-white/90'
                }`}
              >
                <span className="w-3 h-3 rounded-full bg-dusty absolute -left-[23px] top-6 ring-4 ring-cream" />
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-serif text-lg text-cocoa">{ch.title}</h3>
                    <p className="text-xs text-muted">
                      {ch.startDate ? format(new Date(ch.startDate), 'MMM yyyy') : 'Timeless'}
                      {ch.endDate ? ` — ${format(new Date(ch.endDate), 'MMM yyyy')}` : ' — Present'}
                    </p>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveChapter(idx, -1);
                      }}
                      disabled={idx === 0}
                      className="p-1 text-muted hover:text-cocoa disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveChapter(idx, 1);
                      }}
                      disabled={idx === chapters.length - 1}
                      className="p-1 text-muted hover:text-cocoa disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Selected Chapter Story */}
          <div className="lg:col-span-8">
            {selected && (
              <div className="dearly-card p-6 sm:p-8 space-y-6">
                {selected.coverUrl && (
                  <img
                    src={resolveMediaUrl(selected.coverUrl)}
                    alt={selected.title}
                    className="h-52 w-full object-cover rounded-2xl border border-roseSoft/40"
                  />
                )}
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <span className="text-xs uppercase tracking-widest text-dusty font-semibold flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5" /> Life Chapter
                    </span>
                    <h2 className="font-serif text-3xl text-cocoa mt-1">{selected.title}</h2>
                    {selected.description && <p className="text-sm text-muted mt-1">{selected.description}</p>}
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => openEdit(selected)} className="dearly-btn-soft text-xs">
                      <PenLine className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button type="button" onClick={() => toggleArchive(selected)} className="dearly-btn-soft text-xs">
                      <Archive className="w-3.5 h-3.5" /> {selected.isArchived ? 'Restore' : 'Archive'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(selected._id)}
                      className="dearly-btn-soft text-xs text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Linked Collections */}
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="rounded-2xl bg-cream border border-roseSoft/35 p-4 space-y-2">
                    <p className="text-xs font-semibold text-dusty flex items-center gap-1.5">
                      <PenLine className="w-3.5 h-3.5" /> Journal Entries ({selected.journalEntries?.length || 0})
                    </p>
                    {(selected.journalEntries || []).map((j) => (
                      <p key={j._id} className="text-sm text-cocoa">
                        • {j.title}
                      </p>
                    ))}
                  </div>
                  <div className="rounded-2xl bg-cream border border-roseSoft/35 p-4 space-y-2">
                    <p className="text-xs font-semibold text-dusty flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5" /> Photo Albums ({selected.albums?.length || 0})
                    </p>
                    {(selected.albums || []).map((a) => (
                      <p key={a._id} className="text-sm text-cocoa">
                        • {a.title}
                      </p>
                    ))}
                  </div>
                  <div className="rounded-2xl bg-cream border border-roseSoft/35 p-4 space-y-2">
                    <p className="text-xs font-semibold text-dusty flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" /> Milestones ({selected.milestones?.length || 0})
                    </p>
                    {(selected.milestones || []).map((m) => (
                      <p key={m._id} className="text-sm text-cocoa">
                        • {m.title}
                      </p>
                    ))}
                  </div>
                  <div className="rounded-2xl bg-cream border border-roseSoft/35 p-4 space-y-2">
                    <p className="text-xs font-semibold text-dusty flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5" /> Books & <Film className="w-3.5 h-3.5" /> Media (
                      {(selected.books?.length || 0) + (selected.mediaItems?.length || 0)})
                    </p>
                    {(selected.books || []).map((b) => (
                      <p key={b._id} className="text-sm text-cocoa">
                        📖 {b.title}
                      </p>
                    ))}
                    {(selected.mediaItems || []).map((m) => (
                      <p key={m._id} className="text-sm text-cocoa">
                        🎬 {m.title}
                      </p>
                    ))}
                  </div>
                </div>

                {selected.achievements?.length > 0 && (
                  <div className="rounded-2xl bg-sage/35 border border-sage p-4 space-y-1.5">
                    <p className="text-xs font-semibold text-cocoa uppercase tracking-wider">Personal Achievements</p>
                    {selected.achievements.map((a, i) => (
                      <p key={i} className="text-sm text-cocoa">
                        ♡ {a}
                      </p>
                    ))}
                  </div>
                )}

                {selected.favoriteQuotes?.length > 0 && (
                  <div className="rounded-2xl bg-lavender/40 border border-lavender p-4 space-y-1.5">
                    <p className="text-xs font-semibold text-cocoa uppercase tracking-wider flex items-center gap-1">
                      <Quote className="w-3.5 h-3.5 text-dusty" /> Favorite Quotes
                    </p>
                    {selected.favoriteQuotes.map((q, i) => (
                      <p key={i} className="font-editorial italic text-lg text-cocoa">
                        “{q}”
                      </p>
                    ))}
                  </div>
                )}

                {selected.closingReflection && (
                  <div className="rounded-2xl bg-blush/30 border border-roseSoft/40 p-5">
                    <p className="text-xs uppercase tracking-wider text-dusty font-semibold mb-1">Closing Reflection</p>
                    <p className="font-editorial italic text-lg text-cocoa">{selected.closingReflection}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create/Edit Chapter Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Life Chapter' : 'Create Life Chapter'}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {CHAPTER_PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setForm((f) => ({ ...f, title: p }))}
                className="px-3 py-1 rounded-full text-xs bg-white border border-roseSoft/50 text-cocoa hover:bg-blush/35"
              >
                {p}
              </button>
            ))}
          </div>
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Chapter Title"
            className="dearly-input font-serif text-lg"
          />
          <textarea
            rows={2}
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            placeholder="What defined this season of life?"
            className="dearly-input"
          />
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-muted block mb-1">Start Date</label>
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
                className="dearly-input"
              />
            </div>
            <div>
              <label className="text-xs text-muted block mb-1">End Date</label>
              <input
                type="date"
                value={form.endDate}
                onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
                className="dearly-input"
              />
            </div>
            <div>
              <label className="text-xs text-muted block mb-1">Cover Photo</label>
              <label className="dearly-input flex items-center cursor-pointer text-muted">
                <span className="truncate">{coverFile ? coverFile.name : 'Choose cover'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Link existing items */}
          <div className="grid sm:grid-cols-2 gap-3 max-h-48 overflow-y-auto pr-1">
            <div className="rounded-2xl bg-cream p-3 border border-roseSoft/35 space-y-1.5">
              <p className="text-xs font-medium text-dusty">Link Journal Entries</p>
              {options.entries.map((e) => (
                <label key={e._id} className="flex items-center gap-2 text-xs text-cocoa cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.journalEntries.includes(e._id)}
                    onChange={() => toggleIdInForm('journalEntries', e._id)}
                  />
                  <span className="truncate">{e.title}</span>
                </label>
              ))}
            </div>
            <div className="rounded-2xl bg-cream p-3 border border-roseSoft/35 space-y-1.5">
              <p className="text-xs font-medium text-dusty">Link Albums & Milestones</p>
              {options.albums.map((a) => (
                <label key={a._id} className="flex items-center gap-2 text-xs text-cocoa cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.albums.includes(a._id)}
                    onChange={() => toggleIdInForm('albums', a._id)}
                  />
                  <span className="truncate">Album: {a.title}</span>
                </label>
              ))}
              {options.milestones.map((ms) => (
                <label key={ms._id} className="flex items-center gap-2 text-xs text-cocoa cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.milestones.includes(ms._id)}
                    onChange={() => toggleIdInForm('milestones', ms._id)}
                  />
                  <span className="truncate">Milestone: {ms.title}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <textarea
              rows={2}
              value={form.achievements}
              onChange={(e) => setForm((f) => ({ ...f, achievements: e.target.value }))}
              placeholder="Achievements (one per line)"
              className="dearly-input"
            />
            <textarea
              rows={2}
              value={form.favoriteQuotes}
              onChange={(e) => setForm((f) => ({ ...f, favoriteQuotes: e.target.value }))}
              placeholder="Favorite quotes (one per line)"
              className="dearly-input"
            />
          </div>

          <textarea
            rows={2}
            value={form.closingReflection}
            onChange={(e) => setForm((f) => ({ ...f, closingReflection: e.target.value }))}
            placeholder="Closing reflection for this chapter..."
            className="dearly-input"
          />

          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setModalOpen(false)} className="dearly-btn-soft">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="dearly-btn-primary">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Chapter'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
