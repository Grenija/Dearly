import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Disc3, ExternalLink, Loader2, Music, Plus, Search, Trash2 } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingState, Modal } from '../components/UI';

function getSpotifyEmbedUrl(url = '') {
  const match = url.match(/open\.spotify\.com\/(track|album|playlist)\/([a-zA-Z0-9]+)/);
  if (!match) return '';
  return `https://open.spotify.com/embed/${match[1]}/${match[2]}?utm_source=generator`;
}

function getYoutubeEmbedUrl(url = '') {
  const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{6,})/);
  if (!match) return '';
  return `https://www.youtube.com/embed/${match[1]}`;
}

export default function SoundtrackPage() {
  const { showToast } = useToast();
  const [songs, setSongs] = useState([]);
  const [playlists, setPlaylists] = useState([]);
  const [activePlaylist, setActivePlaylist] = useState('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    artist: '',
    albumArtUrl: '',
    spotifyUrl: '',
    youtubeUrl: '',
    playlistName: 'Everyday Sanctuary',
    associatedMemoryTitle: '',
    memoryDate: format(new Date(), 'yyyy-MM-dd'),
    notes: '',
  });

  const loadSongs = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/soundtrack', {
        params: { playlistName: activePlaylist || undefined, q: q || undefined },
      });
      setSongs(data.songs || []);
      setPlaylists(data.playlists || []);
    } catch {
      showToast('Could not load soundtrack.', 'error');
    } finally {
      setLoading(false);
    }
  }, [activePlaylist, q, showToast]);

  useEffect(() => {
    loadSongs();
  }, [loadSongs]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/soundtrack', form);
      showToast('Song added to your life soundtrack ♡');
      setModalOpen(false);
      setForm({
        title: '',
        artist: '',
        albumArtUrl: '',
        spotifyUrl: '',
        youtubeUrl: '',
        playlistName: 'Everyday Sanctuary',
        associatedMemoryTitle: '',
        memoryDate: format(new Date(), 'yyyy-MM-dd'),
        notes: '',
      });
      loadSongs();
    } catch {
      showToast('Failed to add song.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    await api.delete(`/soundtrack/${id}`);
    showToast('Song removed.');
    loadSongs();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa">Soundtrack of My Life</h1>
          <p className="text-sm text-muted">
            Link the songs that defined a trip, a season, or a quiet afternoon—with authorized Spotify & YouTube embeds.
          </p>
        </div>
        <button type="button" onClick={() => setModalOpen(true)} className="dearly-btn-primary">
          <Plus className="w-4 h-4" /> Add Song Memory
        </button>
      </div>

      {/* Playlists & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActivePlaylist('')}
            className={`px-3.5 py-1.5 rounded-full text-xs border ${
              !activePlaylist ? 'bg-dusty text-cream border-dusty' : 'bg-white border-roseSoft/50 text-cocoa'
            }`}
          >
            All Playlists
          </button>
          {playlists.map((pl) => (
            <button
              key={pl}
              type="button"
              onClick={() => setActivePlaylist(pl)}
              className={`px-3.5 py-1.5 rounded-full text-xs border ${
                activePlaylist === pl ? 'bg-dusty text-cream border-dusty' : 'bg-white border-roseSoft/50 text-cocoa'
              }`}
            >
              {pl}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search song, artist, memory..."
            className="dearly-input pl-10"
          />
        </div>
      </div>

      {loading ? (
        <LoadingState label="Tuning your musical timeline..." />
      ) : songs.length === 0 ? (
        <EmptyState
          title="Start your life soundtrack"
          description="Attach Spotify or YouTube songs to specific memories and build custom playlists for every season."
          actionLabel="Add First Song"
          onAction={() => setModalOpen(true)}
        />
      ) : (
        <div className="space-y-5 border-l-2 border-roseSoft/60 pl-6 ml-3">
          {songs.map((song) => {
            const spotifyEmbed = getSpotifyEmbedUrl(song.spotifyUrl);
            const ytEmbed = getYoutubeEmbedUrl(song.youtubeUrl);
            return (
              <div key={song._id} className="dearly-card p-5 relative space-y-4">
                <span className="w-3.5 h-3.5 rounded-full bg-dusty absolute -left-[32px] top-6 ring-4 ring-cream" />
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blush to-lavender overflow-hidden flex items-center justify-center shrink-0">
                      {song.albumArtUrl ? (
                        <img src={song.albumArtUrl} alt={song.title} className="w-full h-full object-cover" />
                      ) : (
                        <Disc3 className="w-7 h-7 text-dusty" />
                      )}
                    </div>
                    <div>
                      <span className="px-2.5 py-0.5 rounded-full bg-blush/65 text-[11px] text-cocoa">
                        {song.playlistName} · {format(new Date(song.memoryDate), 'MMM d, yyyy')}
                      </span>
                      <h3 className="font-serif text-xl text-cocoa mt-1">{song.title}</h3>
                      <p className="text-xs text-muted">{song.artist}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {song.spotifyUrl && (
                      <a
                        href={song.spotifyUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="dearly-btn-soft text-xs py-1.5"
                      >
                        Spotify <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {song.youtubeUrl && (
                      <a
                        href={song.youtubeUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="dearly-btn-soft text-xs py-1.5"
                      >
                        YouTube <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(song._id)}
                      className="p-2 text-muted hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {song.associatedMemoryTitle && (
                  <p className="text-xs text-dusty font-medium flex items-center gap-1.5">
                    <Music className="w-3.5 h-3.5" /> Associated Memory: {song.associatedMemoryTitle}
                  </p>
                )}
                {song.notes && <p className="text-sm text-cocoa/80">{song.notes}</p>}

                {spotifyEmbed && (
                  <iframe
                    src={spotifyEmbed}
                    width="100%"
                    height="80"
                    allow="encrypted-media"
                    loading="lazy"
                    className="rounded-xl border-0"
                    title={song.title}
                  />
                )}
                {!spotifyEmbed && ytEmbed && (
                  <iframe
                    src={ytEmbed}
                    width="100%"
                    height="220"
                    loading="lazy"
                    allowFullScreen
                    className="rounded-xl border-0"
                    title={song.title}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Song to Soundtrack">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="Song Title"
              className="dearly-input"
            />
            <input
              type="text"
              required
              value={form.artist}
              onChange={(e) => setForm((f) => ({ ...f, artist: e.target.value }))}
              placeholder="Artist"
              className="dearly-input"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={form.playlistName}
              onChange={(e) => setForm((f) => ({ ...f, playlistName: e.target.value }))}
              placeholder="Playlist Name"
              className="dearly-input"
            />
            <input
              type="date"
              value={form.memoryDate}
              onChange={(e) => setForm((f) => ({ ...f, memoryDate: e.target.value }))}
              className="dearly-input"
            />
          </div>
          <input
            type="url"
            value={form.spotifyUrl}
            onChange={(e) => setForm((f) => ({ ...f, spotifyUrl: e.target.value }))}
            placeholder="Spotify link (https://open.spotify.com/track/...)"
            className="dearly-input"
          />
          <input
            type="url"
            value={form.youtubeUrl}
            onChange={(e) => setForm((f) => ({ ...f, youtubeUrl: e.target.value }))}
            placeholder="YouTube link (https://www.youtube.com/watch?v=...)"
            className="dearly-input"
          />
          <input
            type="url"
            value={form.albumArtUrl}
            onChange={(e) => setForm((f) => ({ ...f, albumArtUrl: e.target.value }))}
            placeholder="Album Art Image URL (optional)"
            className="dearly-input"
          />
          <input
            type="text"
            value={form.associatedMemoryTitle}
            onChange={(e) => setForm((f) => ({ ...f, associatedMemoryTitle: e.target.value }))}
            placeholder="Associated memory (e.g. Late night drive home)"
            className="dearly-input"
          />
          <textarea
            rows={2}
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            placeholder="Why this song matters..."
            className="dearly-input"
          />
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setModalOpen(false)} className="dearly-btn-soft">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="dearly-btn-primary">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Song'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
