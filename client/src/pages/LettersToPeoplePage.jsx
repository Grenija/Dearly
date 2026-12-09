import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { Cake, Copy, Download, Heart, Inbox, Loader2, Lock, Mail, Plus, Send, Share2, Trash2 } from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingState, Modal } from '../components/UI';

const RELATIONSHIPS = ['Friend', 'Family', 'Loved One', 'Mentor', 'Future Recipient', 'Other'];
const STATIONERY_OPTIONS = [
  { id: 'blush', label: 'Blush Pink Paper' },
  { id: 'lavender', label: 'Lavender Paper' },
  { id: 'vintage', label: 'Vintage Stationery' },
  { id: 'cream-parchment', label: 'Cream Parchment' },
  { id: 'minimal-white', label: 'Minimal White' },
  { id: 'floral', label: 'Floral Stationery' },
  { id: 'birthday', label: 'Birthday Keepsake' },
];

export default function LettersToPeoplePage() {
  const [params] = useSearchParams();
  const { showToast } = useToast();
  const [letters, setLetters] = useState([]);
  const [sentToUsers, setSentToUsers] = useState([]);
  const [upcomingBirthdays, setUpcomingBirthdays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [composeOpen, setComposeOpen] = useState(Boolean(params.get('recipient')));
  const [reading, setReading] = useState(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    recipientUsername: params.get('recipient') || '',
    recipientName: '',
    relationship: 'Friend',
    title: '',
    content: '',
    stationeryStyle: 'blush',
    isBirthdayLetter: false,
    scheduledDeliveryDate: '',
    visibility: 'private',
    sendMode: params.get('recipient') ? 'user' : 'personal',
  });
  const [attachments, setAttachments] = useState([]);

  const loadLetters = useCallback(async () => {
    setLoading(true);
    try {
      const [persRes, sentRes, bdayRes] = await Promise.all([
        api.get('/letters'),
        api.get('/inbox/letters/sent').catch(() => ({ data: { letters: [] } })),
        api.get('/inbox/birthdays/upcoming').catch(() => ({ data: { birthdays: [] } })),
      ]);
      setLetters(persRes.data.letters || []);
      setSentToUsers(sentRes.data.letters || []);
      setUpcomingBirthdays(bdayRes.data.birthdays || []);
    } catch {
      showToast('Could not load letters.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadLetters();
  }, [loadLetters]);

  const handleSave = async (e, saveAsDraft = false) => {
    e?.preventDefault();
    setSaving(true);
    try {
      if (form.sendMode === 'user' || form.recipientUsername.trim()) {
        const fd = new FormData();
        fd.append('recipientUsername', form.recipientUsername.trim());
        fd.append('title', form.title);
        fd.append('content', form.content);
        fd.append('relationship', form.relationship);
        fd.append('stationeryStyle', form.stationeryStyle);
        fd.append('isBirthdayLetter', String(Boolean(form.isBirthdayLetter)));
        fd.append('status', saveAsDraft ? 'draft' : 'sent');
        if (form.scheduledDeliveryDate) fd.append('scheduledDeliveryDate', form.scheduledDeliveryDate);
        attachments.forEach((f) => fd.append('photos', f));
        const { data } = await api.post('/inbox/letters', fd);
        showToast(data.message);
      } else {
        const fd = new FormData();
        Object.entries(form).forEach(([k, v]) => fd.append(k, v));
        attachments.forEach((f) => fd.append('attachments', f));
        await api.post('/letters', fd);
        showToast('Letter saved with care ♡');
      }
      setComposeOpen(false);
      setForm({
        recipientUsername: '',
        recipientName: '',
        relationship: 'Friend',
        title: '',
        content: '',
        stationeryStyle: 'blush',
        isBirthdayLetter: false,
        scheduledDeliveryDate: '',
        visibility: 'private',
        sendMode: 'personal',
      });
      setAttachments([]);
      loadLetters();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save letter.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleShare = async (letter) => {
    const nextVis = letter.visibility === 'shared' ? 'private' : 'shared';
    const { data } = await api.put(`/letters/${letter._id}`, { visibility: nextVis });
    if (nextVis === 'shared') {
      const url = `${window.location.origin}/letter/${data.letter.shareSlug}`;
      navigator.clipboard.writeText(url);
      showToast('Shareable link enabled & copied to clipboard ♡');
    } else {
      showToast('Letter set back to Private.');
    }
    loadLetters();
  };

  const handleDownloadPdf = async (letter) => {
    try {
      const res = await api.get(`/letters/${letter._id}/export`, { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dearly-letter-${letter.recipientName.toLowerCase().replace(/\s+/g, '-')}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Letter PDF downloaded ♡');
    } catch {
      showToast('Could not download letter.', 'error');
    }
  };

  const handleDelete = async (id) => {
    await api.delete(`/letters/${id}`);
    showToast('Moved to Recycle Bin.');
    setReading(null);
    loadLetters();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa">Letters to Important People</h1>
          <p className="text-sm text-muted">
            Write heartfelt letters for friends, family, mentors, or loved ones—private by default until you share.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/app/inbox" className="dearly-btn-soft">
            <Inbox className="w-4 h-4" /> Dearly Inbox
          </Link>
          <button type="button" onClick={() => setComposeOpen(true)} className="dearly-btn-primary">
            <Plus className="w-4 h-4" /> Write a Letter
          </button>
        </div>
      </div>

      {/* Upcoming Friend Birthdays */}
      {upcomingBirthdays.length > 0 && (
        <section className="dearly-card p-5 space-y-3">
          <h2 className="font-serif text-xl text-cocoa flex items-center gap-2">
            <Cake className="w-5 h-5 text-dusty" /> Upcoming Friend Birthdays
          </h2>
          <div className="flex flex-wrap gap-3">
            {upcomingBirthdays.slice(0, 6).map((b) => (
              <div
                key={b._id}
                className="rounded-2xl bg-blush/35 border border-roseSoft/50 px-4 py-2.5 flex items-center gap-3"
              >
                <div>
                  <p className="text-sm font-medium text-cocoa">
                    {b.name} <span className="text-xs text-muted">@{b.username}</span>
                  </p>
                  <p className="text-xs text-dusty">
                    {b.monthDay} ({b.daysUntil === 0 ? 'Today!' : `in ${b.daysUntil} day${b.daysUntil === 1 ? '' : 's'}`})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setForm((f) => ({
                      ...f,
                      sendMode: 'user',
                      recipientUsername: b.username,
                      isBirthdayLetter: true,
                      stationeryStyle: 'birthday',
                      title: `Happy Birthday, ${b.name}! ♡`,
                      scheduledDeliveryDate: b.nextBirthdayDate.slice(0, 10),
                    }));
                    setComposeOpen(true);
                  }}
                  className="dearly-btn-soft py-1 px-3 text-xs"
                >
                  Write Birthday Letter
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {loading ? (
        <LoadingState label="Opening your stationery desk..." />
      ) : letters.length === 0 ? (
        <EmptyState
          title="No recipient letters yet"
          description="Write a gratitude note to a mentor, a birthday letter for a friend, or a keepsake for family."
          actionLabel="Write First Letter"
          onAction={() => setComposeOpen(true)}
        />
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {letters.map((l) => (
            <div
              key={l._id}
              onClick={() => setReading(l)}
              className="dearly-card p-5 cursor-pointer hover:-translate-y-1 transition flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="px-2.5 py-0.5 rounded-full bg-blush/70 text-cocoa">{l.relationship}</span>
                  <span className="text-muted flex items-center gap-1">
                    {l.visibility === 'shared' ? <Share2 className="w-3.5 h-3.5 text-dusty" /> : <Lock className="w-3.5 h-3.5" />}
                    {l.visibility === 'shared' ? 'Shared Link' : 'Private'}
                  </span>
                </div>
                <p className="text-xs text-dusty font-medium">To: {l.recipientName}</p>
                <h3 className="font-serif text-xl text-cocoa">{l.title}</h3>
                <p className="font-editorial italic text-base text-cocoa/80 line-clamp-3">
                  {l.content.replace(/<[^>]+>/g, ' ')}
                </p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-roseSoft/25 text-xs text-muted">
                <span>{format(new Date(l.createdAt), 'MMM d, yyyy')}</span>
                <div className="flex gap-1.5" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => toggleShare(l)}
                    className="p-1.5 text-dusty hover:text-cocoa"
                    title="Toggle share link"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadPdf(l)}
                    className="p-1.5 text-dusty hover:text-cocoa"
                    title="Download PDF"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(l._id)}
                    className="p-1.5 text-muted hover:text-rose-600"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Sent to Dearly Friends */}
      {sentToUsers.length > 0 && (
        <section className="dearly-card p-5 space-y-3">
          <h2 className="font-serif text-xl text-cocoa flex items-center gap-2">
            <Send className="w-4 h-4 text-dusty" /> Sent & Scheduled Letters to Dearly Friends
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {sentToUsers.map((sl) => (
              <div key={sl._id} className="rounded-2xl bg-cream border border-roseSoft/40 p-4 space-y-1">
                <div className="flex justify-between text-[11px] text-muted">
                  <span>To @{sl.recipientUser?.username || sl.recipientName}</span>
                  <span className="capitalize text-dusty">{sl.status}</span>
                </div>
                <p className="font-serif text-base text-cocoa">{sl.title}</p>
                {sl.status === 'draft' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await api.patch(`/inbox/letters/${sl._id}/state`, { status: 'sent' });
                      showToast('Letter sent ♡');
                      loadLetters();
                    }}
                    className="text-xs text-dusty hover:underline"
                  >
                    Send Now
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Compose Modal */}
      <Modal open={composeOpen} onClose={() => setComposeOpen(false)} title="Write a Letter to Someone Dear">
        <form onSubmit={(e) => handleSave(e, false)} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-full bg-cream border border-roseSoft/40">
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, sendMode: 'personal', recipientUsername: '' }))}
              className={`py-1.5 rounded-full text-xs font-medium transition ${
                form.sendMode === 'personal' ? 'bg-blush text-cocoa' : 'text-muted'
              }`}
            >
              Personal / Share Link
            </button>
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, sendMode: 'user' }))}
              className={`py-1.5 rounded-full text-xs font-medium transition ${
                form.sendMode === 'user' ? 'bg-blush text-cocoa' : 'text-muted'
              }`}
            >
              Send to Dearly User
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            {form.sendMode === 'user' ? (
              <input
                type="text"
                required
                value={form.recipientUsername}
                onChange={(e) => setForm((f) => ({ ...f, recipientUsername: e.target.value }))}
                placeholder="Recipient @username (e.g. elena_rose)"
                className="dearly-input"
              />
            ) : (
              <input
                type="text"
                required
                value={form.recipientName}
                onChange={(e) => setForm((f) => ({ ...f, recipientName: e.target.value }))}
                placeholder="Recipient Name"
                className="dearly-input"
              />
            )}
            <select
              value={form.relationship}
              onChange={(e) => setForm((f) => ({ ...f, relationship: e.target.value }))}
              className="dearly-input"
            >
              {RELATIONSHIPS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          {form.sendMode === 'user' && (
            <div className="grid sm:grid-cols-2 gap-3 items-center">
              <select
                value={form.stationeryStyle}
                onChange={(e) => setForm((f) => ({ ...f, stationeryStyle: e.target.value }))}
                className="dearly-input text-xs"
              >
                {STATIONERY_OPTIONS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-2 text-xs text-cocoa cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isBirthdayLetter}
                  onChange={(e) => setForm((f) => ({ ...f, isBirthdayLetter: e.target.checked }))}
                />
                Mark as Birthday Letter 🎂
              </label>
            </div>
          )}
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Letter Title"
            className="dearly-input font-serif text-lg"
          />
          <textarea
            rows={7}
            required
            value={form.content}
            onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
            placeholder="Dearest..."
            className="dearly-input stationery-lined"
          />
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted block mb-1">Scheduled Delivery Date (optional)</label>
              <input
                type="date"
                value={form.scheduledDeliveryDate}
                onChange={(e) => setForm((f) => ({ ...f, scheduledDeliveryDate: e.target.value }))}
                className="dearly-input"
              />
            </div>
            <div>
              <label className="text-xs text-muted block mb-1">Privacy</label>
              <select
                value={form.visibility}
                onChange={(e) => setForm((f) => ({ ...f, visibility: e.target.value }))}
                className="dearly-input"
              >
                <option value="private">Private (Only me)</option>
                <option value="shared">Shareable Link</option>
              </select>
            </div>
          </div>
          <label className="dearly-input flex items-center cursor-pointer text-muted">
            <span className="truncate">
              {attachments.length > 0 ? `${attachments.length} attachment(s)` : 'Attach photos or voice notes (optional)'}
            </span>
            <input
              type="file"
              multiple
              accept="image/*,audio/*"
              onChange={(e) => setAttachments(Array.from(e.target.files || []))}
              className="hidden"
            />
          </label>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setComposeOpen(false)} className="dearly-btn-soft">
              Cancel
            </button>
            {form.sendMode === 'user' && (
              <button type="button" disabled={saving} onClick={(e) => handleSave(e, true)} className="dearly-btn-soft">
                Save Draft
              </button>
            )}
            <button type="submit" disabled={saving} className="dearly-btn-primary">
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <Mail className="w-4 h-4" /> {form.sendMode === 'user' ? 'Send Letter' : 'Save Letter'}
                </>
              )}
            </button>
          </div>
        </form>
      </Modal>

      {/* Read Modal */}
      <Modal
        open={Boolean(reading)}
        onClose={() => setReading(null)}
        title={reading?.title || ''}
        subtitle={reading ? `To ${reading.recipientName} (${reading.relationship})` : ''}
      >
        {reading && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-cream border border-roseSoft/45 p-6 font-editorial italic text-lg text-cocoa whitespace-pre-wrap stationery-lined">
              {reading.content.replace(/<[^>]+>/g, '\n')}
            </div>
            {reading.photos?.length > 0 && (
              <div className="grid grid-cols-2 gap-3">
                {reading.photos.map((p, i) => (
                  <img key={i} src={resolveMediaUrl(p.url)} alt="Letter attachment" className="rounded-xl object-cover h-36 w-full" />
                ))}
              </div>
            )}
            {reading.voiceNotes?.length > 0 && (
              <div className="space-y-2">
                {reading.voiceNotes.map((v, i) => (
                  <audio key={i} src={resolveMediaUrl(v.url)} controls className="w-full" />
                ))}
              </div>
            )}
            <div className="flex flex-wrap justify-between gap-2 pt-2">
              <button type="button" onClick={() => toggleShare(reading)} className="dearly-btn-soft text-xs">
                <Heart className="w-3.5 h-3.5 text-dusty" />
                {reading.visibility === 'shared' ? 'Make Private' : 'Enable Shareable Link'}
              </button>
              <button type="button" onClick={() => handleDownloadPdf(reading)} className="dearly-btn-primary text-xs">
                <Download className="w-3.5 h-3.5" /> Download PDF
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
