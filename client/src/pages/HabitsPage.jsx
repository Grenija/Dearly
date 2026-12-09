import { useCallback, useEffect, useState } from 'react';
import { format, subDays } from 'date-fns';
import { Bell, Check, Heart, Loader2, Plus, Sparkles, Trash2 } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingState, Modal } from '../components/UI';

const GENTLE_PRESETS = [
  { title: 'Drink water', icon: '💧', category: 'Hydration' },
  { title: 'Read 15 pages', icon: '📖', category: 'Mind' },
  { title: 'Gentle movement', icon: '🌿', category: 'Body' },
  { title: 'Evening skincare', icon: '🌸', category: 'Care' },
  { title: 'Sleep early', icon: '🌙', category: 'Rest' },
  { title: '5-min meditation', icon: '🕯️', category: 'Calm' },
  { title: 'Take mindful breaks', icon: '☕', category: 'Rest' },
];

export default function HabitsPage() {
  const { showToast } = useToast();
  const [habits, setHabits] = useState([]);
  const [stats, setStats] = useState(null);
  const [todayKey, setTodayKey] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    icon: '🌸',
    category: 'Self-Care',
    targetDaysPerWeek: 5,
    reminderEnabled: false,
    reminderTime: '09:00',
  });

  const loadHabits = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/habits');
      setHabits(data.habits || []);
      setStats(data.stats || null);
      if (data.todayKey) setTodayKey(data.todayKey);
    } catch {
      showToast('Could not load self-care habits.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadHabits();
  }, [loadHabits]);

  const handleToggleDay = async (habitId, dateKey = todayKey) => {
    try {
      await api.post(`/habits/${habitId}/checkin`, { dateKey });
      loadHabits();
    } catch {
      showToast('Could not update check-in.', 'error');
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/habits', form);
      showToast('Gentle habit added ♡');
      setModalOpen(false);
      setForm({
        title: '',
        icon: '🌸',
        category: 'Self-Care',
        targetDaysPerWeek: 5,
        reminderEnabled: false,
        reminderTime: '09:00',
      });
      loadHabits();
    } catch {
      showToast('Could not create habit.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    await api.delete(`/habits/${id}`);
    showToast('Habit removed.');
    loadHabits();
  };

  const last7Days = Array.from({ length: 7 }).map((_, idx) => {
    const d = subDays(new Date(), 6 - idx);
    return {
      key: format(d, 'yyyy-MM-dd'),
      label: format(d, 'EEE'),
      dayNum: format(d, 'd'),
    };
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa">Self-Care & Habit Tracker</h1>
          <p className="text-sm text-muted">
            Tend to your everyday rituals gently—no pressure, no guilt, just soft consistency.
          </p>
        </div>
        <button type="button" onClick={() => setModalOpen(true)} className="dearly-btn-primary">
          <Plus className="w-4 h-4" /> Add Self-Care Ritual
        </button>
      </div>

      {stats && (
        <div className="grid grid-cols-3 gap-4">
          <div className="dearly-card p-5">
            <p className="text-xs text-muted">Completed Today</p>
            <p className="font-serif text-2xl text-cocoa mt-1">
              {stats.completedTodayCount} / {stats.totalHabits}
            </p>
          </div>
          <div className="dearly-card p-5">
            <p className="text-xs text-muted">30-Day Check-ins</p>
            <p className="font-serif text-2xl text-cocoa mt-1">{stats.totalCheckInsThisMonth}</p>
          </div>
          <div className="dearly-card p-5 bg-blush/35 flex items-center gap-3">
            <Heart className="w-5 h-5 text-dusty fill-blush shrink-0" />
            <p className="text-xs text-cocoa">Every gentle step counts, even on quiet days.</p>
          </div>
        </div>
      )}

      {loading ? (
        <LoadingState label="Checking your self-care garden..." />
      ) : habits.length === 0 ? (
        <EmptyState
          title="Begin a gentle routine"
          description="Track water, reading, skincare, walks, meditation, or rest with warm daily check-ins."
          actionLabel="Add First Habit"
          onAction={() => setModalOpen(true)}
        />
      ) : (
        <div className="space-y-4">
          {habits.map((h) => {
            const weekPct = Math.min(100, Math.round((h.weeklyCount / (h.targetDaysPerWeek || 5)) * 100));
            return (
              <div key={h._id} className="dearly-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => handleToggleDay(h._id, todayKey)}
                    className={`w-12 h-12 rounded-2xl border flex items-center justify-center text-xl transition ${
                      h.completedToday
                        ? 'bg-dusty text-cream border-dusty shadow-sm'
                        : 'bg-cream border-roseSoft/50 hover:bg-blush/40'
                    }`}
                    title="Check in today"
                  >
                    {h.completedToday ? <Check className="w-6 h-6" /> : h.icon}
                  </button>
                  <div>
                    <h3 className="font-serif text-xl text-cocoa flex items-center gap-2">
                      <span>{h.title}</span>
                      {h.reminderEnabled && <Bell className="w-3.5 h-3.5 text-dusty" />}
                    </h3>
                    <p className="text-xs text-muted">
                      {h.category} · {h.gentleStreak > 0 ? `${h.gentleStreak} day rhythm ✨` : 'Ready whenever you are'} ·{' '}
                      {h.weeklyCount}/{h.targetDaysPerWeek} this week ({weekPct}%)
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between lg:justify-end gap-4">
                  {/* 7-day calendar dots */}
                  <div className="flex items-center gap-1.5">
                    {last7Days.map((d) => {
                      const done = (h.recentDateKeys || []).includes(d.key);
                      return (
                        <button
                          key={d.key}
                          type="button"
                          onClick={() => handleToggleDay(h._id, d.key)}
                          className={`w-9 h-11 rounded-xl border text-[10px] flex flex-col items-center justify-center transition ${
                            done
                              ? 'bg-sage border-sage text-cocoa font-medium'
                              : 'bg-white border-roseSoft/40 text-muted hover:bg-blush/30'
                          }`}
                        >
                          <span>{d.label}</span>
                          <span>{d.dayNum}</span>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(h._id)}
                    className="p-2 text-muted hover:text-rose-600"
                    aria-label="Delete habit"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Self-Care Habit">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="text-xs text-muted block mb-1.5">Gentle suggestions</label>
            <div className="flex flex-wrap gap-1.5">
              {GENTLE_PRESETS.map((p) => (
                <button
                  key={p.title}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, title: p.title, icon: p.icon, category: p.category }))}
                  className="px-3 py-1 rounded-full text-xs bg-white border border-roseSoft/50 text-cocoa hover:bg-blush/35"
                >
                  {p.icon} {p.title}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-3">
            <input
              type="text"
              value={form.icon}
              onChange={(e) => setForm((f) => ({ ...f, icon: e.target.value }))}
              placeholder="Icon"
              className="dearly-input text-center text-lg"
            />
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="Habit name"
              className="dearly-input col-span-3"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              placeholder="Category"
              className="dearly-input"
            />
            <div>
              <label className="text-xs text-muted block mb-1">Gentle weekly goal (days)</label>
              <input
                type="number"
                min="1"
                max="7"
                value={form.targetDaysPerWeek}
                onChange={(e) => setForm((f) => ({ ...f, targetDaysPerWeek: Number(e.target.value) }))}
                className="dearly-input"
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-sm text-cocoa">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.reminderEnabled}
                onChange={(e) => setForm((f) => ({ ...f, reminderEnabled: e.target.checked }))}
              />
              Gentle reminder
            </label>
            {form.reminderEnabled && (
              <input
                type="time"
                value={form.reminderTime}
                onChange={(e) => setForm((f) => ({ ...f, reminderTime: e.target.value }))}
                className="dearly-input w-auto"
              />
            )}
          </div>

          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setModalOpen(false)} className="dearly-btn-soft">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="dearly-btn-primary">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Sparkles className="w-4 h-4" /> Add Habit</>}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
