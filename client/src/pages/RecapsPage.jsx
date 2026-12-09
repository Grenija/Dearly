import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { Download, Heart, Loader2, RefreshCw, Save, Sparkles } from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api, { resolveMediaUrl } from '../services/api';
import { useToast } from '../context/ToastContext';
import { LoadingState } from '../components/UI';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function RecapsPage() {
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();
  const now = new Date();

  const [mode, setMode] = useState('monthly'); // monthly | yearly
  const [year, setYear] = useState(Number(searchParams.get('year')) || now.getFullYear());
  const [month, setMonth] = useState(Number(searchParams.get('month')) || now.getMonth() + 1);

  const [recap, setRecap] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [summaryText, setSummaryText] = useState('');
  const [achievementsText, setAchievementsText] = useState('');

  const loadRecap = useCallback(async () => {
    setLoading(true);
    try {
      const endpoint = mode === 'monthly' ? '/recaps/monthly' : '/recaps/yearly';
      const { data } = await api.get(endpoint, {
        params: mode === 'monthly' ? { year, month } : { year },
      });
      setRecap(data.recap);
      if (mode === 'monthly') {
        setSummaryText(data.recap?.customSummary || '');
        setAchievementsText((data.recap?.achievements || []).join('\n'));
      } else {
        setSummaryText(data.recap?.summaryText || '');
        setAchievementsText((data.recap?.growthHighlights || []).join('\n'));
      }
    } catch {
      showToast('Failed to load recap.', 'error');
    } finally {
      setLoading(false);
    }
  }, [mode, year, month, showToast]);

  useEffect(() => {
    loadRecap();
  }, [loadRecap]);

  const handleRegenerate = async () => {
    setSaving(true);
    try {
      await api.post('/recaps/generate', { type: mode, year, month });
      await loadRecap();
      showToast('Recap refreshed from your latest memories ♡');
    } catch {
      showToast('Could not regenerate recap.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNotes = async () => {
    if (!recap) return;
    setSaving(true);
    try {
      const list = achievementsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      if (mode === 'monthly') {
        await api.put(`/recaps/monthly/${recap._id}`, {
          customSummary: summaryText,
          achievements: list,
        });
      } else {
        await api.put(`/recaps/yearly/${recap._id}`, {
          summaryText,
          growthHighlights: list,
        });
      }
      showToast('Recap notes saved ♡');
      loadRecap();
    } catch {
      showToast('Failed to save recap edits.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExportPdf = async () => {
    try {
      const res = await api.get('/recaps/export', {
        params: { type: mode, year, month },
        responseType: 'blob',
      });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = mode === 'monthly' ? `dearly-recap-${year}-${month}.pdf` : `dearly-recap-${year}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('PDF downloaded ♡');
    } catch {
      showToast('Failed to export PDF.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa">Monthly & Yearly Recaps</h1>
          <p className="text-sm text-muted">Automatic keepsake summaries of your words, moods, books, and snapshots.</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" onClick={handleRegenerate} disabled={saving} className="dearly-btn-soft">
            <RefreshCw className="w-4 h-4 text-dusty" /> Refresh Stats
          </button>
          <button type="button" onClick={handleExportPdf} className="dearly-btn-primary">
            <Download className="w-4 h-4" /> Export PDF
          </button>
        </div>
      </div>

      {/* Mode & Date Controls */}
      <div className="dearly-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {['monthly', 'yearly'].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`px-4 py-2 rounded-full text-xs border capitalize transition ${
                mode === m ? 'bg-dusty text-cream border-dusty' : 'bg-white border-roseSoft/50 text-cocoa'
              }`}
            >
              {m} Recap
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          {mode === 'monthly' && (
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="dearly-input w-auto"
            >
              {MONTHS.map((name, idx) => (
                <option key={name} value={idx + 1}>
                  {name}
                </option>
              ))}
            </select>
          )}
          <input
            type="number"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="dearly-input w-28"
          />
        </div>
      </div>

      {loading ? (
        <LoadingState label="Compiling your recap..." />
      ) : (
        recap && (
          <div className="space-y-6">
            {/* Stats Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {mode === 'monthly' ? (
                <>
                  <div className="dearly-card p-4 text-center">
                    <p className="font-serif text-2xl text-cocoa">{recap.stats.diaryCount}</p>
                    <p className="text-xs text-muted">Diary Entries</p>
                  </div>
                  <div className="dearly-card p-4 text-center">
                    <p className="font-serif text-2xl text-cocoa">{recap.stats.photoCount}</p>
                    <p className="text-xs text-muted">Photos</p>
                  </div>
                  <div className="dearly-card p-4 text-center">
                    <p className="font-serif text-2xl text-cocoa">{recap.stats.videoCount}</p>
                    <p className="text-xs text-muted">Videos</p>
                  </div>
                  <div className="dearly-card p-4 text-center">
                    <p className="font-serif text-2xl text-cocoa">{recap.stats.booksCompleted}</p>
                    <p className="text-xs text-muted">Books Finished</p>
                  </div>
                  <div className="dearly-card p-4 text-center">
                    <p className="font-serif text-2xl text-cocoa">{recap.stats.moviesWatched}</p>
                    <p className="text-xs text-muted">Movies/Series</p>
                  </div>
                  <div className="dearly-card p-4 text-center bg-blush/40">
                    <p className="font-serif text-xl text-cocoa">{recap.stats.favoriteMood}</p>
                    <p className="text-xs text-muted">Favorite Mood</p>
                  </div>
                </>
              ) : (
                <>
                  <div className="dearly-card p-4 text-center">
                    <p className="font-serif text-2xl text-cocoa">{recap.stats.totalMemories}</p>
                    <p className="text-xs text-muted">Total Memories</p>
                  </div>
                  <div className="dearly-card p-4 text-center">
                    <p className="font-serif text-2xl text-cocoa">{recap.stats.diaryCount}</p>
                    <p className="text-xs text-muted">Journal Pages</p>
                  </div>
                  <div className="dearly-card p-4 text-center">
                    <p className="font-serif text-2xl text-cocoa">{recap.stats.photoCount}</p>
                    <p className="text-xs text-muted">Photos</p>
                  </div>
                  <div className="dearly-card p-4 text-center">
                    <p className="font-serif text-2xl text-cocoa">{recap.stats.videoCount}</p>
                    <p className="text-xs text-muted">Videos</p>
                  </div>
                  <div className="dearly-card p-4 text-center">
                    <p className="font-serif text-2xl text-cocoa">{recap.stats.booksRead}</p>
                    <p className="text-xs text-muted">Books Read</p>
                  </div>
                  <div className="dearly-card p-4 text-center">
                    <p className="font-serif text-2xl text-cocoa">{recap.stats.mediaWatched}</p>
                    <p className="text-xs text-muted">Films & Shows</p>
                  </div>
                </>
              )}
            </div>

            {/* Highlights & Moods */}
            <div className="grid lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-6">
                {mode === 'monthly' && recap.highlightEntry && (
                  <div className="dearly-card p-6 bg-gradient-to-br from-blush/35 to-cream space-y-2">
                    <p className="text-xs uppercase tracking-widest text-dusty font-semibold flex items-center gap-1.5">
                      <Heart className="w-3.5 h-3.5 fill-dusty" /> Most Memorable Journal Entry
                    </p>
                    <h3 className="font-serif text-2xl text-cocoa">{recap.highlightEntry.title}</h3>
                    <p className="text-xs text-muted">
                      {format(new Date(recap.highlightEntry.entryDate), 'MMMM d, yyyy')} · {recap.highlightEntry.mood}
                    </p>
                    <p className="text-sm text-cocoa/85 line-clamp-4">{recap.highlightEntry.plainText}</p>
                  </div>
                )}

                {mode === 'yearly' && recap.stats?.topMoods?.length > 0 && (
                  <div className="dearly-card p-6 space-y-3">
                    <h3 className="font-serif text-xl text-cocoa">Most Common Moods of {year}</h3>
                    <div className="h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={recap.stats.topMoods}>
                          <XAxis dataKey="mood" tick={{ fontSize: 11, fill: '#68545A' }} />
                          <YAxis allowDecimals={false} width={28} />
                          <Tooltip />
                          <Bar dataKey="count" fill="#E8B8C8" radius={[8, 8, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {/* Favorite Photos */}
                <div className="dearly-card p-6 space-y-4">
                  <h3 className="font-serif text-xl text-cocoa">Favorite Moments</h3>
                  {(mode === 'monthly' ? recap.favoritePhotos : recap.favoriteMemories)?.length ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                      {(mode === 'monthly' ? recap.favoritePhotos : recap.favoriteMemories).map((p) => (
                        <div key={p._id} className="polaroid-frame">
                          <img
                            src={resolveMediaUrl(p.mediaUrl)}
                            alt={p.title}
                            className="h-28 w-full object-cover rounded-sm"
                          />
                          <p className="text-xs font-editorial italic text-cocoa text-center mt-1.5 truncate">
                            {p.title}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted">No photographs recorded for this period yet.</p>
                  )}
                </div>
              </div>

              {/* Editable Summary & Achievements */}
              <div className="lg:col-span-5 dearly-card p-6 space-y-4 h-fit">
                <h3 className="font-serif text-xl text-cocoa flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-dusty" /> Customize Your Recap
                </h3>
                <div>
                  <label className="text-xs text-muted block mb-1">Personal Summary</label>
                  <textarea
                    rows={4}
                    value={summaryText}
                    onChange={(e) => setSummaryText(e.target.value)}
                    placeholder="Write a reflection on how this chapter felt..."
                    className="dearly-input"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted block mb-1">
                    {mode === 'monthly' ? 'Personal Achievements (one per line)' : 'Growth Highlights (one per line)'}
                  </label>
                  <textarea
                    rows={5}
                    value={achievementsText}
                    onChange={(e) => setAchievementsText(e.target.value)}
                    placeholder="Finished a creative project&#10;Started morning walks"
                    className="dearly-input"
                  />
                </div>
                <button type="button" onClick={handleSaveNotes} disabled={saving} className="dearly-btn-primary w-full">
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Save className="w-4 h-4" /> Save Recap Edits</>}
                </button>
              </div>
            </div>
          </div>
        )
      )}
    </div>
  );
}
