import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Award, Bell, Calendar, CheckCircle2, Loader2, PenLine, Plus, Repeat, Sparkles, Trash2 } from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useToast } from '../context/ToastContext';
import { MILESTONE_CATEGORIES } from '../utils/constants';
import { EmptyState, LoadingState, Modal } from '../components/UI';

const EMPTY_MILESTONE = {
  title: '',
  description: '',
  reflection: '',
  badgeTitle: '',
  category: 'Birthday',
  eventDate: format(new Date(), 'yyyy-MM-dd'),
  location: '',
  isRecurring: false,
  reminderEnabled: true,
  isCompleted: false,
};

export default function MilestonesPage() {
  const { showToast } = useToast();
  const [milestones, setMilestones] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('upcoming'); // upcoming | completed
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_MILESTONE);
  const [photoFile, setPhotoFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [celebratingMilestone, setCelebratingMilestone] = useState(null);

  const loadMilestones = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/milestones', {
        params: { completed: tab === 'completed' ? 'true' : 'false' },
      });
      setMilestones(data.milestones || []);
      setStats(data.stats || null);
    } catch {
      showToast('Failed to load milestones.', 'error');
    } finally {
      setLoading(false);
    }
  }, [tab, showToast]);

  useEffect(() => {
    loadMilestones();
  }, [loadMilestones]);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_MILESTONE);
    setPhotoFile(null);
    setModalOpen(true);
  };

  const openEdit = (ms) => {
    setEditingId(ms._id);
    setForm({
      title: ms.title,
      description: ms.description || '',
      reflection: ms.reflection || '',
      badgeTitle: ms.badgeTitle || '',
      category: ms.category || 'Special Memory',
      eventDate: ms.eventDate ? ms.eventDate.slice(0, 10) : '',
      location: ms.location || '',
      isRecurring: Boolean(ms.isRecurring),
      reminderEnabled: Boolean(ms.reminderEnabled),
      isCompleted: Boolean(ms.isCompleted),
    });
    setPhotoFile(null);
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, String(v)));
      if (photoFile) fd.append('photo', photoFile);

      if (editingId) {
        await api.put(`/milestones/${editingId}`, fd);
        showToast('Milestone updated ♡');
      } else {
        await api.post('/milestones', fd);
        showToast('Milestone added to your calendar ♡');
      }
      setModalOpen(false);
      loadMilestones();
    } catch (err) {
      showToast(err.response?.data?.message || 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleCompleted = async (ms) => {
    try {
      const nextCompleted = !ms.isCompleted;
      const { data } = await api.put(`/milestones/${ms._id}`, { isCompleted: nextCompleted });
      if (nextCompleted) {
        setCelebratingMilestone(data.milestone);
      } else {
        showToast('Moved back to active milestones.');
      }
      loadMilestones();
    } catch {
      showToast('Could not update milestone.', 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/milestones/${id}`);
      showToast('Moved to Recycle Bin.');
      loadMilestones();
    } catch {
      showToast('Delete failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa">Milestones & Life Events</h1>
          <p className="text-sm text-muted">
            Count down to anniversaries, earn achievement badges, and keep reflections from big moments.
          </p>
        </div>
        <button type="button" onClick={openAdd} className="dearly-btn-primary">
          <Plus className="w-4 h-4" /> Add Milestone
        </button>
      </div>

      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="dearly-card p-4">
            <p className="text-xs text-muted">Upcoming</p>
            <p className="font-serif text-2xl text-cocoa mt-1">{stats.upcomingCount}</p>
          </div>
          <div className="dearly-card p-4">
            <p className="text-xs text-muted">Celebrated</p>
            <p className="font-serif text-2xl text-cocoa mt-1">{stats.completedCount}</p>
          </div>
          <div className="dearly-card p-4">
            <p className="text-xs text-muted">Achievement Badges</p>
            <p className="font-serif text-2xl text-cocoa mt-1">{stats.badgesEarned}</p>
          </div>
          <div className="dearly-card p-4">
            <p className="text-xs text-muted">Recurring Anniversaries</p>
            <p className="font-serif text-2xl text-cocoa mt-1">{stats.recurringCount}</p>
          </div>
        </div>
      )}

      <div className="flex gap-2">
        {[
          { id: 'upcoming', label: 'Upcoming & Active' },
          { id: 'completed', label: 'Celebrated Timeline & Badges' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-full text-xs border transition ${
              tab === t.id ? 'bg-dusty text-cream border-dusty' : 'bg-white border-roseSoft/50 text-cocoa'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState label="Gathering your milestones..." />
      ) : milestones.length === 0 ? (
        <EmptyState
          title={tab === 'upcoming' ? 'No upcoming milestones yet' : 'No celebrated milestones yet'}
          description="Add birthdays, graduations, travel dates, or personal wins you want to celebrate."
          actionLabel="Add Milestone"
          onAction={openAdd}
        />
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {milestones.map((ms) => (
            <div key={ms._id} className="dearly-card overflow-hidden flex flex-col justify-between">
              {ms.photoUrl && (
                <img src={resolveMediaUrl(ms.photoUrl)} alt={ms.title} className="h-40 w-full object-cover" />
              )}
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-blush/70 text-[11px] text-cocoa">
                      {ms.category}
                    </span>
                    {!ms.isCompleted ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-lavender/75 text-[11px] text-cocoa font-medium">
                        {ms.daysRemaining === 0
                          ? 'Today! ✨'
                          : ms.daysRemaining > 0
                          ? `In ${ms.daysRemaining} day${ms.daysRemaining === 1 ? '' : 's'}`
                          : `${Math.abs(ms.daysRemaining)} days ago`}
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-sage text-[11px] text-cocoa inline-flex items-center gap-1">
                        <Award className="w-3 h-3" /> {ms.badgeTitle || 'Achieved'}
                      </span>
                    )}
                  </div>
                  <h3 className="font-serif text-xl text-cocoa">{ms.title}</h3>
                  <p className="text-xs text-muted flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-dusty" />
                    {format(new Date(ms.nextDate || ms.eventDate), 'MMMM d, yyyy')}
                  </p>
                  {ms.description && <p className="text-sm text-cocoa/80">{ms.description}</p>}
                  {ms.reflection && (
                    <p className="text-xs font-editorial italic text-cocoa bg-cream p-2.5 rounded-xl border border-roseSoft/30">
                      “{ms.reflection}”
                    </p>
                  )}
                  <div className="flex items-center gap-3 text-[11px] text-muted pt-1">
                    {ms.isRecurring && (
                      <span className="flex items-center gap-1">
                        <Repeat className="w-3 h-3 text-dusty" /> Yearly
                      </span>
                    )}
                    {ms.reminderEnabled && (
                      <span className="flex items-center gap-1">
                        <Bell className="w-3 h-3 text-dusty" /> Reminder on
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-roseSoft/25">
                  <button
                    type="button"
                    onClick={() => toggleCompleted(ms)}
                    className="text-xs text-dusty hover:underline flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {ms.isCompleted ? 'Restore' : 'Mark Celebrated'}
                  </button>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => openEdit(ms)} className="dearly-btn-soft text-xs py-1.5">
                      <PenLine className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(ms._id)}
                      className="dearly-btn-soft text-xs py-1.5 text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Celebratory Modal */}
      <Modal
        open={Boolean(celebratingMilestone)}
        onClose={() => setCelebratingMilestone(null)}
        title="Milestone Celebrated! ✨"
        maxWidth="max-w-md"
      >
        {celebratingMilestone && (
          <div className="text-center space-y-4 py-2">
            <div className="w-16 h-16 rounded-full bg-blush/70 flex items-center justify-center mx-auto">
              <Award className="w-8 h-8 text-dusty" />
            </div>
            <h4 className="font-serif text-2xl text-cocoa">{celebratingMilestone.title}</h4>
            <p className="text-sm text-muted">
              Look how far you&apos;ve come! Badge unlocked:{' '}
              <strong className="text-cocoa">{celebratingMilestone.badgeTitle || 'Achiever'}</strong> ♡
            </p>
            <button
              type="button"
              onClick={() => setCelebratingMilestone(null)}
              className="dearly-btn-primary"
            >
              Keep Celebrating
            </button>
          </div>
        )}
      </Modal>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Milestone' : 'New Milestone'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Milestone title (e.g. Graduation Day)"
            className="dearly-input"
          />
          <div className="grid sm:grid-cols-2 gap-3">
            <select
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              className="dearly-input"
            >
              {MILESTONE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="date"
              required
              value={form.eventDate}
              onChange={(e) => setForm((f) => ({ ...f, eventDate: e.target.value }))}
              className="dearly-input"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={form.badgeTitle}
              onChange={(e) => setForm((f) => ({ ...f, badgeTitle: e.target.value }))}
              placeholder="Achievement badge title (optional)"
              className="dearly-input"
            />
            <input
              type="text"
              value={form.location}
              onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
              placeholder="Location (optional)"
              className="dearly-input"
            />
          </div>
          <textarea
            rows={2}
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            placeholder="Notes or details..."
            className="dearly-input"
          />
          <textarea
            rows={2}
            value={form.reflection}
            onChange={(e) => setForm((f) => ({ ...f, reflection: e.target.value }))}
            placeholder="Event reflection (optional)..."
            className="dearly-input"
          />
          <label className="dearly-input flex items-center justify-between cursor-pointer text-muted">
            <span className="truncate">{photoFile ? photoFile.name : 'Optional keepsake photo'}</span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
              className="hidden"
            />
          </label>
          <div className="flex flex-wrap gap-5 text-sm text-cocoa">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isRecurring}
                onChange={(e) => setForm((f) => ({ ...f, isRecurring: e.target.checked }))}
              />
              Recurring yearly
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.reminderEnabled}
                onChange={(e) => setForm((f) => ({ ...f, reminderEnabled: e.target.checked }))}
              />
              Send reminder notification
            </label>
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setModalOpen(false)} className="dearly-btn-soft">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="dearly-btn-primary">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Sparkles className="w-4 h-4" /> Save Milestone</>}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
