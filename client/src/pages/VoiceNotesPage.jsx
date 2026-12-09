import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { Feather, Loader2, Mic, Plus, Search, Square, Trash2, Upload } from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingState, Modal } from '../components/UI';

const CATEGORIES = ['Voice Note', 'Handwritten Letter', 'Audio Diary', 'Affirmation', 'Other'];
const PAPER_STYLES = {
  cream: 'bg-cream border-roseSoft/50',
  blush: 'bg-blush/35 border-roseSoft',
  lavender: 'bg-lavender/45 border-lavender',
  parchment: 'bg-ivory border-dusty/35',
};

export default function VoiceNotesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const [notes, setNotes] = useState([]);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [q, setQ] = useState('');

  const [modalOpen, setModalOpen] = useState(searchParams.get('new') === '1');
  const [noteType, setNoteType] = useState('audio'); // audio | letter
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'Voice Note',
    letterContent: '',
    paperStyle: 'cream',
    journalEntry: '',
    recipientUsername: '',
  });
  const [audioFile, setAudioFile] = useState(null);
  const [recordedBlob, setRecordedBlob] = useState(null);
  const [recordedPreview, setRecordedPreview] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);

  const recorderRef = useRef(null);
  const timerRef = useRef(null);
  const chunksRef = useRef([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [notesRes, journalRes] = await Promise.all([
        api.get('/voice-notes', { params: { category: categoryFilter || undefined, q: q || undefined } }),
        api.get('/journal', { params: { limit: 20 } }),
      ]);
      setNotes(notesRes.data.notes || []);
      setEntries(journalRes.data.entries || []);
    } catch {
      showToast('Failed to load voice notes & letters.', 'error');
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, q, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        setRecordedBlob(blob);
        setRecordedPreview(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };
      recorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setSeconds(0);
      timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch {
      showToast('Microphone permission is unavailable in this browser.', 'error');
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    clearInterval(timerRef.current);
    setIsRecording(false);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('description', form.description);
      fd.append('category', form.category);
      fd.append('noteType', noteType);
      fd.append('paperStyle', form.paperStyle);
      if (form.journalEntry) fd.append('journalEntry', form.journalEntry);

      if (noteType === 'letter') {
        fd.append('letterContent', form.letterContent);
      } else {
        if (recordedBlob) {
          fd.append('audio', recordedBlob, `voice-note-${Date.now()}.webm`);
          fd.append('durationSeconds', String(seconds));
        } else if (audioFile) {
          fd.append('audio', audioFile);
        } else {
          showToast('Please record audio or choose an audio file.', 'error');
          setSaving(false);
          return;
        }
      }

      if (noteType === 'audio' && form.recipientUsername.trim()) {
        const sendFd = new FormData();
        sendFd.append('recipientUsername', form.recipientUsername.trim());
        sendFd.append('title', form.title);
        sendFd.append('description', form.description);
        if (recordedBlob) {
          sendFd.append('audio', recordedBlob, `voice-note-${Date.now()}.webm`);
          sendFd.append('durationSeconds', String(seconds));
        } else if (audioFile) {
          sendFd.append('audio', audioFile);
        } else {
          showToast('Please record audio or choose an audio file.', 'error');
          setSaving(false);
          return;
        }
        const { data } = await api.post('/inbox/voice-notes', sendFd);
        showToast(data.message || 'Voice note sent ♡');
      } else {
        await api.post('/voice-notes', fd);
        showToast(noteType === 'letter' ? 'Handwritten letter saved ♡' : 'Voice note saved ♡');
      }
      setModalOpen(false);
      setSearchParams({});
      setForm({
        title: '',
        description: '',
        category: 'Voice Note',
        letterContent: '',
        paperStyle: 'cream',
        journalEntry: '',
        recipientUsername: '',
      });
      setAudioFile(null);
      setRecordedBlob(null);
      setRecordedPreview('');
      setSeconds(0);
      loadData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not save.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/voice-notes/${id}`);
      showToast('Deleted.');
      loadData();
    } catch {
      showToast('Delete failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa">Voice Notes & Letters</h1>
          <p className="text-sm text-muted">Record spoken memories or compose handwritten-style digital stationery.</p>
        </div>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => {
              setNoteType('letter');
              setForm((f) => ({ ...f, category: 'Handwritten Letter' }));
              setModalOpen(true);
            }}
            className="dearly-btn-soft"
          >
            <Feather className="w-4 h-4 text-dusty" /> Write Letter
          </button>
          <button
            type="button"
            onClick={() => {
              setNoteType('audio');
              setForm((f) => ({ ...f, category: 'Voice Note' }));
              setModalOpen(true);
            }}
            className="dearly-btn-primary"
          >
            <Plus className="w-4 h-4" /> Record Voice Note
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="dearly-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCategoryFilter('')}
            className={`px-3.5 py-1.5 rounded-full text-xs border ${
              !categoryFilter ? 'bg-dusty text-cream border-dusty' : 'bg-white border-roseSoft/50 text-cocoa'
            }`}
          >
            All
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategoryFilter(c)}
              className={`px-3.5 py-1.5 rounded-full text-xs border ${
                categoryFilter === c ? 'bg-dusty text-cream border-dusty' : 'bg-white border-roseSoft/50 text-cocoa'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-60">
          <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search recordings & letters..."
            className="dearly-input pl-10"
          />
        </div>
      </div>

      {loading ? (
        <LoadingState label="Tuning into your voice notes..." />
      ) : notes.length === 0 ? (
        <EmptyState
          title="No voice notes or letters yet"
          description="Capture late-night reflections in your own voice or write a keepsake letter on soft stationery."
          actionLabel="Record Voice Note"
          onAction={() => {
            setNoteType('audio');
            setModalOpen(true);
          }}
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {notes.map((n) => (
            <div
              key={n._id}
              className={`dearly-card p-6 space-y-3 border ${
                n.noteType === 'letter' ? PAPER_STYLES[n.paperStyle] || PAPER_STYLES.cream : ''
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="px-2.5 py-0.5 rounded-full bg-blush/70 text-[11px] text-cocoa">{n.category}</span>
                  <h3 className="font-serif text-xl text-cocoa mt-1.5">{n.title}</h3>
                  <p className="text-xs text-muted">{format(new Date(n.recordedAt), 'MMMM d, yyyy · h:mm a')}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(n._id)}
                  className="p-1.5 text-muted hover:text-rose-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {n.description && <p className="text-sm text-cocoa/80">{n.description}</p>}

              {n.noteType === 'audio' && n.audioUrl && (
                <div className="rounded-2xl bg-blush/25 p-3">
                  <audio src={resolveMediaUrl(n.audioUrl)} controls className="w-full h-10" />
                </div>
              )}

              {n.noteType === 'letter' && n.letterContent && (
                <div className="rounded-2xl bg-white/60 p-4 font-editorial italic text-lg text-cocoa whitespace-pre-wrap stationery-lined">
                  {n.letterContent}
                </div>
              )}

              {n.journalEntry && (
                <p className="text-xs text-dusty">Attached to diary entry: “{n.journalEntry.title}”</p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setSearchParams({});
        }}
        title={noteType === 'letter' ? 'Handwritten Digital Letter' : 'Record or Upload Voice Note'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="flex gap-2">
            {[
              { id: 'audio', label: 'Voice Recording' },
              { id: 'letter', label: 'Handwritten Letter' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setNoteType(t.id)}
                className={`px-4 py-1.5 rounded-full text-xs border ${
                  noteType === t.id ? 'bg-dusty text-cream border-dusty' : 'bg-white border-roseSoft/50 text-cocoa'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Title"
            className="dearly-input"
          />

          <div className="grid sm:grid-cols-2 gap-3">
            <select
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              className="dearly-input"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={form.journalEntry}
              onChange={(e) => setForm((f) => ({ ...f, journalEntry: e.target.value }))}
              className="dearly-input"
            >
              <option value="">Attach to journal entry (optional)</option>
              {entries.map((ent) => (
                <option key={ent._id} value={ent._id}>
                  {ent.title}
                </option>
              ))}
            </select>
          </div>

          <input
            type="text"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            placeholder="Short description or context..."
            className="dearly-input"
          />

          {noteType === 'audio' ? (
            <div className="space-y-3 rounded-2xl bg-cream border border-roseSoft/50 p-4">
              <div>
                <label className="text-xs text-muted block mb-1">
                  Send to a Dearly friend? (leave empty to keep private)
                </label>
                <input
                  type="text"
                  value={form.recipientUsername}
                  onChange={(e) => setForm((f) => ({ ...f, recipientUsername: e.target.value }))}
                  placeholder="Optional recipient @username"
                  className="dearly-input text-xs"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                {!isRecording ? (
                  <button type="button" onClick={startRecording} className="dearly-btn-primary text-xs">
                    <Mic className="w-4 h-4" /> Start Microphone Recording
                  </button>
                ) : (
                  <button type="button" onClick={stopRecording} className="dearly-btn-soft text-xs text-rose-600">
                    <Square className="w-4 h-4 fill-rose-500" /> Stop ({seconds}s)
                  </button>
                )}

                <label className="dearly-btn-soft text-xs cursor-pointer">
                  <Upload className="w-4 h-4 text-dusty" />
                  <span>{audioFile ? audioFile.name : 'Or upload audio file'}</span>
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={(e) => {
                      setAudioFile(e.target.files?.[0] || null);
                      setRecordedBlob(null);
                      setRecordedPreview('');
                    }}
                    className="hidden"
                  />
                </label>
              </div>
              {recordedPreview && <audio src={recordedPreview} controls className="w-full" />}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs text-muted">
                <span>Paper style:</span>
                {Object.keys(PAPER_STYLES).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, paperStyle: st }))}
                    className={`px-3 py-1 rounded-full border capitalize ${
                      form.paperStyle === st ? 'border-dusty bg-blush/50 text-cocoa' : 'border-roseSoft/40'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <textarea
                rows={7}
                required
                value={form.letterContent}
                onChange={(e) => setForm((f) => ({ ...f, letterContent: e.target.value }))}
                placeholder="Write your letter here..."
                className="dearly-input font-editorial italic text-lg stationery-lined"
              />
            </div>
          )}

          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setModalOpen(false)} className="dearly-btn-soft">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="dearly-btn-primary">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
