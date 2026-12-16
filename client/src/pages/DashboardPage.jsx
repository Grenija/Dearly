import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, getDay, isToday } from 'date-fns';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CalendarDays,
  CheckSquare,
  Eye,
  EyeOff,
  Film,
  Heart,
  Image as ImageIcon,
  Lock,
  Mic,
  PenLine,
  SlidersHorizontal,
  Sparkles,
  Unlock,
} from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api, { resolveMediaUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getGreeting } from '../utils/constants';
import { LoadingState, Modal } from '../components/UI';
import { RibbonBow } from '../components/Decorations';

const DEFAULT_WIDGETS = [
  { id: 'prompt', label: "Today's Journal Prompt", enabled: true },
  { id: 'onThisDay', label: 'On This Day', enabled: true },
  { id: 'memoryJar', label: 'Memory Jar', enabled: true },
  { id: 'monthlyStats', label: 'Monthly Statistics', enabled: true },
  { id: 'recentDiary', label: 'Recent Diary Pages', enabled: true },
  { id: 'recentPhotos', label: 'Recent Polaroids', enabled: true },
  { id: 'readingProgress', label: 'Reading Progress', enabled: true },
  { id: 'watchlist', label: 'Watchlist', enabled: true },
  { id: 'milestones', label: 'Upcoming Milestones', enabled: true },
  { id: 'futureLetters', label: 'Future Letters', enabled: true },
  { id: 'visionBoard', label: 'Vision Board', enabled: true },
  { id: 'dailyReflection', label: "Today's Reflection & Mood", enabled: true },
];

