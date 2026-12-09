import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { ArrowLeft, ArrowRight, Calendar, ExternalLink, Maximize2, Sparkles, X } from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { EmptyState, LoadingState } from '../components/UI';

export default function OnThisDayPage() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [day, setDay] = useState(now.getDate());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [fullscreenPhoto, setFullscreenPhoto] = useState(null);

  const loadMemories = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/on-this-day', { params: { month, day } });
      setData(res.data);
      setActiveIndex(0);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [month, day]);

  useEffect(() => {
    loadMemories();
  }, [loadMemories]);

  const items = data?.items || [];
  const activeItem = items[activeIndex] || null;
  const dateLabel = format(new Date(now.getFullYear(), month - 1, day), 'MMMM do');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa">On This Day</h1>
          <p className="text-sm text-muted">
            Rediscover moments from {dateLabel} across the years.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="dearly-input w-auto"
          >
            {Array.from({ length: 12 }).map((_, i) => (
              <option key={i + 1} value={i + 1}>
                {format(new Date(2026, i, 1), 'MMMM')}
              </option>
            ))}
          </select>
          <input
            type="number"
            min="1"
            max="31"
            value={day}
            onChange={(e) => setDay(Math.min(31, Math.max(1, Number(e.target.value) || 1)))}
            className="dearly-input w-20"
          />
        </div>
      </div>

      {loading ? (
        <LoadingState label="Looking back through your calendar..." />
      ) : items.length === 0 ? (
        <EmptyState
          title={`Nothing archived on ${dateLabel} yet`}
          description="Keep writing diary entries, adding photos, or logging milestones—next year this page will bloom with memories."
        />
      ) : (
        <div className="space-y-8">
          {/* Spotlight Carousel Comparison */}
          {activeItem && (
            <div className="dearly-card p-6 sm:p-8 bg-gradient-to-br from-blush/35 via-cream to-lavender/35 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/85 text-xs font-medium text-dusty">
                  <Sparkles className="w-3.5 h-3.5" />
                  {now.getFullYear() - activeItem.year === 0
                    ? `Today in ${activeItem.year}`
                    : now.getFullYear() - activeItem.year === 1
                    ? 'On this day, 1 year ago'
                    : `On this day, ${now.getFullYear() - activeItem.year} years ago`}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={activeIndex === 0}
                    onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                    className="dearly-btn-soft p-2 disabled:opacity-40"
                    aria-label="Previous memory"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs text-muted">
                    {activeIndex + 1} / {items.length}
                  </span>
                  <button
                    type="button"
                    disabled={activeIndex >= items.length - 1}
                    onClick={() => setActiveIndex((i) => Math.min(items.length - 1, i + 1))}
                    className="dearly-btn-soft p-2 disabled:opacity-40"
                    aria-label="Next memory"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid md:grid-cols-12 gap-6 items-center">
                {activeItem.mediaUrl && (
                  <div className="md:col-span-5 relative group">
                    {activeItem.mediaType === 'video' ? (
                      <video
                        src={resolveMediaUrl(activeItem.mediaUrl)}
                        controls
                        className="rounded-2xl max-h-64 w-full object-cover"
                      />
                    ) : (
                      <>
                        <img
                          src={resolveMediaUrl(activeItem.mediaUrl)}
                          alt={activeItem.title}
                          className="rounded-2xl max-h-64 w-full object-cover border-4 border-white shadow-polaroid"
                        />
                        <button
                          type="button"
                          onClick={() => setFullscreenPhoto(activeItem.mediaUrl)}
                          className="absolute bottom-3 right-3 p-2 rounded-full bg-white/85 text-cocoa shadow hover:scale-105 transition"
                          title="Full-screen photo"
                        >
                          <Maximize2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                )}
                <div className={`${activeItem.mediaUrl ? 'md:col-span-7' : 'md:col-span-12'} space-y-3`}>
                  <p className="text-xs uppercase tracking-wider text-dusty font-semibold">
                    {activeItem.type} · {format(new Date(activeItem.date), 'MMMM d, yyyy')}
                  </p>
                  <h2 className="font-serif text-2xl sm:text-3xl text-cocoa">{activeItem.title}</h2>
                  {activeItem.subtitle && <p className="text-xs text-muted">{activeItem.subtitle}</p>}
                  {activeItem.description && (
                    <p className="text-sm text-cocoa/85 leading-relaxed line-clamp-5">{activeItem.description}</p>
                  )}
                  <Link to={activeItem.link} className="dearly-btn-primary text-xs mt-2">
                    Revisit Original Memory <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          )}

          {/* Year-by-year Timeline Comparison */}
          <div className="space-y-6 border-l-2 border-roseSoft/60 pl-6 ml-3">
            {(data?.years || []).map((group) => (
              <div key={group.year} className="space-y-3 relative">
                <span className="w-3.5 h-3.5 rounded-full bg-dusty absolute -left-[32px] top-1.5 ring-4 ring-cream" />
                <h3 className="font-serif text-xl text-cocoa flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-dusty" /> {group.label} ({group.year})
                </h3>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {group.items.map((item) => (
                    <div key={`${item.type}-${item.id}`} className="dearly-card p-4 space-y-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-blush/65 text-[10px] uppercase tracking-wider text-cocoa">
                        {item.type}
                      </span>
                      <h4 className="font-serif text-lg text-cocoa">{item.title}</h4>
                      {item.description && <p className="text-xs text-muted line-clamp-3">{item.description}</p>}
                      <Link to={item.link} className="inline-flex items-center gap-1 text-xs text-dusty hover:underline">
                        Open <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {fullscreenPhoto && (
        <div className="fixed inset-0 z-50 bg-cocoa/90 flex items-center justify-center p-6">
          <button
            type="button"
            onClick={() => setFullscreenPhoto(null)}
            className="absolute top-5 right-5 p-2 rounded-full bg-cream/20 text-cream"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={resolveMediaUrl(fullscreenPhoto)}
            alt="Fullscreen memory"
            className="max-h-[88vh] max-w-full rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
