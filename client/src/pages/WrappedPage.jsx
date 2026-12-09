import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Download, Heart, Lock, Share2, Sparkles } from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useToast } from '../context/ToastContext';
import { LoadingState } from '../components/UI';

const SLIDE_BG = {
  blush: 'from-blush via-cream to-roseSoft/45',
  lavender: 'from-lavender via-cream to-blush/40',
  ivory: 'from-ivory via-cream to-blush/35',
  sage: 'from-sage via-cream to-ivory',
};

export default function WrappedPage() {
  const { showToast } = useToast();
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState('');
  const [excludePrivate, setExcludePrivate] = useState(false);
  const [wrapped, setWrapped] = useState(null);
  const [slideIdx, setSlideIdx] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadWrapped = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/wrapped', {
        params: {
          year,
          month: month || undefined,
          excludePrivate: String(excludePrivate),
        },
      });
      setWrapped(data);
      setSlideIdx(0);
    } catch {
      showToast('Could not generate Dearly Wrapped.', 'error');
    } finally {
      setLoading(false);
    }
  }, [year, month, excludePrivate, showToast]);

  useEffect(() => {
    loadWrapped();
  }, [loadWrapped]);

  const handleDownloadPdf = async () => {
    try {
      const res = await api.get('/wrapped/export', {
        params: { year, month: month || undefined, excludePrivate: String(excludePrivate) },
        responseType: 'blob',
      });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dearly-wrapped-${year}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Dearly Wrapped PDF downloaded ♡');
    } catch {
      showToast('PDF export failed.', 'error');
    }
  };

  const handleShareCard = () => {
    if (!wrapped?.stats) return;
    const text = `My Dearly Wrapped (${wrapped.periodLabel}): ${wrapped.stats.journalCount} diary entries, ${wrapped.stats.photoCount} photos, ${wrapped.stats.booksCompleted} books completed (${wrapped.stats.pagesRead} pages), and ${wrapped.stats.milestonesAchieved} milestones ♡`;
    navigator.clipboard.writeText(text);
    showToast('Shareable Wrapped summary copied ♡');
  };

  const slides = wrapped?.slides || [];
  const activeSlide = slides[slideIdx] || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa">Dearly Wrapped</h1>
          <p className="text-sm text-muted">
            Your real memories, reading hours, cinema moments, and moods woven into an animated story.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" onClick={handleShareCard} className="dearly-btn-soft">
            <Share2 className="w-4 h-4 text-dusty" /> Copy Share Card
          </button>
          <button type="button" onClick={handleDownloadPdf} className="dearly-btn-primary">
            <Download className="w-4 h-4" /> Download PDF
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="dearly-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="dearly-input w-auto">
            {(wrapped?.availableYears || [new Date().getFullYear()]).map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <select value={month} onChange={(e) => setMonth(e.target.value)} className="dearly-input w-auto">
            <option value="">Full Year</option>
            {Array.from({ length: 12 }).map((_, i) => (
              <option key={i + 1} value={i + 1}>
                {new Date(2026, i, 1).toLocaleString('en-US', { month: 'long' })}
              </option>
            ))}
          </select>
        </div>
        <label className="inline-flex items-center gap-2 text-xs text-cocoa cursor-pointer">
          <input
            type="checkbox"
            checked={excludePrivate}
            onChange={(e) => setExcludePrivate(e.target.checked)}
          />
          <Lock className="w-3.5 h-3.5 text-dusty" /> Exclude private entries (for sharing)
        </label>
      </div>

      {loading ? (
        <LoadingState label="Crafting your Dearly Wrapped story..." />
      ) : (
        activeSlide && (
          <div className="space-y-6">
            {/* Animated Slide Stage */}
            <div className="relative max-w-3xl mx-auto">
              <div className="flex justify-center gap-2 mb-4">
                {slides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSlideIdx(idx)}
                    className={`h-2 rounded-full transition-all ${
                      idx === slideIdx ? 'w-10 bg-dusty' : 'w-3 bg-roseSoft/60'
                    }`}
                    aria-label={`Slide ${idx + 1}`}
                  />
                ))}
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeSlide.id}
                  initial={{ opacity: 0, x: 30, scale: 0.98 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: -30, scale: 0.98 }}
                  transition={{ duration: 0.35 }}
                  className={`dearly-card min-h-[380px] p-8 sm:p-12 bg-gradient-to-br ${
                    SLIDE_BG[activeSlide.theme] || SLIDE_BG.blush
                  } flex flex-col items-center justify-center text-center space-y-5`}
                >
                  <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.22em] text-dusty font-semibold">
                    <Sparkles className="w-3.5 h-3.5" /> {activeSlide.eyebrow}
                  </span>
                  <h2 className="font-serif text-3xl sm:text-4xl text-cocoa max-w-xl">{activeSlide.title}</h2>
                  {activeSlide.stat && (
                    <div className="py-2">
                      <p className="font-serif text-5xl sm:text-6xl text-dusty">{activeSlide.stat}</p>
                      <p className="text-sm text-muted mt-2">{activeSlide.statLabel}</p>
                    </div>
                  )}

                  {activeSlide.photos?.length > 0 && (
                    <div className="grid grid-cols-3 gap-3 max-w-lg w-full pt-2">
                      {activeSlide.photos.slice(0, 3).map((p) => (
                        <div key={p._id} className="polaroid-frame">
                          <img
                            src={resolveMediaUrl(p.mediaUrl)}
                            alt={p.title}
                            className="h-24 w-full object-cover rounded-sm"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {activeSlide.highlights?.length > 0 && (
                    <div className="grid sm:grid-cols-2 gap-3 w-full max-w-lg text-left">
                      {activeSlide.highlights.map((h, i) => (
                        <div key={i} className="rounded-2xl bg-white/80 p-3.5 border border-roseSoft/40">
                          <p className="font-serif text-base text-cocoa">{h.title}</p>
                          <p className="text-xs text-dusty">{h.subtitle}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>

              <div className="flex items-center justify-between mt-4">
                <button
                  type="button"
                  disabled={slideIdx === 0}
                  onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                  className="dearly-btn-soft disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" /> Previous
                </button>
                <span className="text-xs text-muted">
                  Slide {slideIdx + 1} of {slides.length}
                </span>
                <button
                  type="button"
                  disabled={slideIdx >= slides.length - 1}
                  onClick={() => setSlideIdx((i) => Math.min(slides.length - 1, i + 1))}
                  className="dearly-btn-primary disabled:opacity-40"
                >
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Full Real Statistics Grid */}
            {wrapped?.stats && (
              <div className="dearly-card p-6 space-y-4">
                <h3 className="font-serif text-xl text-cocoa flex items-center gap-2">
                  <Heart className="w-4 h-4 text-dusty fill-blush" /> Complete {wrapped.periodLabel} Breakdown
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 text-center">
                  {[
                    ['Diary Entries', wrapped.stats.journalCount],
                    ['Photos', wrapped.stats.photoCount],
                    ['Videos', wrapped.stats.videoCount],
                    ['Books Finished', wrapped.stats.booksCompleted],
                    ['Pages Read', wrapped.stats.pagesRead],
                    ['Movies & Series', wrapped.stats.moviesWatched + wrapped.stats.seriesCompleted],
                  ].map(([lbl, val]) => (
                    <div key={lbl} className="rounded-2xl bg-cream p-3.5 border border-roseSoft/35">
                      <p className="font-serif text-2xl text-cocoa">{val}</p>
                      <p className="text-[11px] text-muted">{lbl}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
}