export default function DashboardPage() {
  const { user, updateUserState } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [onThisDayCount, setOnThisDayCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [customOpen, setCustomOpen] = useState(false);

  const [widgets, setWidgets] = useState(
    user?.preferences?.dashboardWidgets?.length ? user.preferences.dashboardWidgets : DEFAULT_WIDGETS
  );
  const [layoutMode, setLayoutMode] = useState(user?.preferences?.dashboardLayout || 'cozy');

  useEffect(() => {
    if (user?.preferences?.dashboardWidgets?.length) {
      setWidgets(user.preferences.dashboardWidgets);
    }
    if (user?.preferences?.dashboardLayout) {
      setLayoutMode(user.preferences.dashboardLayout);
    }
  }, [user]);

  useEffect(() => {
    Promise.all([api.get('/dashboard'), api.get('/on-this-day')])
      .then(([dashRes, otdRes]) => {
        setData(dashRes.data);
        setOnThisDayCount(otdRes.data?.totalCount || 0);
      })
      .catch(() => null)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState label="Preparing your morning pages..." />;

  const now = new Date();
  const monthDays = eachDayOfInterval({ start: startOfMonth(now), end: endOfMonth(now) });
  const leadingBlanks = Array.from({ length: getDay(startOfMonth(now)) });
  const firstName = user?.name?.split(' ')[0] || 'Lovely';

  const isVisible = (id) => {
    const w = widgets.find((x) => x.id === id);
    return w ? w.enabled !== false : true;
  };

  const toggleWidget = (idx) => {
    setWidgets((prev) => prev.map((w, i) => (i === idx ? { ...w, enabled: !w.enabled } : w)));
  };

  const moveWidget = (idx, dir) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= widgets.length) return;
    const copy = [...widgets];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    setWidgets(copy);
  };

  const saveCustomization = async () => {
    try {
      const res = await api.put('/auth/profile', {
        preferences: {
          dashboardWidgets: widgets,
          dashboardLayout: layoutMode,
        },
      });
      updateUserState(res.data.user);
      setCustomOpen(false);
      showToast('Dashboard layout saved ♡');
    } catch {
      showToast('Could not save dashboard layout.', 'error');
    }
  };

  const renderWidget = (w) => {
    if (!w.enabled) return null;

    switch (w.id) {
      case 'prompt':
        return (
          <div key={w.id} className="dearly-card p-5 bg-gradient-to-r from-blush/35 to-cream flex items-center justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-widest text-dusty font-semibold">Today&apos;s Journal Prompt</p>
              <p className="font-editorial italic text-xl text-cocoa mt-1">
                “What small detail made today feel gentler?”
              </p>
            </div>
            <Link to="/app/diary?new=1" className="dearly-btn-primary text-xs shrink-0">
              Write About Today
            </Link>
          </div>
        );

      case 'onThisDay':
        return (
          <Link
            key={w.id}
            to="/app/on-this-day"
            className="dearly-card p-5 flex items-center justify-between hover:bg-white transition"
          >
            <div>
              <p className="text-xs uppercase tracking-widest text-dusty font-semibold">On This Day</p>
              <p className="font-serif text-xl text-cocoa mt-1">
                {onThisDayCount > 0 ? `${onThisDayCount} memory found on today's date` : 'Revisit past years'}
              </p>
            </div>
            <Sparkles className="w-6 h-6 text-dusty" />
          </Link>
        );

      case 'memoryJar':
        return (
          <Link
            key={w.id}
            to="/app/memory-jar"
            className="dearly-card p-5 flex items-center justify-between bg-gradient-to-br from-lavender/35 to-cream hover:bg-white transition"
          >
            <div>
              <p className="text-xs uppercase tracking-widest text-dusty font-semibold">Virtual Memory Jar</p>
              <p className="font-serif text-xl text-cocoa mt-1">
                {data?.memoryJarCount || 0} folded happy notes
              </p>
            </div>
            <Heart className="w-6 h-6 text-dusty fill-blush" />
          </Link>
        );

      case 'monthlyStats':
        return (
          <div key={w.id} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Entries This Month', value: data?.monthlyStats?.entriesCount || 0, icon: PenLine, bg: 'bg-blush/45' },
              { label: 'Photos & Videos', value: data?.monthlyStats?.memoriesCount || 0, icon: ImageIcon, bg: 'bg-lavender/50' },
              { label: 'Books Completed', value: data?.monthlyStats?.booksCompleted || 0, icon: BookOpen, bg: 'bg-sage/55' },
              { label: 'Films & Shows', value: data?.monthlyStats?.mediaCompleted || 0, icon: Film, bg: 'bg-ivory' },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div key={stat.label} className="dearly-card p-5 flex items-center gap-4">
                  <div className={`w-11 h-11 rounded-2xl ${stat.bg} flex items-center justify-center shrink-0`}>
                    <Icon className="w-5 h-5 text-cocoa" />
                  </div>
                  <div>
                    <p className="font-serif text-2xl text-cocoa">{stat.value}</p>
                    <p className="text-xs text-muted">{stat.label}</p>
                  </div>
                </div>
              );
            })}
          </div>
        );

      case 'recentDiary':
        return (
          <div key={w.id} className="dearly-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl text-cocoa">Recent Diary Pages</h2>
              <Link to="/app/diary" className="text-sm text-dusty hover:underline">
                Open Diary
              </Link>
            </div>
            {data?.recentEntries?.length ? (
              <div className="grid sm:grid-cols-2 gap-4">
                {data.recentEntries.map((entry) => (
                  <Link
                    key={entry._id}
                    to={`/app/diary?id=${entry._id}`}
                    className="rounded-2xl border border-roseSoft/40 bg-cream/70 p-4 hover:bg-blush/25 transition space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs text-muted">
                      <span>{format(new Date(entry.entryDate), 'MMM d, yyyy')}</span>
                      <span className="px-2 py-0.5 rounded-full bg-blush/70 text-cocoa">{entry.mood}</span>
                    </div>
                    <h3 className="font-serif text-lg text-cocoa line-clamp-1">{entry.title}</h3>
                    <p className="text-xs text-cocoa/75 line-clamp-2">{entry.plainText || 'Attached media memory'}</p>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted py-2">Your recent diary entries will appear here.</p>
            )}
          </div>
        );

      case 'recentPhotos':
        return (
          <div key={w.id} className="dearly-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl text-cocoa">Recent Polaroids</h2>
              <Link to="/app/gallery" className="text-sm text-dusty hover:underline">
                View Gallery
              </Link>
            </div>
            {data?.recentMemories?.length ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {data.recentMemories.map((mem) => (
                  <Link key={mem._id} to="/app/gallery" className="polaroid-frame hover:-translate-y-1 transition">
                    <div className="aspect-square overflow-hidden rounded-sm bg-blush/30">
                      <img src={resolveMediaUrl(mem.mediaUrl)} alt={mem.title} className="w-full h-full object-cover" />
                    </div>
                    <p className="text-xs font-editorial italic text-cocoa text-center mt-2 truncate">{mem.title}</p>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted py-2">Upload favorite photos to see them framed here.</p>
            )}
          </div>
        );

      case 'readingProgress':
        return (
          <div key={w.id} className="dearly-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl text-cocoa flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-dusty" /> Currently Reading
              </h3>
              <Link to="/app/life?tab=reading" className="text-xs text-dusty hover:underline">
                All Books
              </Link>
            </div>
            {data?.currentlyReading?.length ? (
              <div className="grid sm:grid-cols-2 gap-3">
                {data.currentlyReading.map((b) => (
                  <div key={b._id} className="rounded-2xl bg-cream p-3.5 border border-roseSoft/35 space-y-1.5">
                    <p className="font-medium text-sm text-cocoa truncate">{b.title}</p>
                    <p className="text-xs text-muted">{b.author}</p>
                    <div className="w-full h-1.5 bg-blush/50 rounded-full overflow-hidden">
                      <div className="h-full bg-dusty rounded-full" style={{ width: `${b.progressPercent || 0}%` }} />
                    </div>
                    <p className="text-[11px] text-muted text-right">{b.progressPercent || 0}% complete</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted">No books currently on your nightstand.</p>
            )}
          </div>
        );

      case 'watchlist':
        return (
          <div key={w.id} className="dearly-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl text-cocoa flex items-center gap-2">
                <Film className="w-4 h-4 text-dusty" /> Watchlist
              </h3>
              <Link to="/app/life?tab=media" className="text-xs text-dusty hover:underline">
                All Media
              </Link>
            </div>
            {data?.currentlyWatching?.length ? (
              <div className="grid sm:grid-cols-2 gap-3">
                {data.currentlyWatching.map((m) => (
                  <div key={m._id} className="rounded-2xl bg-cream p-3.5 border border-roseSoft/35">
                    <p className="font-medium text-sm text-cocoa truncate">{m.title}</p>
                    <p className="text-xs text-muted mt-0.5">
                      {m.category} · {m.genre}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted">Nothing on your watchlist right now.</p>
            )}
          </div>
        );

      case 'milestones':
        return (
          <div key={w.id} className="dearly-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl text-cocoa flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-dusty" /> Upcoming Milestones
              </h3>
              <Link to="/app/life?tab=milestones" className="text-xs text-dusty hover:underline">
                View all
              </Link>
            </div>
            {data?.upcomingMilestones?.length ? (
              <div className="grid sm:grid-cols-2 gap-2.5">
                {data.upcomingMilestones.slice(0, 4).map((m) => (
                  <div key={m._id} className="rounded-2xl bg-cream p-3 border border-roseSoft/35">
                    <p className="text-sm font-medium text-cocoa">{m.title}</p>
                    <p className="text-xs text-muted">
                      {format(new Date(m.eventDate), 'MMM d, yyyy')} · {m.category}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted">No upcoming milestones scheduled.</p>
            )}
          </div>
        );

      case 'futureLetters':
        return (
          <div key={w.id} className="dearly-card p-5 space-y-3 bg-gradient-to-br from-lavender/35 to-cream">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl text-cocoa">Time Capsules & Open When</h3>
              <Link to="/app/time-capsule" className="text-xs text-dusty hover:underline">
                Open Vault
              </Link>
            </div>
            {data?.futureLetters?.length ? (
              <div className="grid sm:grid-cols-2 gap-2.5">
                {data.futureLetters.slice(0, 4).map((letter) => (
                  <Link
                    key={letter._id}
                    to="/app/time-capsule"
                    className="flex items-center gap-3 rounded-2xl bg-white/80 p-3 border border-lavender"
                  >
                    {letter.isLocked ? (
                      <Lock className="w-4 h-4 text-dusty shrink-0" />
                    ) : (
                      <Unlock className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-cocoa truncate">{letter.title}</p>
                      <p className="text-xs text-muted">
                        {letter.isLocked
                          ? letter.unlockMode === 'manual'
                            ? 'Open When Envelope'
                            : `Unlocks ${format(new Date(letter.unlockDate), 'MMM d, yyyy')}`
                          : 'Ready to read ♡'}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted">Write a letter to your future self.</p>
            )}
          </div>
        );

      case 'visionBoard':
      case 'bucketList':
        return (
          <Link
            key={w.id}
            to="/app/life?tab=vision-board"
            className="dearly-card p-5 flex items-center justify-between hover:bg-white transition"
          >
            <div>
              <p className="text-xs uppercase tracking-widest text-dusty font-semibold">Vision Board</p>
              <p className="font-serif text-xl text-cocoa mt-1">Dream boards, quotes &amp; visual inspiration</p>
            </div>
            <CheckSquare className="w-6 h-6 text-dusty" />
          </Link>
        );

      case 'dailyReflection':
        return (
          <div key={w.id} className="dearly-card p-5 space-y-3">
            <h3 className="font-serif text-xl text-cocoa flex items-center gap-2">
              <Heart className="w-4 h-4 text-dusty" /> Monthly Moods & Reflection
            </h3>
            {data?.monthlyStats?.moodBreakdown?.length ? (
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.monthlyStats.moodBreakdown}>
                    <XAxis dataKey="mood" tick={{ fontSize: 10, fill: '#68545A' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#A99AA0' }} width={24} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#E8B8C8" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-xs text-muted py-4 text-center">Write entries this month to view mood trends.</p>
            )}
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className={layoutMode === 'compact' ? 'space-y-4' : 'space-y-7'}>
      {/* Greeting & Daily Quote Banner */}
      <section className="dearly-card p-6 sm:p-8 bg-gradient-to-br from-blush/45 via-cream to-lavender/45 relative overflow-hidden">
        <RibbonBow className="w-10 h-10 text-dusty/80 absolute top-5 right-6 hidden sm:block" />
        <div className="max-w-3xl space-y-2">
          <p className="text-xs uppercase tracking-[0.16em] text-dusty font-semibold">
            {format(now, 'EEEE, MMMM do, yyyy')}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl text-cocoa">{getGreeting(firstName)}</h1>
          <p className="text-sm sm:text-base text-cocoa/80">
            Your little corner of the world, filled with everything that makes you, you.
          </p>
          {data?.dailyQuote && (
            <blockquote className="pt-3 font-editorial italic text-lg sm:text-xl text-cocoa/90 border-l-2 border-dusty/50 pl-4 mt-3">
              “{data.dailyQuote.text}”
            </blockquote>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 mt-6">
          <div className="flex flex-wrap gap-2.5">
            <Link to="/app/memories?tab=journal&new=1" className="dearly-btn-primary">
              <PenLine className="w-4 h-4" /> New Diary Entry
            </Link>
            <Link to="/app/memories?tab=gallery&upload=1" className="dearly-btn-soft">
              <ImageIcon className="w-4 h-4 text-dusty" /> Upload Photos
            </Link>
            <Link to="/app/memories?tab=voice&new=1" className="dearly-btn-soft">
              <Mic className="w-4 h-4 text-dusty" /> Voice Note
            </Link>
            <Link to="/app/time-capsule?new=1" className="dearly-btn-soft">
              <Lock className="w-4 h-4 text-dusty" /> Seal Future Letter
            </Link>
          </div>
          <button type="button" onClick={() => setCustomOpen(true)} className="dearly-btn-soft text-xs">
            <SlidersHorizontal className="w-3.5 h-3.5 text-dusty" /> Customize Dashboard
          </button>
        </div>
      </section>

      {/* Main Customizable Layout */}
      <div className={`grid gap-6 ${layoutMode === 'editorial' ? 'lg:grid-cols-1' : 'lg:grid-cols-12'}`}>
        <div className={`${layoutMode === 'editorial' ? '' : 'lg:col-span-8'} space-y-6`}>
          {widgets.map((w) => renderWidget(w))}
        </div>

        {layoutMode !== 'editorial' && (
          <div className="lg:col-span-4 space-y-6">
            <div className="dearly-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-xl text-cocoa flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-dusty" /> {format(now, 'MMMM yyyy')}
                </h3>
                <Link to="/app/collections?tab=calendar" className="text-xs text-dusty hover:underline">
                  Full Calendar
                </Link>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-muted">
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, idx) => (
                  <span key={idx} className="py-1 font-medium">
                    {d}
                  </span>
                ))}
                {leadingBlanks.map((_, i) => (
                  <span key={`b-${i}`} />
                ))}
                {monthDays.map((day) => (
                  <Link
                    key={day.toISOString()}
                    to={`/app/collections?tab=calendar&date=${format(day, 'yyyy-MM-dd')}`}
                    className={`py-1.5 rounded-full text-xs transition ${
                      isToday(day) ? 'bg-dusty text-cream font-semibold' : 'text-cocoa hover:bg-blush/50'
                    }`}
                  >
                    {format(day, 'd')}
                  </Link>
                ))}
              </div>
            </div>

            {isVisible('memoryJar') && (
              <div className="dearly-card p-5 space-y-2.5 bg-gradient-to-br from-blush/35 to-cream">
                <h3 className="font-serif text-xl text-cocoa">Quick Rediscovery</h3>
                <div className="flex flex-col gap-2 text-xs">
                  <Link to="/app/memories?tab=on-this-day" className="dearly-btn-soft justify-start">
                    <Sparkles className="w-3.5 h-3.5 text-dusty" /> On This Day
                  </Link>
                  <Link to="/app/time-machine" className="dearly-btn-soft justify-start">
                    <CalendarDays className="w-3.5 h-3.5 text-dusty" /> Dearly Time Machine
                  </Link>
                  <Link to="/app/collections?tab=wrapped" className="dearly-btn-soft justify-start">
                    <Heart className="w-3.5 h-3.5 text-dusty" /> Dearly Wrapped
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Customize Dashboard Modal */}
      <Modal
        open={customOpen}
        onClose={() => setCustomOpen(false)}
        title="Customize Your Dashboard"
        subtitle="Reorder widgets, hide sections, or switch your preferred layout."
      >
        <div className="space-y-5">
          <div>
            <label className="text-xs text-muted block mb-2">Layout Style</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'cozy', label: 'Cozy Two-Column' },
                { id: 'editorial', label: 'Editorial Single' },
                { id: 'compact', label: 'Compact Cozy' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setLayoutMode(m.id)}
                  className={`py-2 px-3 rounded-2xl border text-xs transition ${
                    layoutMode === m.id ? 'bg-blush border-dusty text-cocoa font-medium' : 'bg-white border-roseSoft/45'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {widgets.map((w, idx) => (
              <div
                key={w.id}
                className="flex items-center justify-between rounded-2xl bg-cream border border-roseSoft/40 px-4 py-2.5 text-xs"
              >
                <span className={w.enabled ? 'text-cocoa font-medium' : 'text-muted line-through'}>{w.label}</span>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => toggleWidget(idx)} className="p-1.5 text-dusty">
                    {w.enabled ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveWidget(idx, -1)}
                    className="p-1.5 text-muted disabled:opacity-30"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === widgets.length - 1}
                    onClick={() => moveWidget(idx, 1)}
                    className="p-1.5 text-muted disabled:opacity-30"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setCustomOpen(false)} className="dearly-btn-soft">
              Cancel
            </button>
            <button type="button" onClick={saveCustomization} className="dearly-btn-primary">
              Save Layout
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
