import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Film, ListChecks, Loader2, PenLine, Plus, RotateCw, Search, Trash2 } from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api, { resolveMediaUrl } from '../services/api';
import { useToast } from '../context/ToastContext';
import { MEDIA_CATEGORIES, MEDIA_STATUSES } from '../utils/constants';
import { EmptyState, LoadingState, Modal, StarRating } from '../components/UI';

const EMPTY_MEDIA = {
  title: '',
  category: 'Movie',
  genre: 'Romance',
  customWatchlist: '',
  releaseYear: new Date().getFullYear(),
  status: 'Want to Watch',
  totalSeasons: 1,
  episodeRuntimeMinutes: 45,
  totalRuntimeMinutes: 110,
  rating: 0,
  review: '',
  favoriteCharacters: '',
  favoriteScenes: '',
  memorableQuotes: '',
  notes: '',
  dateWatched: '',
  rewatchCount: 0,
  posterUrl: '',
};

export default function MediaPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [watchlistFilter, setWatchlistFilter] = useState('');
  const [q, setQ] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_MEDIA);
  const [posterFile, setPosterFile] = useState(null);
  const [saving, setSaving] = useState(false);

  // Episode tracker modal
  const [episodeItem, setEpisodeItem] = useState(null);
  const [epAddForm, setEpAddForm] = useState({ season: 1, count: 6, startEpisode: 1 });

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/media', {
        params: {
          status: statusFilter === 'All' ? undefined : statusFilter,
          category: categoryFilter || undefined,
          customWatchlist: watchlistFilter || undefined,
          q: q || undefined,
        },
      });
      setItems(data.items || []);
      setStats(data.stats || null);
      if (episodeItem) {
        const refreshed = (data.items || []).find((x) => x._id === episodeItem._id);
        if (refreshed) setEpisodeItem(refreshed);
      }
    } catch {
      showToast('Unable to load movies & series.', 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, categoryFilter, watchlistFilter, q, episodeItem, showToast]);

  useEffect(() => {
    loadItems();
  }, [statusFilter, categoryFilter, watchlistFilter, q]);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_MEDIA);
    setPosterFile(null);
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item._id);
    setForm({
      title: item.title || '',
      category: item.category || 'Movie',
      genre: item.genre || 'Drama',
      customWatchlist: item.customWatchlist || '',
      releaseYear: item.releaseYear || '',
      status: item.status || 'Want to Watch',
      totalSeasons: item.totalSeasons || 1,
      episodeRuntimeMinutes: item.episodeRuntimeMinutes ?? 45,
      totalRuntimeMinutes: item.totalRuntimeMinutes ?? 110,
      rating: item.rating || 0,
      review: item.review || '',
      favoriteCharacters: (item.favoriteCharacters || []).join('\n'),
      favoriteScenes: (item.favoriteScenes || []).join('\n'),
      memorableQuotes: (item.memorableQuotes || []).join('\n'),
      notes: item.notes || '',
      dateWatched: item.dateWatched ? item.dateWatched.slice(0, 10) : '',
      rewatchCount: item.rewatchCount || 0,
      posterUrl: item.posterUrl || '',
    });
    setPosterFile(null);
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, String(v ?? '')));
      if (posterFile) fd.append('poster', posterFile);

      if (editingId) {
        await api.put(`/media/${editingId}`, fd);
        showToast('Watchlist updated ♡');
      } else {
        await api.post('/media', fd);
        showToast('Added to your film & series diary ♡');
      }
      setModalOpen(false);
      loadItems();
    } catch (err) {
      showToast(err.response?.data?.message || 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddEpisodes = async (e) => {
    e.preventDefault();
    if (!episodeItem) return;
    try {
      const { data } = await api.post(`/media/${episodeItem._id}/episodes`, epAddForm);
      setEpisodeItem(data.item);
      showToast('Episodes added ♡');
      loadItems();
    } catch {
      showToast('Could not add episodes.', 'error');
    }
  };

  const handleToggleEpisode = async (epId) => {
    if (!episodeItem) return;
    try {
      const { data } = await api.patch(`/media/${episodeItem._id}/episodes/${epId}/toggle`);
      setEpisodeItem(data.item);
      loadItems();
    } catch {
      showToast('Could not update episode.', 'error');
    }
  };

  const incrementRewatch = async (item) => {
    try {
      await api.put(`/media/${item._id}`, { rewatchCount: (item.rewatchCount || 0) + 1 });
      loadItems();
    } catch {
      showToast('Could not update rewatch count.', 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/media/${id}`);
      showToast('Removed from tracker.');
      loadItems();
    } catch {
      showToast('Delete failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa">Movies & Series Tracker</h1>
          <p className="text-sm text-muted">
            Track films, seasons, individual episodes, watch hours, favorite characters, and memorable quotes.
          </p>
        </div>
        <button type="button" onClick={openAdd} className="dearly-btn-primary">
          <Plus className="w-4 h-4" /> Add Movie / Series
        </button>
      </div>

      {/* Stats & Genre Chart */}
      {stats && (
        <div className="grid lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="dearly-card p-4">
              <p className="text-xs text-muted">Movies Watched</p>
              <p className="font-serif text-2xl text-cocoa mt-1">{stats.totalMoviesWatched}</p>
            </div>
            <div className="dearly-card p-4">
              <p className="text-xs text-muted">Series Finished</p>
              <p className="font-serif text-2xl text-cocoa mt-1">{stats.totalSeriesCompleted}</p>
            </div>
            <div className="dearly-card p-4">
              <p className="text-xs text-muted">Episodes Watched</p>
              <p className="font-serif text-2xl text-cocoa mt-1">{stats.totalEpisodesWatched || 0}</p>
            </div>
            <div className="dearly-card p-4">
              <p className="text-xs text-muted">Watch Time</p>
              <p className="font-serif text-2xl text-cocoa mt-1">
                {Math.round((stats.totalWatchMinutes || 0) / 60)}h
              </p>
              <p className="text-[10px] text-muted">{stats.monthlyWatchedCount || 0} this month</p>
            </div>
          </div>
          <div className="lg:col-span-5 dearly-card p-4">
            <p className="text-xs text-muted mb-2">Favorite Genres</p>
            {stats.favoriteGenres?.length ? (
              <div className="h-28">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.favoriteGenres}>
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#68545A' }} />
                    <YAxis allowDecimals={false} width={22} tick={{ fontSize: 10, fill: '#A99AA0' }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#C98FA5" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-xs text-muted py-6 text-center">Log films to discover your top genres.</p>
            )}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {['All', ...MEDIA_STATUSES].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 rounded-full text-xs border transition ${
                statusFilter === st
                  ? 'bg-dusty text-cream border-dusty'
                  : 'bg-white border-roseSoft/50 text-cocoa'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2.5 w-full sm:w-auto">
          {stats?.customWatchlists?.length > 0 && (
            <select
              value={watchlistFilter}
              onChange={(e) => setWatchlistFilter(e.target.value)}
              className="dearly-input w-auto text-xs"
            >
              <option value="">All Watchlists</option>
              {stats.customWatchlists.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          )}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="dearly-input w-auto text-xs"
          >
            <option value="">All Types</option>
            {MEDIA_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <div className="relative flex-1 sm:w-52">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search titles..."
              className="dearly-input pl-10"
            />
          </div>
        </div>
      </div>

      {/* Media Cards */}
      {loading ? (
        <LoadingState label="Opening your cinema diary..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="Your watchlist is clear"
          description="Save comfort films, late-night series, anime, and documentaries you love."
          actionLabel="Add First Title"
          onAction={openAdd}
        />
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((item) => {
            const watchedEps = (item.episodes || []).filter((e) => e.watched).length;
            const totalEps = (item.episodes || []).length;
            return (
              <div key={item._id} className="dearly-card p-5 flex flex-col justify-between gap-4">
                <div className="flex gap-4">
                  <div className="w-20 h-28 rounded-xl overflow-hidden bg-gradient-to-br from-lavender to-blush shrink-0 border border-roseSoft/40 flex items-center justify-center">
                    {item.posterUrl ? (
                      <img
                        src={resolveMediaUrl(item.posterUrl)}
                        alt={item.title}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <Film className="w-7 h-7 text-dusty" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded-full bg-lavender/70 text-[11px] text-cocoa">
                        {item.category}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-blush/70 text-[11px] text-cocoa">
                        {item.status}
                      </span>
                    </div>
                    <h3 className="font-serif text-lg text-cocoa leading-snug line-clamp-2">{item.title}</h3>
                    <p className="text-xs text-muted">
                      {item.genre} {item.releaseYear ? `· ${item.releaseYear}` : ''}
                    </p>
                    {item.rating > 0 && <StarRating value={item.rating} readonly />}
                  </div>
                </div>

                {totalEps > 0 && (
                  <p className="text-xs text-dusty font-medium">
                    Episodes watched: {watchedEps} / {totalEps}
                  </p>
                )}

                {item.favoriteCharacters?.length > 0 && (
                  <p className="text-[11px] text-muted truncate">
                    Favorites: {item.favoriteCharacters.join(', ')}
                  </p>
                )}

                {item.review && <p className="text-xs text-cocoa/80 line-clamp-2">{item.review}</p>}

                <div className="flex items-center justify-between pt-2 border-t border-roseSoft/25">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => incrementRewatch(item)}
                      className="text-xs text-dusty hover:underline flex items-center gap-1"
                    >
                      <RotateCw className="w-3.5 h-3.5" /> {item.rewatchCount || 0}
                    </button>
                    {(item.category === 'TV Show' || item.category === 'Anime') && (
                      <button
                        type="button"
                        onClick={() => setEpisodeItem(item)}
                        className="text-xs text-cocoa hover:underline flex items-center gap-1"
                      >
                        <ListChecks className="w-3.5 h-3.5 text-dusty" /> Episodes
                      </button>
                    )}
                  </div>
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
            );
          })}
        </div>
      )}

      {/* Episode Tracker Modal */}
      <Modal
        open={Boolean(episodeItem)}
        onClose={() => setEpisodeItem(null)}
        title={episodeItem ? `${episodeItem.title} — Episodes` : ''}
        subtitle="Check off individual episodes as you watch."
      >
        {episodeItem && (
          <div className="space-y-4">
            <form onSubmit={handleAddEpisodes} className="grid grid-cols-4 gap-2 items-end bg-cream p-3 rounded-2xl">
              <div>
                <label className="text-[11px] text-muted block">Season</label>
                <input
                  type="number"
                  min="1"
                  value={epAddForm.season}
                  onChange={(e) => setEpAddForm((f) => ({ ...f, season: Number(e.target.value) }))}
                  className="dearly-input py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] text-muted block">Start Ep #</label>
                <input
                  type="number"
                  min="1"
                  value={epAddForm.startEpisode}
                  onChange={(e) => setEpAddForm((f) => ({ ...f, startEpisode: Number(e.target.value) }))}
                  className="dearly-input py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] text-muted block">Count</label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={epAddForm.count}
                  onChange={(e) => setEpAddForm((f) => ({ ...f, count: Number(e.target.value) }))}
                  className="dearly-input py-1.5 text-xs"
                />
              </div>
              <button type="submit" className="dearly-btn-primary text-xs py-2">
                + Add
              </button>
            </form>

            {episodeItem.episodes?.length === 0 ? (
              <p className="text-xs text-muted text-center py-6">Add episodes above to start tracking.</p>
            ) : (
              <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                {episodeItem.episodes.map((ep) => (
                  <button
                    key={ep._id}
                    type="button"
                    onClick={() => handleToggleEpisode(ep._id)}
                    className={`w-full flex items-center justify-between px-4 py-2.5 rounded-2xl border text-xs transition ${
                      ep.watched ? 'bg-sage/45 border-sage text-cocoa' : 'bg-white border-roseSoft/40 text-cocoa'
                    }`}
                  >
                    <span>
                      S{ep.season} · E{ep.episode} {ep.title ? `— ${ep.title}` : ''}
                    </span>
                    <CheckCircle2
                      className={`w-4 h-4 ${ep.watched ? 'text-emerald-600' : 'text-roseSoft'}`}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Add/Edit Media Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Watchlist Entry' : 'Add Movie or Series'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Title"
            className="dearly-input"
          />
          <div className="grid sm:grid-cols-4 gap-3">
            <select
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              className="dearly-input"
            >
              {MEDIA_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={form.genre}
              onChange={(e) => setForm((f) => ({ ...f, genre: e.target.value }))}
              placeholder="Genre"
              className="dearly-input"
            />
            <input
              type="text"
              value={form.customWatchlist}
              onChange={(e) => setForm((f) => ({ ...f, customWatchlist: e.target.value }))}
              placeholder="Watchlist (e.g. Autumn Comfort)"
              className="dearly-input"
            />
            <input
              type="number"
              value={form.releaseYear}
              onChange={(e) => setForm((f) => ({ ...f, releaseYear: e.target.value }))}
              placeholder="Year"
              className="dearly-input"
            />
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <select
              value={form.status}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              className="dearly-input"
            >
              {MEDIA_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={form.dateWatched}
              onChange={(e) => setForm((f) => ({ ...f, dateWatched: e.target.value }))}
              className="dearly-input"
            />
            <input
              type="number"
              min="0"
              value={form.rewatchCount}
              onChange={(e) => setForm((f) => ({ ...f, rewatchCount: Number(e.target.value) }))}
              placeholder="Rewatch count"
              className="dearly-input"
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted">Rating</span>
            <StarRating value={form.rating} onChange={(val) => setForm((f) => ({ ...f, rating: val }))} />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={form.posterUrl}
              onChange={(e) => setForm((f) => ({ ...f, posterUrl: e.target.value }))}
              placeholder="Poster URL (optional)"
              className="dearly-input"
            />
            <label className="dearly-input flex items-center cursor-pointer text-muted">
              <span className="truncate">{posterFile ? posterFile.name : 'Or upload poster image'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setPosterFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <textarea
              rows={2}
              value={form.favoriteCharacters}
              onChange={(e) => setForm((f) => ({ ...f, favoriteCharacters: e.target.value }))}
              placeholder="Favorite characters (one per line)"
              className="dearly-input"
            />
            <textarea
              rows={2}
              value={form.memorableQuotes}
              onChange={(e) => setForm((f) => ({ ...f, memorableQuotes: e.target.value }))}
              placeholder="Memorable quotes (one per line)"
              className="dearly-input"
            />
          </div>
          <textarea
            rows={2}
            value={form.favoriteScenes}
            onChange={(e) => setForm((f) => ({ ...f, favoriteScenes: e.target.value }))}
            placeholder="Favorite scenes (one per line)"
            className="dearly-input"
          />
          <textarea
            rows={2}
            value={form.review}
            onChange={(e) => setForm((f) => ({ ...f, review: e.target.value }))}
            placeholder="Your review & feelings..."
            className="dearly-input"
          />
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
