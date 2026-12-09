import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  format,
  getDay,
  isToday,
  startOfMonth,
  subMonths,
} from 'date-fns';
import { BookOpen, ChevronLeft, ChevronRight, Film, Image as ImageIcon, Lock, PenLine, Plus, Sparkles } from 'lucide-react';
import api from '../services/api';
import { LoadingState } from '../components/UI';

const TYPE_BADGE = {
  journal: { icon: PenLine, bg: 'bg-blush text-cocoa', label: 'Diary' },
  memory: { icon: ImageIcon, bg: 'bg-lavender text-cocoa', label: 'Photo/Video' },
  milestone: { icon: Sparkles, bg: 'bg-sage text-cocoa', label: 'Milestone' },
  letter: { icon: Lock, bg: 'bg-ivory text-cocoa', label: 'Time Capsule' },
  book: { icon: BookOpen, bg: 'bg-blush/60 text-cocoa', label: 'Reading' },
  media: { icon: Film, bg: 'bg-lavender/70 text-cocoa', label: 'Watched' },
};

export default function CalendarPage() {
  const [searchParams] = useSearchParams();
  const initialDate = searchParams.get('date');

  const [cursor, setCursor] = useState(() => (initialDate ? new Date(`${initialDate}T12:00:00`) : new Date()));
  const [selectedDay, setSelectedDay] = useState(() => initialDate || format(new Date(), 'yyyy-MM-dd'));
  const [eventsByDay, setEventsByDay] = useState({});
  const [loading, setLoading] = useState(true);

  const loadMonth = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/calendar', {
        params: { year: cursor.getFullYear(), month: cursor.getMonth() + 1 },
      });
      setEventsByDay(data.eventsByDay || {});
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [cursor]);

  useEffect(() => {
    loadMonth();
  }, [loadMonth]);

  const monthStart = startOfMonth(cursor);
  const days = eachDayOfInterval({ start: monthStart, end: endOfMonth(cursor) });
  const blanks = Array.from({ length: getDay(monthStart) });
  const selectedEvents = eventsByDay[selectedDay] || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa">Memory Calendar</h1>
          <p className="text-sm text-muted">Click any date to revisit memories or add a new page.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCursor((c) => subMonths(c, 1))}
            className="dearly-btn-soft p-2.5"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-serif text-xl text-cocoa px-3 min-w-[160px] text-center">
            {format(cursor, 'MMMM yyyy')}
          </span>
          <button
            type="button"
            onClick={() => setCursor((c) => addMonths(c, 1))}
            className="dearly-btn-soft p-2.5"
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 dearly-card p-5">
          {loading ? (
            <LoadingState label="Loading calendar memories..." />
          ) : (
            <>
              <div className="grid grid-cols-7 gap-2 text-center text-xs text-muted mb-3">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d} className="font-medium py-1">
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-2">
                {blanks.map((_, i) => (
                  <div key={`b-${i}`} className="h-20 rounded-2xl bg-cream/40" />
                ))}
                {days.map((day) => {
                  const key = format(day, 'yyyy-MM-dd');
                  const dayEvents = eventsByDay[key] || [];
                  const isSel = selectedDay === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedDay(key)}
                      className={`h-20 rounded-2xl p-2 text-left flex flex-col justify-between border transition ${
                        isSel
                          ? 'bg-blush/55 border-dusty shadow-sm'
                          : isToday(day)
                          ? 'bg-lavender/40 border-roseSoft'
                          : 'bg-white/80 border-roseSoft/30 hover:bg-blush/25'
                      }`}
                    >
                      <span className={`text-xs font-medium ${isToday(day) ? 'text-dusty font-bold' : 'text-cocoa'}`}>
                        {format(day, 'd')}
                      </span>
                      {dayEvents.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {dayEvents.slice(0, 4).map((ev, idx) => (
                            <span
                              key={idx}
                              className="w-2 h-2 rounded-full bg-dusty"
                              title={ev.title}
                            />
                          ))}
                          {dayEvents.length > 4 && (
                            <span className="text-[10px] text-muted">+{dayEvents.length - 4}</span>
                          )}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Selected Date Drawer */}
        <div className="lg:col-span-4 dearly-card p-6 space-y-5 h-fit">
          <div>
            <p className="text-xs uppercase tracking-widest text-dusty font-semibold">Selected Date</p>
            <h2 className="font-serif text-2xl text-cocoa mt-1">
              {format(new Date(`${selectedDay}T12:00:00`), 'EEEE, MMM d')}
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link to={`/app/diary?new=1&date=${selectedDay}`} className="dearly-btn-primary text-xs">
              <Plus className="w-3.5 h-3.5" /> Add Diary Entry
            </Link>
            <Link to="/app/milestones" className="dearly-btn-soft text-xs">
              <Sparkles className="w-3.5 h-3.5 text-dusty" /> Add Milestone
            </Link>
          </div>

          {selectedEvents.length === 0 ? (
            <p className="text-sm text-muted py-6">No memories logged on this day yet.</p>
          ) : (
            <div className="space-y-3">
              {selectedEvents.map((ev, i) => {
                const cfg = TYPE_BADGE[ev.type] || TYPE_BADGE.journal;
                const Icon = cfg.icon;
                const dest =
                  ev.type === 'journal'
                    ? `/app/diary?id=${ev.id}`
                    : ev.type === 'memory'
                    ? '/app/gallery'
                    : ev.type === 'milestone'
                    ? '/app/milestones'
                    : ev.type === 'letter'
                    ? '/app/time-capsule'
                    : ev.type === 'book'
                    ? '/app/books'
                    : '/app/media';
                return (
                  <Link
                    key={i}
                    to={dest}
                    className="block rounded-2xl bg-cream border border-roseSoft/40 p-3.5 hover:bg-blush/25 transition"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] inline-flex items-center gap-1 ${cfg.bg}`}>
                        <Icon className="w-3 h-3" /> {cfg.label}
                      </span>
                      {ev.meta && <span className="text-[11px] text-muted">{ev.meta}</span>}
                    </div>
                    <p className="font-medium text-sm text-cocoa">{ev.title}</p>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
