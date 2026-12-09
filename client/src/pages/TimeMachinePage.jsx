import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { BookOpen, Clock, Film, Image as ImageIcon, Layers, Lock, PenLine, Sparkles } from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { LoadingState } from '../components/UI';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function TimeMachinePage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const travel = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/time-machine', { params: { year, month } });
      setData(res.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [year, month]);

  useEffect(() => {
    travel();
  }, [travel]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl text-cocoa">Dearly Time Machine</h1>
        <p className="text-sm text-muted">
          Slide through any month and year to revisit how life looked, felt, and sounded back then.
        </p>
      </div>

      {/* Chronological Slider */}
      <div className="dearly-card p-6 bg-gradient-to-r from-blush/40 via-cream to-lavender/40 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Clock className="w-5 h-5 text-dusty" />
            <h2 className="font-serif text-2xl text-cocoa">
              Take me back to {MONTHS[month - 1]} {year}
            </h2>
          </div>
          <input
            type="number"
            min="1990"
            max="2100"
            value={year}
            onChange={(e) => setYear(Number(e.target.value) || now.getFullYear())}
            className="dearly-input w-28"
          />
        </div>

        <div className="space-y-2">
          <input
            type="range"
            min="1"
            max="12"
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="w-full accent-dusty"
          />
          <div className="grid grid-cols-12 text-center text-[10px] text-muted">
            {MONTHS.map((m, i) => (
              <button
                key={m}
                type="button"
                onClick={() => setMonth(i + 1)}
                className={`py-1 rounded-full ${month === i + 1 ? 'text-dusty font-bold' : ''}`}
              >
                {m.slice(0, 3)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingState label={`Travelling back to ${MONTHS[month - 1]} ${year}...`} />
      ) : (
        data && (
          <div className="space-y-6">
            {/* Mood & Chapters Banner */}
            {(data.moodHistory?.length > 0 || data.chapters?.length > 0) && (
              <div className="grid md:grid-cols-2 gap-4">
                <div className="dearly-card p-5 space-y-2">
                  <p className="text-xs uppercase tracking-wider text-dusty font-semibold">Mood History</p>
                  <div className="flex flex-wrap gap-2">
                    {(data.moodHistory || []).map((m) => (
                      <span key={m.mood} className="px-3 py-1 rounded-full bg-blush/60 text-xs text-cocoa">
                        {m.mood} ({m.count})
                      </span>
                    ))}
                  </div>
                </div>
                <div className="dearly-card p-5 space-y-2">
                  <p className="text-xs uppercase tracking-wider text-dusty font-semibold flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5" /> Active Life Chapters
                  </p>
                  {(data.chapters || []).length ? (
                    data.chapters.map((ch) => (
                      <Link key={ch._id} to="/app/chapters" className="block text-sm text-cocoa hover:underline">
                        • {ch.title}
                      </Link>
                    ))
                  ) : (
                    <p className="text-xs text-muted">No chapters tagged for this period.</p>
                  )}
                </div>
              </div>
            )}

            {/* Diary Entries */}
            <div className="dearly-card p-6 space-y-4">
              <h3 className="font-serif text-xl text-cocoa flex items-center gap-2">
                <PenLine className="w-4 h-4 text-dusty" /> Diary Entries ({data.entries?.length || 0})
              </h3>
              {data.entries?.length ? (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {data.entries.map((e) => (
                    <Link key={e._id} to={`/app/diary?id=${e._id}`} className="rounded-2xl bg-cream p-4 border border-roseSoft/35 hover:bg-blush/20">
                      <p className="text-xs text-muted">{format(new Date(e.entryDate), 'MMM d, yyyy')} · {e.mood}</p>
                      <h4 className="font-serif text-lg text-cocoa mt-1">{e.title}</h4>
                      <p className="text-xs text-cocoa/80 line-clamp-2 mt-1">{e.plainText}</p>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted">No journal entries from {MONTHS[month - 1]} {year}.</p>
              )}
            </div>

            {/* Photos & Videos */}
            <div className="dearly-card p-6 space-y-4">
              <h3 className="font-serif text-xl text-cocoa flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-dusty" /> Photos & Videos ({data.memories?.length || 0})
              </h3>
              {data.memories?.length ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {data.memories.map((m) => (
                    <div key={m._id} className="polaroid-frame">
                      {m.mediaType === 'video' ? (
                        <video src={resolveMediaUrl(m.mediaUrl)} controls className="h-32 w-full object-cover" />
                      ) : (
                        <img src={resolveMediaUrl(m.mediaUrl)} alt={m.title} className="h-32 w-full object-cover rounded-sm" />
                      )}
                      <p className="text-xs font-editorial italic text-cocoa text-center mt-1.5 truncate">{m.title}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted">No gallery memories from {MONTHS[month - 1]} {year}.</p>
              )}
            </div>

            {/* Books, Movies, Milestones & Letters */}
            <div className="grid md:grid-cols-3 gap-5">
              <div className="dearly-card p-5 space-y-2">
                <h4 className="font-serif text-lg text-cocoa flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-dusty" /> Books ({data.books?.length || 0})
                </h4>
                {(data.books || []).map((b) => (
                  <p key={b._id} className="text-xs text-cocoa">• {b.title} — {b.author}</p>
                ))}
              </div>
              <div className="dearly-card p-5 space-y-2">
                <h4 className="font-serif text-lg text-cocoa flex items-center gap-2">
                  <Film className="w-4 h-4 text-dusty" /> Movies & Series ({data.media?.length || 0})
                </h4>
                {(data.media || []).map((m) => (
                  <p key={m._id} className="text-xs text-cocoa">• {m.title} ({m.category})</p>
                ))}
              </div>
              <div className="dearly-card p-5 space-y-2">
                <h4 className="font-serif text-lg text-cocoa flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-dusty" /> Milestones & <Lock className="w-3.5 h-3.5 text-dusty" /> Capsules
                </h4>
                {(data.milestones || []).map((ms) => (
                  <p key={ms._id} className="text-xs text-cocoa">✨ {ms.title}</p>
                ))}
                {(data.letters || []).map((l) => (
                  <p key={l._id} className="text-xs text-dusty">💌 {l.title}</p>
                ))}
              </div>
            </div>
          </div>
        )
      )}
    </div>
  );
}
