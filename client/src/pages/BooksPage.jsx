import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Clock, Loader2, Pause, PenLine, Play, Plus, Quote, Search, Square, Trash2 } from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api, { resolveMediaUrl } from '../services/api';
import { useToast } from '../context/ToastContext';
import { BOOK_STATUSES } from '../utils/constants';
import { EmptyState, LoadingState, Modal, StarRating } from '../components/UI';

const EMPTY_BOOK = {
  title: '',
  author: '',
  genre: 'Fiction',
  customShelf: '',
  status: 'Want to Read',
  startDate: '',
  completionDate: '',
  currentPage: 0,
  totalPages: 300,
  rating: 0,
  review: '',
  favoriteQuotes: '',
  notes: '',
  coverUrl: '',
};

export default function BooksPage() {
  const { showToast } = useToast();
  const [books, setBooks] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeShelf, setActiveShelf] = useState('All');
  const [customShelfFilter, setCustomShelfFilter] = useState('');
  const [q, setQ] = useState('');

  // Live Reading Timer
  const [timerBookId, setTimerBookId] = useState('');
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [pagesReadSession, setPagesReadSession] = useState(10);
  const intervalRef = useRef(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_BOOK);
  const [coverFile, setCoverFile] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadBooks = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/books', {
        params: {
          status: activeShelf === 'All' ? undefined : activeShelf,
          customShelf: customShelfFilter || undefined,
          q: q || undefined,
        },
      });
      setBooks(data.books || []);
      setStats(data.stats || null);
      if (!timerBookId && data.books?.length) {
        const reading = data.books.find((b) => b.status === 'Currently Reading') || data.books[0];
        setTimerBookId(reading._id);
      }
    } catch {
      showToast('Failed to load reading shelves.', 'error');
    } finally {
      setLoading(false);
    }
  }, [activeShelf, customShelfFilter, q, timerBookId, showToast]);

  useEffect(() => {
    loadBooks();
  }, [loadBooks]);

  useEffect(() => {
    if (timerRunning) {
      intervalRef.current = setInterval(() => setTimerSeconds((s) => s + 1), 1000);
    } else {
      clearInterval(intervalRef.current);
    }
    return () => clearInterval(intervalRef.current);
  }, [timerRunning]);

  const handleLogReadingSession = async () => {
    if (!timerBookId) return;
    setTimerRunning(false);
    const mins = Math.max(1, Math.round(timerSeconds / 60) || 1);
    try {
      await api.post(`/books/${timerBookId}/session`, {
        minutes: mins,
        pagesRead: Number(pagesReadSession) || 0,
      });
      setTimerSeconds(0);
      showToast(`Logged ${mins} min reading session ♡`);
      loadBooks();
    } catch {
      showToast('Could not log reading session.', 'error');
    }
  };

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_BOOK);
    setCoverFile(null);
    setModalOpen(true);
  };

  const openEdit = (book) => {
    setEditingId(book._id);
    const quoteLines =
      book.quotedItems?.length > 0
        ? book.quotedItems.map((qItem) => (qItem.page ? `${qItem.text} [p.${qItem.page}]` : qItem.text)).join('\n')
        : (book.favoriteQuotes || []).join('\n');

    setForm({
      title: book.title || '',
      author: book.author || '',
      genre: book.genre || 'Fiction',
      customShelf: book.customShelf || '',
      status: book.status || 'Want to Read',
      startDate: book.startDate ? book.startDate.slice(0, 10) : '',
      completionDate: book.completionDate ? book.completionDate.slice(0, 10) : '',
      currentPage: book.currentPage || 0,
      totalPages: book.totalPages || 0,
      rating: book.rating || 0,
      review: book.review || '',
      favoriteQuotes: quoteLines,
      notes: book.notes || '',
      coverUrl: book.coverUrl || '',
    });
    setCoverFile(null);
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, String(v ?? '')));
      fd.append('quotedItems', form.favoriteQuotes);
      if (coverFile) fd.append('cover', coverFile);

      if (editingId) {
        await api.put(`/books/${editingId}`, fd);
        showToast('Book updated ♡');
      } else {
        await api.post('/books', fd);
        showToast('Added to your bookshelf ♡');
      }
      setModalOpen(false);
      loadBooks();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not save book.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/books/${id}`);
      showToast('Book removed from shelf.');
      loadBooks();
    } catch {
      showToast('Failed to remove book.', 'error');
    }
  };

  const goalPct = stats?.yearlyGoal
    ? Math.min(100, Math.round(((stats.completedThisYear || 0) / stats.yearlyGoal) * 100))
    : 0;
  const monthPct = stats?.monthlyGoal
    ? Math.min(100, Math.round(((stats.completedThisMonth || 0) / stats.monthlyGoal) * 100))
    : 0;

  const formatTimer = (sec) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa">Reading Tracker</h1>
          <p className="text-sm text-muted">
            Reading challenges, live reading timer, custom shelves, quotes with page numbers, and Reading Wrapped.
          </p>
        </div>
        <button type="button" onClick={openAdd} className="dearly-btn-primary">
          <Plus className="w-4 h-4" /> Add Book
        </button>
      </div>

      {/* Stats + Challenges + Live Reading Timer */}
      {stats && (
        <div className="grid lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 grid sm:grid-cols-2 gap-4">
            <div className="dearly-card p-5 space-y-2">
              <p className="text-xs text-muted">Yearly Challenge</p>
              <p className="font-serif text-2xl text-cocoa">
                {stats.completedThisYear} / {stats.yearlyGoal} books
              </p>
              <div className="w-full h-2 rounded-full bg-blush/60 overflow-hidden">
                <div className="h-full bg-dusty rounded-full" style={{ width: `${goalPct}%` }} />
              </div>
              <p className="text-[11px] text-muted">
                This month: {stats.completedThisMonth} / {stats.monthlyGoal} ({monthPct}%)
              </p>
            </div>

            <div className="dearly-card p-5 space-y-1">
              <p className="text-xs text-muted">Reading Wrapped Totals</p>
              <p className="font-serif text-2xl text-cocoa">{stats.totalPagesRead.toLocaleString()} pages</p>
              <p className="text-xs text-muted">
                {stats.completedCount} finished · {stats.totalMinutesRead || 0} min logged · {stats.avgRating || '—'} ★
              </p>
            </div>

            {stats.genreStats?.length > 0 && (
              <div className="sm:col-span-2 dearly-card p-4">
                <p className="text-xs text-muted mb-2">Favorite Genres</p>
                <div className="h-28">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats.genreStats.slice(0, 6)}>
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#68545A' }} />
                      <YAxis allowDecimals={false} width={22} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#E8B8C8" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>

          {/* Live Reading Timer Widget */}
          <div className="lg:col-span-5 dearly-card p-5 bg-gradient-to-br from-blush/35 to-cream flex flex-col justify-between space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-widest text-dusty font-semibold flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" /> Cozy Reading Timer
              </span>
              <span className="font-serif text-2xl text-cocoa">{formatTimer(timerSeconds)}</span>
            </div>
            <select
              value={timerBookId}
              onChange={(e) => setTimerBookId(e.target.value)}
              className="dearly-input text-xs"
            >
              <option value="">Select a book...</option>
              {books.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.title}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="0"
                value={pagesReadSession}
                onChange={(e) => setPagesReadSession(e.target.value)}
                className="dearly-input w-24 text-xs"
                title="Pages read"
              />
              <span className="text-xs text-muted">pages read</span>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setTimerRunning((r) => !r)}
                className="dearly-btn-soft flex-1 text-xs"
              >
                {timerRunning ? <><Pause className="w-3.5 h-3.5" /> Pause</> : <><Play className="w-3.5 h-3.5" /> Start</>}
              </button>
              <button
                type="button"
                disabled={!timerBookId}
                onClick={handleLogReadingSession}
                className="dearly-btn-primary flex-1 text-xs"
              >
                <Square className="w-3.5 h-3.5" /> Log Session
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shelves Tabs + Custom Shelves + Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {['All', ...BOOK_STATUSES].map((shelf) => (
            <button
              key={shelf}
              type="button"
              onClick={() => setActiveShelf(shelf)}
              className={`px-4 py-2 rounded-full text-xs border transition ${
                activeShelf === shelf
                  ? 'bg-dusty text-cream border-dusty'
                  : 'bg-white border-roseSoft/50 text-cocoa hover:bg-blush/35'
              }`}
            >
              {shelf}
              {shelf !== 'All' && stats?.statusCounts?.[shelf] ? ` (${stats.statusCounts[shelf]})` : ''}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2.5">
          {stats?.customShelves?.length > 0 && (
            <select
              value={customShelfFilter}
              onChange={(e) => setCustomShelfFilter(e.target.value)}
              className="dearly-input w-auto text-xs"
            >
              <option value="">All Collections</option>
              {stats.customShelves.map((cs) => (
                <option key={cs} value={cs}>
                  {cs}
                </option>
              ))}
            </select>
          )}
          <div className="relative w-full sm:w-60">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search title, author, genre..."
              className="dearly-input pl-10"
            />
          </div>
        </div>
      </div>

      {/* Bookshelf Grid */}
      {loading ? (
        <LoadingState label="Arranging your bookshelves..." />
      ) : books.length === 0 ? (
        <EmptyState
          variant="books"
          title="This shelf is currently empty"
          description="Add the novels, poetry collections, or memoirs you are reading or dreaming of next."
          actionLabel="Add a Book"
          onAction={openAdd}
        />
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {books.map((book) => (
            <div key={book._id} className="dearly-card p-5 flex flex-col justify-between gap-4">
              <div className="flex gap-4">
                <div className="w-20 h-28 rounded-xl overflow-hidden bg-gradient-to-br from-blush to-lavender/60 shrink-0 border border-roseSoft/40 flex items-center justify-center">
                  {book.coverUrl ? (
                    <img
                      src={resolveMediaUrl(book.coverUrl)}
                      alt={book.title}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <BookOpen className="w-7 h-7 text-dusty" />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap gap-1">
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-blush/60 text-[11px] text-cocoa">
                      {book.status}
                    </span>
                    {book.customShelf && (
                      <span className="inline-block px-2 py-0.5 rounded-full bg-lavender/65 text-[10px] text-cocoa">
                        {book.customShelf}
                      </span>
                    )}
                  </div>
                  <h3 className="font-serif text-lg text-cocoa leading-snug line-clamp-2">{book.title}</h3>
                  <p className="text-xs text-muted">{book.author}</p>
                  <p className="text-[11px] text-dusty">{book.genre}</p>
                  {book.rating > 0 && <StarRating value={book.rating} readonly />}
                </div>
              </div>

              {book.totalPages > 0 && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-muted">
                    <span>
                      Page {book.currentPage} of {book.totalPages}
                    </span>
                    <span>{book.progressPercent}%</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-blush/50 overflow-hidden">
                    <div
                      className="h-full bg-dusty rounded-full"
                      style={{ width: `${book.progressPercent}%` }}
                    />
                  </div>
                </div>
              )}

              {(book.quotedItems?.length > 0 || book.favoriteQuotes?.length > 0) && (
                <p className="text-xs font-editorial italic text-cocoa/85 bg-cream rounded-xl p-2.5 border border-roseSoft/30 flex gap-2">
                  <Quote className="w-3.5 h-3.5 text-dusty shrink-0 mt-0.5" />
                  <span className="line-clamp-2">
                    “{book.quotedItems?.[0]?.text || book.favoriteQuotes?.[0]}”
                    {book.quotedItems?.[0]?.page ? ` (p. ${book.quotedItems[0].page})` : ''}
                  </span>
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-roseSoft/25">
                <button type="button" onClick={() => openEdit(book)} className="dearly-btn-soft text-xs py-1.5">
                  <PenLine className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(book._id)}
                  className="dearly-btn-soft text-xs py-1.5 text-rose-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Book Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Update Book' : 'Add to Bookshelf'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="Book Title"
              className="dearly-input"
            />
            <input
              type="text"
              required
              value={form.author}
              onChange={(e) => setForm((f) => ({ ...f, author: e.target.value }))}
              placeholder="Author"
              className="dearly-input"
            />
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={form.genre}
              onChange={(e) => setForm((f) => ({ ...f, genre: e.target.value }))}
              placeholder="Genre"
              className="dearly-input"
            />
            <input
              type="text"
              value={form.customShelf}
              onChange={(e) => setForm((f) => ({ ...f, customShelf: e.target.value }))}
              placeholder="Custom Shelf (e.g. Comfort Reads)"
              className="dearly-input"
            />
            <select
              value={form.status}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              className="dearly-input"
            >
              {BOOK_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-[11px] text-muted block mb-1">Start Date</label>
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
                className="dearly-input"
              />
            </div>
            <div>
              <label className="text-[11px] text-muted block mb-1">Finished Date</label>
              <input
                type="date"
                value={form.completionDate}
                onChange={(e) => setForm((f) => ({ ...f, completionDate: e.target.value }))}
                className="dearly-input"
              />
            </div>
            <div>
              <label className="text-[11px] text-muted block mb-1">Current Page</label>
              <input
                type="number"
                min="0"
                value={form.currentPage}
                onChange={(e) => setForm((f) => ({ ...f, currentPage: Number(e.target.value) }))}
                className="dearly-input"
              />
            </div>
            <div>
              <label className="text-[11px] text-muted block mb-1">Total Pages</label>
              <input
                type="number"
                min="0"
                value={form.totalPages}
                onChange={(e) => setForm((f) => ({ ...f, totalPages: Number(e.target.value) }))}
                className="dearly-input"
              />
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs text-muted">Your Rating</span>
            <StarRating value={form.rating} onChange={(val) => setForm((f) => ({ ...f, rating: val }))} />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={form.coverUrl}
              onChange={(e) => setForm((f) => ({ ...f, coverUrl: e.target.value }))}
              placeholder="Cover Image URL (optional)"
              className="dearly-input"
            />
            <label className="dearly-input flex items-center justify-between cursor-pointer">
              <span className="truncate text-muted">{coverFile ? coverFile.name : 'Or upload cover image'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          </div>

          <textarea
            rows={2}
            value={form.favoriteQuotes}
            onChange={(e) => setForm((f) => ({ ...f, favoriteQuotes: e.target.value }))}
            placeholder="Favorite quotes with optional page (e.g. Quote text [p.42])"
            className="dearly-input"
          />
          <textarea
            rows={3}
            value={form.review}
            onChange={(e) => setForm((f) => ({ ...f, review: e.target.value }))}
            placeholder="Written review & personal thoughts..."
            className="dearly-input"
          />
          <textarea
            rows={2}
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            placeholder="Private reading notes..."
            className="dearly-input"
          />

          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setModalOpen(false)} className="dearly-btn-soft">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="dearly-btn-primary">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Book'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
