import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookHeart, BookOpen, CalendarDays, Film, Heart, Sparkles } from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import YearbooksPage from './YearbooksPage';
import WrappedPage from './WrappedPage';
import CalendarPage from './CalendarPage';
import { EmptyState, LoadingState } from '../components/UI';

const TABS = [
  { id: 'yearbook', label: 'Yearbook', icon: BookHeart },
  { id: 'wrapped', label: 'Wrapped', icon: Sparkles },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'favorites', label: 'Saved Favorites', icon: Heart },
];

export default function MyCollectionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('tab') || 'yearbook';
  const activeTab = TABS.some((t) => t.id === requested) ? requested : 'yearbook';

  const [favLoading, setFavLoading] = useState(false);
  const [favorites, setFavorites] = useState({ journals: [], memories: [], books: [], media: [] });

  const loadFavorites = useCallback(async () => {
    setFavLoading(true);
    try {
      const [jRes, mRes, bRes, medRes] = await Promise.all([
        api.get('/journal', { params: { isFavorite: true, limit: 12 } }),
        api.get('/memories', { params: { isFavorite: true, limit: 12 } }),
        api.get('/books', { params: { limit: 24 } }),
        api.get('/media', { params: { limit: 24 } }),
      ]);
      setFavorites({
        journals: jRes.data.entries || [],
        memories: mRes.data.memories || [],
        books: (bRes.data.books || []).filter((b) => (b.rating || 0) >= 4 || b.status === 'Completed').slice(0, 8),
        media: (medRes.data.items || []).filter((m) => (m.rating || 0) >= 4 || m.status === 'Completed').slice(0, 8),
      });
    } catch {
      // ignore cleanly
    } finally {
      setFavLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'favorites') {
      loadFavorites();
    }
  }, [activeTab, loadFavorites]);

  const handleSelectTab = (tabId) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', tabId);
    setSearchParams(next, { replace: true });
  };

  const hasAnyFav =
    favorites.journals.length + favorites.memories.length + favorites.books.length + favorites.media.length > 0;

  return (
    <div className="space-y-6">
      <div className="dearly-card p-3 sm:p-4 flex items-center gap-1.5 overflow-x-auto print:hidden">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSelectTab(tab.id)}
              className={`px-4 py-2 rounded-full text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition min-h-[38px] ${
                active
                  ? 'bg-gradient-to-r from-dusty to-roseSoft text-white shadow-soft'
                  : 'bg-white/75 text-cocoa hover:bg-blush/50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'yearbook' && <YearbooksPage />}
      {activeTab === 'wrapped' && <WrappedPage />}
      {activeTab === 'calendar' && <CalendarPage />}
      {activeTab === 'favorites' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-serif text-3xl text-cocoa">Saved Favorites</h1>
            <p className="text-sm text-muted">
              A gentle shelf gathering the journal entries, photographs, books, and films closest to your heart.
            </p>
          </div>
          {favLoading ? (
            <LoadingState label="Gathering your saved favorites..." />
          ) : !hasAnyFav ? (
            <EmptyState
              title="No favorited memories yet"
              description="Tap the heart icon on your diary entries, Memory Gallery photos, or top-rated books and films to see them gathered here."
            />
          ) : (
            <div className="space-y-6">
              {favorites.memories.length > 0 && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-serif text-xl text-cocoa">Favorite Photographs &amp; Videos</h2>
                    <Link to="/app/memories?tab=gallery" className="text-xs text-dusty hover:underline">
                      Open Memory Gallery →
                    </Link>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                    {favorites.memories.map((m) => (
                      <Link key={m._id} to="/app/memories?tab=gallery" className="polaroid-frame block hover:-translate-y-0.5 transition">
                        {m.mediaType === 'video' ? (
                          <video src={resolveMediaUrl(m.mediaUrl)} className="w-full h-36 object-cover rounded-sm" />
                        ) : (
                          <img src={resolveMediaUrl(m.mediaUrl)} alt={m.title} className="w-full h-36 object-cover rounded-sm" />
                        )}
                        <p className="font-editorial italic text-sm text-cocoa mt-2 truncate">{m.title}</p>
                      </Link>
                    ))}
                  </div>
                </section>
              )}

              {favorites.journals.length > 0 && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-serif text-xl text-cocoa">Favorite Journal Entries</h2>
                    <Link to="/app/memories?tab=journal" className="text-xs text-dusty hover:underline">
                      Open Journal →
                    </Link>
                  </div>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {favorites.journals.map((j) => (
                      <Link key={j._id} to="/app/memories?tab=journal" className="dearly-card p-4 space-y-1.5 hover:-translate-y-0.5 transition">
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-blush/50 text-cocoa">{j.mood}</span>
                        <h3 className="font-serif text-lg text-cocoa truncate">{j.title}</h3>
                        <p className="text-xs text-muted line-clamp-2">{j.plainText}</p>
                      </Link>
                    ))}
                  </div>
                </section>
              )}

              {(favorites.books.length > 0 || favorites.media.length > 0) && (
                <section className="grid md:grid-cols-2 gap-5">
                  <div className="dearly-card p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="font-serif text-lg text-cocoa flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-dusty" /> Beloved Books
                      </h2>
                      <Link to="/app/life?tab=reading" className="text-xs text-dusty hover:underline">
                        Open Shelf →
                      </Link>
                    </div>
                    <div className="space-y-2">
                      {favorites.books.map((b) => (
                        <div key={b._id} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-white/70">
                          <span className="font-medium text-cocoa truncate">{b.title}</span>
                          <span className="text-dusty shrink-0 ml-2">{b.rating ? `${b.rating}★` : b.status}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="dearly-card p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="font-serif text-lg text-cocoa flex items-center gap-2">
                        <Film className="w-4 h-4 text-dusty" /> Favorite Films &amp; Series
                      </h2>
                      <Link to="/app/life?tab=media" className="text-xs text-dusty hover:underline">
                        Open Tracker →
                      </Link>
                    </div>
                    <div className="space-y-2">
                      {favorites.media.map((m) => (
                        <div key={m._id} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-white/70">
                          <span className="font-medium text-cocoa truncate">{m.title}</span>
                          <span className="text-dusty shrink-0 ml-2">{m.rating ? `${m.rating}★` : m.status}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
