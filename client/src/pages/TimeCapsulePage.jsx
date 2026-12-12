import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format, differenceInDays, differenceInHours } from 'date-fns';
import { motion } from 'framer-motion';
import { Calendar, FileText, Heart, Loader2, Lock, Mail, Plus, Sparkles, Trash2, Unlock } from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useToast } from '../context/ToastContext';
import { FUTURE_LETTER_PROMPTS } from '../utils/constants';
import { EmptyState, LoadingState, Modal } from '../components/UI';
import { WaxSeal } from '../components/Decorations';

const OPEN_WHEN_PROMPTS = [
  "Open when you're sad",
  'Open when you miss someone',
  'Open when you graduate',
  'Open when you turn 25',
  'Open when you feel lost',
  'Open when you achieve your dreams',
];

function getCountdownText(unlockDate) {
  if (!unlockDate) return 'Scheduled capsule';
  const now = new Date();
  const target = new Date(unlockDate);
  const days = differenceInDays(target, now);
  if (days > 1) return `Unlocks in ${days} days`;
  const hours = differenceInHours(target, now);
  if (hours > 0) return `Unlocks in ${hours} hour${hours === 1 ? '' : 's'}`;
  return 'Unlocking very soon';
}

export default function TimeCapsulePage({ initialMode = 'all' }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const [letters, setLetters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // all | locked | unlocked
  const [modeTab, setModeTab] = useState(initialMode); // all | date | manual
  const [composeOpen, setComposeOpen] = useState(searchParams.get('new') === '1');
  const [readingLetter, setReadingLetter] = useState(null);
  const [saving, setSaving] = useState(false);

  const defaultFutureDate = format(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), 'yyyy-MM-dd');
  const [form, setForm] = useState({
    title: '',
    promptPreset: '',
    unlockMode: 'date',
    content: '',
    unlockDate: defaultFutureDate,
    unlockTime: '09:00',
    deliveryEmail: true,
  });
  const [attachments, setAttachments] = useState([]);

  const loadLetters = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/future-letters', {
        params: {
          status: filter === 'all' ? undefined : filter,
          unlockMode: modeTab === 'all' ? undefined : modeTab,
        },
      });
      setLetters(data.letters || []);
    } catch {
      showToast('Could not load time capsules.', 'error');
    } finally {
      setLoading(false);
    }
  }, [filter, modeTab, showToast]);

  useEffect(() => {
    loadLetters();
  }, [loadLetters]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('promptPreset', form.promptPreset);
      fd.append('unlockMode', form.unlockMode);
      fd.append('content', form.content);
      if (form.unlockMode === 'date') {
        fd.append('unlockDate', new Date(`${form.unlockDate}T${form.unlockTime || '09:00'}:00`).toISOString());
      }
      fd.append('deliveryEmail', String(form.unlockMode === 'date' ? form.deliveryEmail : false));
      attachments.forEach((f) => fd.append('attachments', f));

      await api.post('/future-letters', fd);
      showToast(
        form.unlockMode === 'manual'
          ? 'Open When envelope sealed with care ♡'
          : 'Your time capsule has been sealed with love ♡'
      );
      setComposeOpen(false);
      setSearchParams({});
      setForm({
        title: '',
        promptPreset: '',
        unlockMode: 'date',
        content: '',
        unlockDate: defaultFutureDate,
        unlockTime: '09:00',
        deliveryEmail: true,
      });
      setAttachments([]);
      loadLetters();
    } catch (err) {
      showToast(err.response?.data?.message || 'Unable to seal letter.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenLetter = async (letter) => {
    if (letter.isLocked && letter.unlockMode === 'date') {
      showToast(`This letter is sealed until ${format(new Date(letter.unlockDate), 'MMMM d, yyyy')}.`, 'info');
      return;
    }
    try {
      if (letter.isLocked && letter.unlockMode === 'manual') {
        const { data } = await api.post(`/future-letters/${letter._id}/open`);
        setReadingLetter(data.letter);
        showToast('Envelope opened ♡');
        loadLetters();
        return;
      }
      const { data } = await api.get(`/future-letters/${letter._id}`);
      setReadingLetter(data.letter);
    } catch (err) {
      showToast(err.response?.data?.message || 'This letter is still sealed.', 'info');
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/future-letters/${id}`);
      showToast('Letter moved to Recycle Bin.');
      setReadingLetter(null);
      loadLetters();
    } catch {
      showToast('Could not delete capsule.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa">Time Capsules & Open When Letters</h1>
          <p className="text-sm text-muted">
            Seal date-locked letters for your future self or emotion-based envelopes to open whenever you need them.
          </p>
        </div>
        <button type="button" onClick={() => setComposeOpen(true)} className="dearly-btn-primary">
          <Plus className="w-4 h-4" /> Write a Letter
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: 'All Letters' },
            { id: 'date', label: 'Date-Locked Capsules' },
            { id: 'manual', label: 'Open When Envelopes' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setModeTab(m.id)}
              className={`px-4 py-2 rounded-full text-xs border transition ${
                modeTab === m.id ? 'bg-dusty text-cream border-dusty' : 'bg-white border-roseSoft/50 text-cocoa'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          {[
            { id: 'all', label: 'All' },
            { id: 'locked', label: 'Sealed' },
            { id: 'unlocked', label: 'Opened / Ready' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs border transition ${
                filter === t.id ? 'bg-blush text-cocoa border-dusty' : 'bg-white border-roseSoft/50 text-muted'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingState label="Checking your wax-sealed vault..." />
      ) : letters.length === 0 ? (
        <EmptyState
          variant="capsule"
          title="Your envelope vault is empty"
          description="Write a date-locked time capsule or an 'Open when you're sad' envelope filled with photos, voice memos, and gentle reminders."
          actionLabel="Write a Letter"
          onAction={() => setComposeOpen(true)}
        />
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {letters.map((letter) => {
            const isManual = letter.unlockMode === 'manual';
            return (
              <motion.div
                key={letter._id}
                whileHover={{ y: -3 }}
                onClick={() => handleOpenLetter(letter)}
                className={`dearly-card p-6 cursor-pointer transition flex flex-col justify-between gap-5 ${
                  letter.isLocked
                    ? isManual
                      ? 'bg-gradient-to-br from-blush/45 via-cream to-ivory border-roseSoft'
                      : 'bg-gradient-to-br from-lavender/45 via-cream to-blush/35'
                    : 'bg-gradient-to-br from-cream via-white to-sage/35 border-dusty/45'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <WaxSeal className="w-12 h-12 shrink-0" />
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-medium inline-flex items-center gap-1.5 ${
                      letter.isLocked ? 'bg-white/85 text-cocoa' : 'bg-sage text-cocoa'
                    }`}
                  >
                    {letter.isLocked ? <Lock className="w-3 h-3 text-dusty" /> : <Unlock className="w-3 h-3" />}
                    {letter.isLocked ? (isManual ? 'Open When Ready' : 'Sealed') : 'Unlocked'}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] uppercase tracking-wider text-dusty font-medium">
                    {isManual ? 'Open When Envelope' : letter.promptPreset || 'Scheduled Time Capsule'}
                  </p>
                  <h3 className="font-serif text-xl text-cocoa">{letter.title}</h3>
                  {isManual ? (
                    <p className="text-xs text-muted flex items-center gap-1.5">
                      <Heart className="w-3.5 h-3.5 text-dusty" />
                      {letter.isLocked ? 'Click to break the wax seal & read' : 'Opened & preserved'}
                    </p>
                  ) : (
                    <p className="text-xs text-muted flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-dusty" />
                      {letter.isLocked
                        ? `${getCountdownText(letter.unlockDate)} · ${format(new Date(letter.unlockDate), 'MMM d, yyyy')}`
                        : `Unlocked on ${format(new Date(letter.unlockDate), 'MMM d, yyyy')}`}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-roseSoft/30 text-xs">
                  <span className="text-dusty font-medium">
                    {letter.isLocked
                      ? isManual
                        ? 'Open Envelope ♡'
                        : 'Locked until unlock date'
                      : 'Click to read ♡'}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(letter._id);
                    }}
                    className="text-muted hover:text-rose-600 p-1"
                    aria-label="Delete capsule"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Compose Future / Open When Letter Modal */}
      <Modal
        open={composeOpen}
        onClose={() => {
          setComposeOpen(false);
          setSearchParams({});
        }}
        title="Seal a Letter to Your Future Self"
        subtitle="Choose a date-locked time capsule or an emotion-based Open When envelope."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-full bg-cream border border-roseSoft/50">
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, unlockMode: 'date' }))}
              className={`py-2 rounded-full text-xs font-medium transition ${
                form.unlockMode === 'date' ? 'bg-blush text-cocoa shadow-sm' : 'text-muted'
              }`}
            >
              Date & Time Capsule
            </button>
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, unlockMode: 'manual' }))}
              className={`py-2 rounded-full text-xs font-medium transition ${
                form.unlockMode === 'manual' ? 'bg-blush text-cocoa shadow-sm' : 'text-muted'
              }`}
            >
              Open When (Manual)
            </button>
          </div>

          <div>
            <label className="text-xs text-muted block mb-1.5">Inspiration prompts</label>
            <div className="flex flex-wrap gap-1.5">
              {(form.unlockMode === 'manual' ? OPEN_WHEN_PROMPTS : FUTURE_LETTER_PROMPTS).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, promptPreset: p, title: p }))}
                  className={`px-3 py-1 rounded-full text-xs border transition ${
                    form.promptPreset === p
                      ? 'bg-dusty text-cream border-dusty'
                      : 'bg-white border-roseSoft/50 text-cocoa hover:bg-blush/35'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Letter title"
            className="dearly-input font-serif text-lg"
          />

          <textarea
            rows={7}
            required
            value={form.content}
            onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
            placeholder="Dear future me..."
            className="dearly-input stationery-lined"
          />

          {form.unlockMode === 'date' && (
            <div className="grid sm:grid-cols-3 gap-3 items-center">
              <div>
                <label className="text-xs text-muted block mb-1">Unlock Date</label>
                <input
                  type="date"
                  required
                  value={form.unlockDate}
                  onChange={(e) => setForm((f) => ({ ...f, unlockDate: e.target.value }))}
                  className="dearly-input"
                />
              </div>
              <div>
                <label className="text-xs text-muted block mb-1">Unlock Time</label>
                <input
                  type="time"
                  value={form.unlockTime}
                  onChange={(e) => setForm((f) => ({ ...f, unlockTime: e.target.value }))}
                  className="dearly-input"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-cocoa pt-5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.deliveryEmail}
                  onChange={(e) => setForm((f) => ({ ...f, deliveryEmail: e.target.checked }))}
                />
                <Mail className="w-4 h-4 text-dusty" /> Email on unlock
              </label>
            </div>
          )}

          <label className="dearly-input flex items-center justify-between cursor-pointer text-muted">
            <span className="truncate">
              {attachments.length > 0
                ? `${attachments.length} attachment(s) ready`
                : 'Attach photos, videos, voice notes, or documents (PDF/TXT/DOCX)'}
            </span>
            <input
              type="file"
              multiple
              accept="image/*,video/*,audio/*,.pdf,.txt,.doc,.docx"
              onChange={(e) => setAttachments(Array.from(e.target.files || []))}
              className="hidden"
            />
          </label>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setComposeOpen(false)} className="dearly-btn-soft">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="dearly-btn-primary">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Lock className="w-4 h-4" /> Seal Envelope</>}
            </button>
          </div>
        </form>
      </Modal>

      {/* Read Unlocked Letter Modal */}
      <Modal
        open={Boolean(readingLetter)}
        onClose={() => setReadingLetter(null)}
        title={readingLetter?.title || ''}
        subtitle={
          readingLetter
            ? `Written ${format(new Date(readingLetter.createdAt), 'MMM d, yyyy')} · ${
                readingLetter.unlockMode === 'manual'
                  ? 'Open When Envelope'
                  : `Unlocked ${format(new Date(readingLetter.unlockDate), 'MMM d, yyyy')}`
              }`
            : ''
        }
      >
        {readingLetter && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-5"
          >
            <div className="flex items-center gap-2 text-xs text-dusty">
              <Sparkles className="w-4 h-4" /> Envelope unsealed with warmth
            </div>
            <div className="rounded-2xl bg-cream border border-roseSoft/45 p-6 whitespace-pre-wrap text-cocoa leading-relaxed font-editorial text-lg stationery-lined">
              {readingLetter.content}
            </div>

            {readingLetter.attachments?.length > 0 && (
              <div className="space-y-3">
                {readingLetter.attachments.map((att, idx) =>
                  att.mediaType === 'photo' ? (
                    <img
                      key={idx}
                      src={resolveMediaUrl(att.url)}
                      alt={att.title}
                      className="rounded-2xl max-h-80 object-cover"
                    />
                  ) : att.mediaType === 'video' ? (
                    <video key={idx} src={resolveMediaUrl(att.url)} controls className="w-full rounded-2xl max-h-80" />
                  ) : att.mediaType === 'audio' ? (
                    <audio key={idx} src={resolveMediaUrl(att.url)} controls className="w-full" />
                  ) : (
                    <a
                      key={idx}
                      href={resolveMediaUrl(att.url)}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-2 rounded-2xl bg-blush/35 px-4 py-3 text-sm text-cocoa hover:underline"
                    >
                      <FileText className="w-4 h-4 text-dusty" /> {att.title || 'Attached Document'}
                    </a>
                  )
                )}
              </div>
            )}
          </motion.div>
        )}
      </Modal>
    </div>
  );
}
