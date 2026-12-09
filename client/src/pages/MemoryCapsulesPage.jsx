import { useCallback, useEffect, useState } from 'react';
import { format, formatDistanceToNow } from 'date-fns';
import { Clock, Eye, Gift, Lock, Plus, Trash2, Unlock, Upload } from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingState, Modal } from '../components/UI';

const COVER_DESIGNS = [
  { id: 'blush-ribbon', label: 'Blush Ribbon', bg: 'from-[#F6DCE5] to-[#FFF9F5]' },
  { id: 'lavender-wax', label: 'Lavender Wax Seal', bg: 'from-[#E9E1F5] to-[#FCF9FF]' },
  { id: 'vintage-locket', label: 'Vintage Locket', bg: 'from-[#EFE0DD] to-[#FBF5F3]' },
  { id: 'sage-botanical', label: 'Sage Botanical', bg: 'from-[#DDE8DA] to-[#FAFCF9]' },
  { id: 'starry-midnight', label: 'Starry Evening', bg: 'from-[#2F2028] to-[#191115]' },
  { id: 'birthday-keepsake', label: 'Birthday Keepsake', bg: 'from-[#FFE8CC] to-[#FFF9F5]' },
];

export default function MemoryCapsulesPage() {
  const { showToast } = useToast();

  const [sent, setSent] = useState([]);
  const [received, setReceived] = useState([]);
  const [myMemories, setMyMemories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('received');
  const [createOpen, setCreateOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [activeCapsule, setActiveCapsule] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    recipientUsernames: '',
    title: '',
    specialNote: '',
    message: '',
    coverDesign: 'blush-ribbon',
    openMode: 'immediate',
    unlockDate: '',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    attachedMemoryIds: [],
  });
  const [files, setFiles] = useState([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [capRes, memRes] = await Promise.all([
        api.get('/inbox/capsules'),
        api.get('/memories?limit=30'),
      ]);
      setSent(capRes.data.sent || []);
      setReceived(capRes.data.received || []);
      setMyMemories(memRes.data.memories || []);
    } catch {
      showToast('Unable to load Memory Capsules.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleMemoryPick = (id) => {
    setForm((f) => ({
      ...f,
      attachedMemoryIds: f.attachedMemoryIds.includes(id)
        ? f.attachedMemoryIds.filter((x) => x !== id)
        : [...f.attachedMemoryIds, id],
    }));
  };

  const handleSendCapsule = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('recipientUsernames', form.recipientUsernames);
      fd.append('title', form.title);
      fd.append('specialNote', form.specialNote);
      fd.append('message', form.message);
      fd.append('coverDesign', form.coverDesign);
      fd.append('openMode', form.openMode);
      if (form.unlockDate) fd.append('unlockDate', form.unlockDate);
      fd.append('timezone', form.timezone);
      fd.append('attachedMemoryIds', JSON.stringify(form.attachedMemoryIds));
      files.forEach((file) => fd.append('attachments', file));

      const { data } = await api.post('/inbox/capsules', fd);
      showToast(data.message);
      setCreateOpen(false);
      setForm({
        recipientUsernames: '',
        title: '',
        specialNote: '',
        message: '',
        coverDesign: 'blush-ribbon',
        openMode: 'immediate',
        unlockDate: '',
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        attachedMemoryIds: [],
      });
      setFiles([]);
      await loadData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Unable to send capsule.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenCapsule = async (cap) => {
    if (cap.isLocked) {
      try {
        const { data } = await api.post(`/inbox/capsules/${cap._id}/open`);
        setActiveCapsule(data.capsule);
        showToast('Memory Capsule unlocked ♡');
        loadData();
      } catch (err) {
        showToast(err.response?.data?.message || 'Still locked until unlock date.', 'info');
      }
      return;
    }
    setActiveCapsule(cap);
  };

  const handleCancel = async (id) => {
    try {
      await api.delete(`/inbox/capsules/${id}`);
      showToast('Memory Capsule cancelled.');
      loadData();
    } catch {
      showToast('Unable to cancel capsule.', 'error');
    }
  };

  const activeList = tab === 'received' ? received : sent;

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa flex items-center gap-2">
            <Gift className="w-7 h-7 text-dusty" /> Memory Capsules
          </h1>
          <p className="text-sm text-muted">
            Send curated boxes of letters, photographs, videos & voice notes to friends — now or sealed for a future
            date.
          </p>
        </div>
        <button type="button" onClick={() => setCreateOpen(true)} className="dearly-btn-primary text-xs">
          <Plus className="w-4 h-4" /> Create Memory Capsule
        </button>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab('received')}
          className={`px-4 py-2 rounded-full text-xs font-medium transition ${
            tab === 'received' ? 'bg-blush text-cocoa shadow-sm' : 'dearly-btn-soft'
          }`}
        >
          Received ({received.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('sent')}
          className={`px-4 py-2 rounded-full text-xs font-medium transition ${
            tab === 'sent' ? 'bg-blush text-cocoa shadow-sm' : 'dearly-btn-soft'
          }`}
        >
          Sent ({sent.length})
        </button>
      </div>

      {loading ? (
        <LoadingState label="Gathering your capsules..." />
      ) : activeList.length === 0 ? (
        <EmptyState
          title={tab === 'received' ? 'No Memory Capsules received yet' : 'No Memory Capsules sent yet'}
          description="Bundle your favourite memories, voice notes, and a heartfelt letter for someone special."
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {activeList.map((cap) => (
            <div key={cap._id} className="dearly-card p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blush/50 text-cocoa">
                    {cap.isLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    {cap.isLocked ? 'Sealed' : 'Unlocked'}
                  </span>
                  {cap.unlockDate && (
                    <span className="text-[11px] text-muted">{format(new Date(cap.unlockDate), 'MMM d, yyyy')}</span>
                  )}
                </div>
                <h3 className="font-serif text-xl text-cocoa">{cap.title}</h3>
                <p className="text-xs text-muted">
                  {tab === 'received'
                    ? `From @${cap.sender?.username}`
                    : `To ${(cap.recipients || []).map((r) => `@${r.user?.username}`).join(', ')}`}
                </p>
                {cap.isLocked && cap.unlockDate ? (
                  <p className="text-xs text-dusty flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> Opens{' '}
                    {formatDistanceToNow(new Date(cap.unlockDate), { addSuffix: true })}
                  </p>
                ) : (
                  <p className="text-xs text-cocoa/85 line-clamp-2">{cap.specialNote || cap.message}</p>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-roseSoft/30">
                <button type="button" onClick={() => handleOpenCapsule(cap)} className="dearly-btn-soft py-1.5 text-xs">
                  {cap.isLocked ? 'Check Unlock' : 'Open Capsule'}
                </button>
                {tab === 'sent' && (
                  <button
                    type="button"
                    onClick={() => handleCancel(cap._id)}
                    className="p-2 text-muted hover:text-rose-500"
                    title="Cancel Capsule"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create a Memory Capsule">
        <form onSubmit={handleSendCapsule} className="space-y-3.5 max-h-[75vh] overflow-y-auto pr-1">
          <div>
            <label className="text-xs text-muted block mb-1">Recipient Usernames (comma-separated)</label>
            <input
              type="text"
              required
              value={form.recipientUsernames}
              onChange={(e) => setForm((f) => ({ ...f, recipientUsernames: e.target.value }))}
              placeholder="elena_rose, mia_bloom"
              className="dearly-input text-xs"
            />
          </div>
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Capsule title (e.g., Open on Graduation Day)"
            className="dearly-input text-xs"
          />
          <input
            type="text"
            value={form.specialNote}
            onChange={(e) => setForm((f) => ({ ...f, specialNote: e.target.value }))}
            placeholder="Short cover note..."
            className="dearly-input text-xs"
          />
          <textarea
            rows={4}
            required
            value={form.message}
            onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
            placeholder="Write the heartfelt capsule letter inside..."
            className="dearly-input text-xs"
          />

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted block mb-1">Capsule Design</label>
              <select
                value={form.coverDesign}
                onChange={(e) => setForm((f) => ({ ...f, coverDesign: e.target.value }))}
                className="dearly-input text-xs"
              >
                {COVER_DESIGNS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-muted block mb-1">Opening Mode</label>
              <select
                value={form.openMode}
                onChange={(e) => setForm((f) => ({ ...f, openMode: e.target.value }))}
                className="dearly-input text-xs"
              >
                <option value="immediate">Open Immediately</option>
                <option value="scheduled">Seal Until Future Date</option>
              </select>
            </div>
          </div>

          {form.openMode === 'scheduled' && (
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted block mb-1">Unlock Date & Time</label>
                <input
                  type="datetime-local"
                  required
                  value={form.unlockDate}
                  onChange={(e) => setForm((f) => ({ ...f, unlockDate: e.target.value }))}
                  className="dearly-input text-xs"
                />
              </div>
              <div>
                <label className="text-xs text-muted block mb-1">Timezone</label>
                <input
                  type="text"
                  value={form.timezone}
                  onChange={(e) => setForm((f) => ({ ...f, timezone: e.target.value }))}
                  className="dearly-input text-xs"
                />
              </div>
            </div>
          )}

          <div>
            <label className="text-xs text-muted block mb-1">Upload Photos, Videos or Audio</label>
            <label className="dearly-input flex items-center gap-2 cursor-pointer text-xs text-muted">
              <Upload className="w-4 h-4 text-dusty" />
              <span>{files.length > 0 ? `${files.length} file(s) attached` : 'Attach files...'}</span>
              <input
                type="file"
                multiple
                accept="image/*,video/*,audio/*"
                onChange={(e) => setFiles(Array.from(e.target.files || []))}
                className="hidden"
              />
            </label>
          </div>

          {myMemories.length > 0 && (
            <div>
              <label className="text-xs text-muted block mb-1">Include Existing Memories</label>
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                {myMemories.map((m) => {
                  const picked = form.attachedMemoryIds.includes(m._id);
                  return (
                    <button
                      key={m._id}
                      type="button"
                      onClick={() => toggleMemoryPick(m._id)}
                      className={`text-[11px] px-2.5 py-1 rounded-full border ${
                        picked ? 'bg-blush border-dusty text-cocoa' : 'border-roseSoft/40 text-muted'
                      }`}
                    >
                      {m.title}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPreviewOpen(true)} className="dearly-btn-soft text-xs">
              <Eye className="w-3.5 h-3.5" /> Preview
            </button>
            <button type="submit" disabled={submitting} className="dearly-btn-primary text-xs">
              {submitting ? 'Sending...' : 'Seal & Send Capsule'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={previewOpen} onClose={() => setPreviewOpen(false)} title="Capsule Preview">
        <div className="space-y-3">
          <p className="text-xs text-muted">To: {form.recipientUsernames || 'Selected recipients'}</p>
          <h3 className="font-serif text-2xl text-cocoa">{form.title || 'Untitled Capsule'}</h3>
          {form.specialNote && <p className="text-xs italic text-dusty">&ldquo;{form.specialNote}&rdquo;</p>}
          <p className="text-sm text-cocoa whitespace-pre-wrap">{form.message}</p>
        </div>
      </Modal>

      <Modal open={Boolean(activeCapsule)} onClose={() => setActiveCapsule(null)} title={activeCapsule?.title || 'Capsule'}>
        {activeCapsule && (
          <div className="space-y-4">
            {activeCapsule.specialNote && <p className="text-xs italic text-dusty">&ldquo;{activeCapsule.specialNote}&rdquo;</p>}
            <p className="text-sm text-cocoa whitespace-pre-wrap leading-relaxed">{activeCapsule.message}</p>
            {activeCapsule.attachments?.map((att, idx) => (
              <div key={idx}>
                {att.mediaType === 'audio' ? (
                  <audio controls src={resolveMediaUrl(att.url)} className="w-full" />
                ) : att.mediaType === 'video' ? (
                  <video controls src={resolveMediaUrl(att.url)} className="w-full rounded-2xl" />
                ) : (
                  <img src={resolveMediaUrl(att.url)} alt={att.caption} className="w-full rounded-2xl" />
                )}
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
