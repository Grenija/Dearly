import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { BookOpen, Clock, Film, Image as ImageIcon, Lock, Mic, PenLine, Search, Sparkles } from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { EmptyState, LoadingState } from '../components/UI';

const TYPES = [
  { id: 'all', label: 'Everything' },
  { id: 'journal', label: 'Diary' },
  { id: 'memory', label: 'Photos & Videos' },
  { id: 'book', label: 'Books' },
  { id: 'media', label: 'Movies & Series' },
  { id: 'milestone', label: 'Milestones' },
  { id: 'letter', label: 'Future Letters' },
  { id: 'timeline', label: 'Timelines' },
  { id: 'voice', label: 'Voice & Letters' },
];

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [q, setQ] = useState(searchParams.get('q') || '');
  const [type, setType] = useState('all');
  const [tag, setTag] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);

  const runSearch = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/search', {
        params: {
          q: q || undefined,
          type,
          tag: tag || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        },
      });
      setResults(data.results);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [q, type, tag, startDate, endDate]);

  useEffect(() => {
    runSearch();
  }, [runSearch]);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSearchParams(q ? { q } : {});
    runSearch();
  };

  const totalMatches = results
    ? Object.values(results).reduce((sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0), 0)
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl text-cocoa">Search Your Archive</h1>
        <p className="text-sm text-muted">
          Find diary pages, Polaroid memories, books, films, milestones, timelines, voice notes, and letters.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="dearly-card p-5 space-y-4">
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search keywords..."
              className="dearly-input pl-10"
            />
          </div>
          <input
            type="text"
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            placeholder="Tag (optional)"
            className="dearly-input"
          />
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="dearly-input"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="dearly-input"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setType(t.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs border transition ${
                type === t.id ? 'bg-dusty text-cream border-dusty' : 'bg-white border-roseSoft/50 text-cocoa'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </form>

      {loading ? (
        <LoadingState label="Searching through your memories..." />
      ) : totalMatches === 0 ? (
        <EmptyState
          title="No matching memories found"
          description="Try another keyword, clear a date filter, or search across all categories."
        />
      ) : (
        <div className="space-y-6">
          {results?.journal?.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-serif text-xl text-cocoa flex items-center gap-2">
                <PenLine className="w-4 h-4 text-dusty" /> Diary Entries ({results.journal.length})
              </h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {results.journal.map((e) => (
                  <Link key={e._id} to={`/app/diary?id=${e._id}`} className="dearly-card p-4 hover:bg-white">
                    <p className="text-xs text-muted">{format(new Date(e.entryDate), 'MMM d, yyyy')} · {e.mood}</p>
                    <h3 className="font-serif text-lg text-cocoa mt-1">{e.title}</h3>
                    <p className="text-xs text-cocoa/80 line-clamp-2 mt-1">{e.plainText}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {results?.memories?.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-serif text-xl text-cocoa flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-dusty" /> Photos & Videos ({results.memories.length})
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {results.memories.map((m) => (
                  <Link key={m._id} to="/app/gallery" className="polaroid-frame">
                    <img src={resolveMediaUrl(m.mediaUrl)} alt={m.title} className="h-32 w-full object-cover rounded-sm" />
                    <p className="text-xs font-editorial italic text-cocoa text-center mt-1.5 truncate">{m.title}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {results?.books?.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-serif text-xl text-cocoa flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-dusty" /> Books ({results.books.length})
              </h2>
              <div className="grid sm:grid-cols-3 gap-4">
                {results.books.map((b) => (
                  <Link key={b._id} to="/app/books" className="dearly-card p-4">
                    <p className="font-serif text-base text-cocoa">{b.title}</p>
                    <p className="text-xs text-muted">{b.author} · {b.status}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {results?.media?.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-serif text-xl text-cocoa flex items-center gap-2">
                <Film className="w-4 h-4 text-dusty" /> Movies & Series ({results.media.length})
              </h2>
              <div className="grid sm:grid-cols-3 gap-4">
                {results.media.map((m) => (
                  <Link key={m._id} to="/app/media" className="dearly-card p-4">
                    <p className="font-serif text-base text-cocoa">{m.title}</p>
                    <p className="text-xs text-muted">{m.category} · {m.status}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {results?.milestones?.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-serif text-xl text-cocoa flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-dusty" /> Milestones ({results.milestones.length})
              </h2>
              <div className="grid sm:grid-cols-3 gap-4">
                {results.milestones.map((ms) => (
                  <Link key={ms._id} to="/app/milestones" className="dearly-card p-4">
                    <p className="font-serif text-base text-cocoa">{ms.title}</p>
                    <p className="text-xs text-muted">{format(new Date(ms.eventDate), 'MMM d, yyyy')}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {results?.letters?.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-serif text-xl text-cocoa flex items-center gap-2">
                <Lock className="w-4 h-4 text-dusty" /> Future Letters ({results.letters.length})
              </h2>
              <div className="grid sm:grid-cols-3 gap-4">
                {results.letters.map((l) => (
                  <Link key={l._id} to="/app/time-capsule" className="dearly-card p-4">
                    <p className="font-serif text-base text-cocoa">{l.title}</p>
                    <p className="text-xs text-muted">
                      {l.isLocked ? 'Sealed until ' : 'Unlocked '} {format(new Date(l.unlockDate), 'MMM d, yyyy')}
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {results?.timelines?.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-serif text-xl text-cocoa flex items-center gap-2">
                <Clock className="w-4 h-4 text-dusty" /> Timelines ({results.timelines.length})
              </h2>
              <div className="grid sm:grid-cols-3 gap-4">
                {results.timelines.map((t) => (
                  <Link key={t._id} to="/app/timelines" className="dearly-card p-4">
                    <p className="font-serif text-base text-cocoa">{t.title}</p>
                    <p className="text-xs text-muted capitalize">{t.visibility}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {results?.voiceNotes?.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-serif text-xl text-cocoa flex items-center gap-2">
                <Mic className="w-4 h-4 text-dusty" /> Voice Notes & Letters ({results.voiceNotes.length})
              </h2>
              <div className="grid sm:grid-cols-3 gap-4">
                {results.voiceNotes.map((v) => (
                  <Link key={v._id} to="/app/voice-notes" className="dearly-card p-4">
                    <p className="font-serif text-base text-cocoa">{v.title}</p>
                    <p className="text-xs text-muted">{v.category}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
