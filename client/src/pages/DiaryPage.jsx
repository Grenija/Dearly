import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import {
  Bold,
  Calendar,
  Flame,
  Heart,
  Image as ImageIcon,
  Italic,
  List,
  Loader2,
  Lock,
  MapPin,
  Mic,
  PenLine,
  Plus,
  Quote,
  Search,
  Sparkles,
  Trash2,
  Underline,
  Unlock,
  Video,
} from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { JOURNAL_CATEGORIES, MOODS, WEATHER_OPTIONS } from '../utils/constants';
import { EmptyState, LoadingState, Modal } from '../components/UI';
import VisibilitySelector from '../components/VisibilitySelector';

const DAILY_PROMPTS = [
  'What small moment brought you peace today?',
  'What made you smile unexpectedly today?',
  'Describe a sensory detail from today you want to keep forever.',
  'What is something you are grateful for right now?',
  'What is one gentle lesson today taught you?',
];

const TEMPLATES = [
  {
    name: 'Morning Pages',
    category: 'Daily Diary',
    html: '<p><strong>Morning intention:</strong> </p><p><strong>How my heart feels:</strong> </p><p><strong>Today I look forward to:</strong> </p>',
  },
  {
    name: 'Gratitude Check-In',
    category: 'Gratitude Journal',
    html: '<p><strong>Three things I am grateful for:</strong></p><ul><li></li><li></li><li></li></ul>',
  },
  {
    name: 'End-of-Day Reflection',
    category: 'Personal Growth',
    html: '<p><strong>Highlight of the day:</strong> </p><p><strong>One thing I learned:</strong> </p><p><strong>Tomorrow I will give myself grace for:</strong> </p>',
  },
  {
    name: 'Travel Postcard',
    category: 'Travel Journal',
    html: '<p><strong>Where I am:</strong> </p><p><strong>The atmosphere & colors:</strong> </p><p><strong>A memory from today:</strong> </p>',
  },
];

function RichEditor({ value, onChange }) {
  const editorRef = useRef(null);

  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== value) {
      editorRef.current.innerHTML = value || '';
    }
  }, [value]);

  const exec = (cmd, arg = null) => {
    document.execCommand(cmd, false, arg);
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }
  };

  return (
    <div className="rounded-2xl border border-roseSoft/50 bg-white/95 overflow-hidden">
      <div className="flex flex-wrap items-center gap-1 px-3 py-2 border-b border-roseSoft/35 bg-cream/80">
        {[
          { icon: Bold, cmd: 'bold', label: 'Bold' },
          { icon: Italic, cmd: 'italic', label: 'Italic' },
          { icon: Underline, cmd: 'underline', label: 'Underline' },
          { icon: List, cmd: 'insertUnorderedList', label: 'Bullet List' },
          { icon: Quote, cmd: 'formatBlock', arg: 'blockquote', label: 'Quote' },
        ].map((btn) => {
          const Icon = btn.icon;
          return (
            <button
              key={btn.label}
              type="button"
              onClick={() => exec(btn.cmd, btn.arg)}
              className="p-1.5 rounded-lg text-cocoa/80 hover:bg-blush/50 hover:text-cocoa transition"
              title={btn.label}
            >
              <Icon className="w-4 h-4" />
            </button>
          );
        })}
      </div>
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        onInput={(e) => onChange(e.currentTarget.innerHTML)}
        className="min-h-[180px] p-4 text-sm text-cocoa leading-relaxed focus:outline-none prose prose-sm max-w-none"
      />
    </div>
  );
}

export default function DiaryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [entries, setEntries] = useState([]);
  const [streaks, setStreaks] = useState({ currentStreak: 0, longestStreak: 0 });
  const [moodCalendar, setMoodCalendar] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    q: '',
    mood: '',
    category: '',
    isDraft: 'false',
    isFavorite: '',
    date: searchParams.get('date') || '',
  });

  const [editorOpen, setEditorOpen] = useState(searchParams.get('new') === '1');
  const [viewingEntry, setViewingEntry] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [autosaveStatus, setAutosaveStatus] = useState('');

  // PIN lock states
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [unlockEntryTarget, setUnlockEntryTarget] = useState(null);
  const [unlockPinInput, setUnlockPinInput] = useState('');

  // Voice-to-text & Offline draft recovery
  const [dictating, setDictating] = useState(false);
  const speechRef = useRef(null);
  const draftStorageKey = user?._id ? `dearly_offline_draft_${user._id}` : null;
  const [offlineDraftAvailable, setOfflineDraftAvailable] = useState(false);

  const defaultEntryVisibility = user?.preferences?.defaultVisibility === 'public' ? 'public' : 'only_me';
  const [showReflections, setShowReflections] = useState(false);
  const [form, setForm] = useState({
    title: '',
    content: '',
    templateUsed: '',
    reflectionAnswers: { smiled: '', grateful: '', learned: '', improve: '', remember: '' },
    entryDate: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
    mood: 'Peaceful',
    emotionTags: '',
    category: 'Daily Diary',
    weather: '',
    location: '',
    visibility: defaultEntryVisibility,
    allowedUsernames: '',
    isFavorite: false,
    isDraft: false,
    isPinLocked: false,
  });
  const [files, setFiles] = useState([]);

  useEffect(() => {
    if (!editingId && !editorOpen) {
      setForm((f) => ({ ...f, visibility: defaultEntryVisibility }));
    }
  }, [defaultEntryVisibility, editingId, editorOpen]);

  useEffect(() => {
    if (draftStorageKey && localStorage.getItem(draftStorageKey)) {
      setOfflineDraftAvailable(true);
    }
  }, [draftStorageKey]);

  const fetchEntries = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const params = {
          page,
          limit: 9,
          q: filters.q || undefined,
          mood: filters.mood || undefined,
          category: filters.category || undefined,
          isDraft: filters.isDraft || undefined,
          isFavorite: filters.isFavorite || undefined,
        };
        if (filters.date) {
          params.startDate = `${filters.date}T00:00:00`;
          params.endDate = `${filters.date}T23:59:59`;
        }
        const { data } = await api.get('/journal', { params });
        setEntries(data.entries || []);
        setStreaks(data.streaks || { currentStreak: 0, longestStreak: 0 });
        setMoodCalendar(data.moodCalendar || []);
        setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
      } catch {
        showToast('Could not load diary entries.', 'error');
      } finally {
        setLoading(false);
      }
    },
    [filters, showToast]
  );

  useEffect(() => {
    fetchEntries(1);
  }, [fetchEntries]);

  useEffect(() => {
    const id = searchParams.get('id');
    if (id) {
      api
        .get(`/journal/${id}`)
        .then((res) => {
          if (res.data.locked) {
            setUnlockEntryTarget(res.data.entry);
          } else {
            setViewingEntry(res.data.entry);
          }
        })
        .catch(() => null);
    }
  }, [searchParams]);

  // Save offline draft locally while typing & sync/autosave to backend when editing
  useEffect(() => {
    if (!editorOpen || !draftStorageKey) return;
    if (form.title.trim() || form.content.trim()) {
      localStorage.setItem(draftStorageKey, JSON.stringify({ ...form, savedAt: new Date().toISOString() }));
    }
  }, [editorOpen, form, draftStorageKey]);

  useEffect(() => {
    if (!editorOpen || !editingId || !form.title.trim()) return undefined;
    const timer = setTimeout(async () => {
      try {
        setAutosaveStatus('Saving draft...');
        await api.put(`/journal/${editingId}`, {
          title: form.title,
          content: form.content,
          templateUsed: form.templateUsed,
          reflectionAnswers: JSON.stringify(form.reflectionAnswers),
          mood: form.mood,
          category: form.category,
          weather: form.weather,
          location: form.location,
          emotionTags: form.emotionTags,
          isDraft: form.isDraft,
          isPinLocked: form.isPinLocked,
          visibility: form.visibility,
        });
        setAutosaveStatus(`Autosaved at ${format(new Date(), 'HH:mm')}`);
      } catch {
        setAutosaveStatus('Saved locally (offline draft)');
      }
    }, 2500);
    return () => clearTimeout(timer);
  }, [editorOpen, editingId, form]);

  const resetForm = () => {
    setEditingId(null);
    setFiles([]);
    setAutosaveStatus('');
    setShowReflections(false);
    setForm({
      title: '',
      content: '',
      templateUsed: '',
      reflectionAnswers: { smiled: '', grateful: '', learned: '', improve: '', remember: '' },
      entryDate: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
      mood: 'Peaceful',
      emotionTags: '',
      category: 'Daily Diary',
      weather: '',
      location: '',
      visibility: defaultEntryVisibility,
      allowedUsernames: '',
      isFavorite: false,
      isDraft: false,
      isPinLocked: false,
    });
  };

  const openNew = () => {
    resetForm();
    setEditorOpen(true);
  };

  const openWriteAboutToday = () => {
    resetForm();
    const todayPrompt = DAILY_PROMPTS[new Date().getDate() % DAILY_PROMPTS.length];
    setForm((f) => ({
      ...f,
      title: format(new Date(), 'EEEE, MMMM d'),
      content: `<p><em>Prompt: ${todayPrompt}</em></p><p></p>`,
    }));
    setShowReflections(true);
    setEditorOpen(true);
  };

  const restoreOfflineDraft = () => {
    if (!draftStorageKey) return;
    try {
      const saved = JSON.parse(localStorage.getItem(draftStorageKey));
      if (saved) {
        setForm((f) => ({ ...f, ...saved }));
        setEditorOpen(true);
        showToast('Offline draft restored ♡');
      }
    } catch {
      // ignore
    }
  };

  const openEntryCard = (entry) => {
    if (entry.isPinLocked) {
      setUnlockEntryTarget(entry);
      setUnlockPinInput('');
    } else {
      setViewingEntry(entry);
    }
  };

  const handleUnlockEntry = async (e) => {
    e.preventDefault();
    if (!unlockEntryTarget) return;
    try {
      const { data } = await api.post(`/journal/${unlockEntryTarget._id}/unlock`, { pin: unlockPinInput });
      setUnlockEntryTarget(null);
      setUnlockPinInput('');
      setViewingEntry(data.entry);
    } catch (err) {
      showToast(err.response?.data?.message || 'Incorrect PIN.', 'error');
    }
  };

  const handleSavePin = async (e) => {
    e.preventDefault();
    try {
      await api.post('/journal/pin', { pin: newPin });
      await refreshUser();
      setPinModalOpen(false);
      setNewPin('');
      showToast('Journal privacy PIN saved ♡');
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not set PIN.', 'error');
    }
  };

  const toggleDictation = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showToast('Voice-to-text is not supported in this browser.', 'info');
      return;
    }
    if (dictating && speechRef.current) {
      speechRef.current.stop();
      setDictating(false);
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .slice(event.resultIndex)
        .map((r) => r[0].transcript)
        .join(' ');
      setForm((f) => ({ ...f, content: `${f.content || ''}<p>${transcript}</p>` }));
    };
    recognition.onerror = () => setDictating(false);
    recognition.onend = () => setDictating(false);
    speechRef.current = recognition;
    recognition.start();
    setDictating(true);
    showToast('Listening... speak your thoughts ♡', 'info');
  };

  const openEdit = (entry) => {
    setViewingEntry(null);
    setEditingId(entry._id);
    setFiles([]);
    setForm({
      title: entry.title || '',
      content: entry.content || '',
      templateUsed: entry.templateUsed || '',
      reflectionAnswers: {
        smiled: entry.reflectionAnswers?.smiled || '',
        grateful: entry.reflectionAnswers?.grateful || '',
        learned: entry.reflectionAnswers?.learned || '',
        improve: entry.reflectionAnswers?.improve || '',
        remember: entry.reflectionAnswers?.remember || '',
      },
      entryDate: entry.entryDate ? format(new Date(entry.entryDate), "yyyy-MM-dd'T'HH:mm") : '',
      mood: entry.mood || 'Peaceful',
      emotionTags: (entry.emotionTags || []).join(', '),
      category: entry.category || 'Daily Diary',
      weather: entry.weather || '',
      location: entry.location || '',
      visibility: entry.visibility || 'private',
      allowedUsernames: Array.isArray(entry.allowedUsers)
        ? entry.allowedUsers
            .map((u) => (typeof u === 'object' ? u.username : ''))
            .filter(Boolean)
            .join(', ')
        : '',
      isFavorite: Boolean(entry.isFavorite),
      isDraft: Boolean(entry.isDraft),
      isPinLocked: Boolean(entry.isPinLocked),
    });
    setEditorOpen(true);
  };

  const saveEntry = async (asDraft = false) => {
    if (!form.title.trim()) {
      showToast('Please give your entry a title.', 'error');
      return;
    }
    if (form.isPinLocked && !user?.hasJournalPin) {
      showToast('Please set your Journal PIN first using the Lock PIN button.', 'error');
      setPinModalOpen(true);
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('content', form.content);
      fd.append('templateUsed', form.templateUsed);
      fd.append('reflectionAnswers', JSON.stringify(form.reflectionAnswers));
      fd.append('entryDate', form.entryDate);
      fd.append('mood', form.mood);
      fd.append('emotionTags', form.emotionTags);
      fd.append('category', form.category);
      fd.append('weather', form.weather);
      fd.append('location', form.location);
      fd.append('visibility', form.visibility);
      if (form.allowedUsernames) fd.append('allowedUsernames', form.allowedUsernames);
      fd.append('isFavorite', String(form.isFavorite));
      fd.append('isDraft', String(asDraft));
      fd.append('isPinLocked', String(form.isPinLocked));
      files.forEach((f) => fd.append('attachments', f));

      if (editingId) {
        await api.put(`/journal/${editingId}`, fd);
        showToast(asDraft ? 'Saved as draft ♡' : 'Diary entry updated ♡');
      } else {
        await api.post('/journal', fd);
        showToast(asDraft ? 'Draft saved ♡' : 'Memory written to your diary ♡');
      }
      if (draftStorageKey) {
        localStorage.removeItem(draftStorageKey);
        setOfflineDraftAvailable(false);
      }
      setEditorOpen(false);
      setSearchParams({});
      resetForm();
      fetchEntries(1);
    } catch (err) {
      showToast(err.response?.data?.message || 'Saved locally offline — will sync when connected.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleFavorite = async (id, e) => {
    e?.stopPropagation();
    try {
      await api.patch(`/journal/${id}/favorite`);
      fetchEntries(pagination.page);
    } catch {
      showToast('Could not update favorite.', 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/journal/${id}`);
      showToast('Moved to Recycle Bin.');
      setViewingEntry(null);
      fetchEntries(pagination.page);
    } catch {
      showToast('Failed to delete entry.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa">Digital Diary</h1>
          <p className="text-sm text-muted">Daily prompts, reflections, mood tracking, templates, and private PIN lock.</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" onClick={() => setPinModalOpen(true)} className="dearly-btn-soft text-xs">
            <Lock className="w-3.5 h-3.5 text-dusty" /> {user?.hasJournalPin ? 'Update PIN' : 'Set Lock PIN'}
          </button>
          <button type="button" onClick={openWriteAboutToday} className="dearly-btn-soft">
            <Sparkles className="w-4 h-4 text-dusty" /> Write About Today
          </button>
          <button type="button" onClick={openNew} className="dearly-btn-primary">
            <Plus className="w-4 h-4" /> New Entry
          </button>
        </div>
      </div>

      {/* Streaks & Mood Strip + Offline Draft Recovery */}
      <div className="grid lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 dearly-card p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-blush/70 flex items-center justify-center">
              <Flame className="w-5 h-5 text-dusty" />
            </div>
            <div>
              <p className="font-serif text-xl text-cocoa">{streaks.currentStreak} Day Streak</p>
              <p className="text-xs text-muted">Best streak: {streaks.longestStreak} days</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 dearly-card p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto">
            <span className="text-xs text-muted whitespace-nowrap">Recent Moods:</span>
            {moodCalendar.slice(0, 12).map((m, idx) => {
              const info = MOODS.find((x) => x.name === m.mood);
              return (
                <span
                  key={idx}
                  title={`${format(new Date(m.date), 'MMM d')}: ${m.mood}`}
                  className="w-7 h-7 rounded-full bg-cream border border-roseSoft/50 flex items-center justify-center text-sm shrink-0"
                >
                  {info?.emoji || '🤍'}
                </span>
              );
            })}
          </div>
          {offlineDraftAvailable && (
            <button type="button" onClick={restoreOfflineDraft} className="dearly-btn-soft text-xs py-1.5">
              Restore Unsaved Draft
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="dearly-card p-4 grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={filters.q}
            onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
            placeholder="Search titles, feelings, places..."
            className="dearly-input pl-10"
          />
        </div>
        <select
          value={filters.mood}
          onChange={(e) => setFilters((f) => ({ ...f, mood: e.target.value }))}
          className="dearly-input"
        >
          <option value="">All Moods</option>
          {MOODS.map((m) => (
            <option key={m.name} value={m.name}>
              {m.emoji} {m.name}
            </option>
          ))}
        </select>
        <select
          value={filters.category}
          onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
          className="dearly-input"
        >
          <option value="">All Categories</option>
          {JOURNAL_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={filters.date}
          onChange={(e) => setFilters((f) => ({ ...f, date: e.target.value }))}
          className="dearly-input"
        />
        <select
          value={filters.isDraft === 'true' ? 'drafts' : filters.isFavorite === 'true' ? 'favorites' : 'published'}
          onChange={(e) => {
            const v = e.target.value;
            if (v === 'drafts') setFilters((f) => ({ ...f, isDraft: 'true', isFavorite: '' }));
            else if (v === 'favorites') setFilters((f) => ({ ...f, isDraft: 'false', isFavorite: 'true' }));
            else setFilters((f) => ({ ...f, isDraft: 'false', isFavorite: '' }));
          }}
          className="dearly-input"
        >
          <option value="published">Published Entries</option>
          <option value="favorites">Favorites Only</option>
          <option value="drafts">Saved Drafts</option>
        </select>
      </div>

      {/* Entries Grid */}
      {loading ? (
        <LoadingState label="Opening your diary pages..." />
      ) : entries.length === 0 ? (
        <EmptyState
          title="No diary entries found"
          description="Your pages are waiting. Click 'Write About Today' for a gentle daily prompt."
          actionLabel="Write About Today"
          onAction={openWriteAboutToday}
        />
      ) : (
        <>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {entries.map((entry) => {
              const moodInfo = MOODS.find((m) => m.name === entry.mood);
              return (
                <article
                  key={entry._id}
                  onClick={() => openEntryCard(entry)}
                  className="dearly-card p-5 cursor-pointer hover:-translate-y-1 transition flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-muted flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-dusty" />
                        {format(new Date(entry.entryDate), 'MMM d, yyyy')}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="px-2.5 py-0.5 rounded-full text-xs bg-blush/65 text-cocoa">
                          {moodInfo?.emoji} {entry.mood}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => handleToggleFavorite(entry._id, e)}
                          className="p-1 text-dusty hover:scale-110 transition"
                          aria-label="Favorite entry"
                        >
                          <Heart className={`w-4 h-4 ${entry.isFavorite ? 'fill-dusty' : ''}`} />
                        </button>
                      </div>
                    </div>

                    <h3 className="font-serif text-xl text-cocoa line-clamp-1 flex items-center gap-1.5">
                      {entry.isPinLocked && <Lock className="w-4 h-4 text-dusty shrink-0" />}
                      <span>{entry.title}</span>
                    </h3>
                    <p className="text-sm text-cocoa/80 line-clamp-3 leading-relaxed">
                      {entry.plainText || 'Attached media memory'}
                    </p>

                    {!entry.isPinLocked && entry.photos?.length > 0 && (
                      <div className="grid grid-cols-3 gap-1.5 pt-1">
                        {entry.photos.slice(0, 3).map((p, idx) => (
                          <img
                            key={idx}
                            src={resolveMediaUrl(p.url)}
                            alt="Attachment"
                            className="h-16 w-full object-cover rounded-xl"
                            loading="lazy"
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-roseSoft/25 text-xs text-muted">
                    <span>{entry.category}</span>
                    <div className="flex items-center gap-2">
                      {entry.videos?.length > 0 && <Video className="w-3.5 h-3.5 text-dusty" />}
                      {entry.voiceNotes?.length > 0 && <Mic className="w-3.5 h-3.5 text-dusty" />}
                      {entry.isDraft && <span className="px-2 py-0.5 rounded-full bg-lavender text-cocoa">Draft</span>}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex justify-center gap-2 pt-4">
              {Array.from({ length: pagination.totalPages }).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => fetchEntries(idx + 1)}
                  className={`w-9 h-9 rounded-full text-sm transition ${
                    pagination.page === idx + 1
                      ? 'bg-dusty text-cream'
                      : 'bg-white border border-roseSoft/50 text-cocoa hover:bg-blush/40'
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {/* Unlock PIN-Protected Entry Modal */}
      <Modal
        open={Boolean(unlockEntryTarget)}
        onClose={() => setUnlockEntryTarget(null)}
        title="Private Entry Locked"
        subtitle="Enter your diary PIN to read this page."
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleUnlockEntry} className="space-y-4">
          <input
            type="password"
            inputMode="numeric"
            required
            value={unlockPinInput}
            onChange={(e) => setUnlockPinInput(e.target.value)}
            placeholder="Enter PIN"
            className="dearly-input text-center tracking-[0.3em]"
          />
          <button type="submit" className="dearly-btn-primary w-full">
            <Unlock className="w-4 h-4" /> Unlock Entry
          </button>
        </form>
      </Modal>

      {/* Set PIN Modal */}
      <Modal
        open={pinModalOpen}
        onClose={() => setPinModalOpen(false)}
        title="Set Journal Privacy PIN"
        subtitle="Protect sensitive diary entries with a 4–8 digit PIN."
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleSavePin} className="space-y-4">
          <input
            type="password"
            inputMode="numeric"
            required
            minLength={4}
            maxLength={8}
            value={newPin}
            onChange={(e) => setNewPin(e.target.value)}
            placeholder="4-8 digit PIN"
            className="dearly-input text-center tracking-[0.3em]"
          />
          <button type="submit" className="dearly-btn-primary w-full">
            Save PIN
          </button>
        </form>
      </Modal>

      {/* View Entry Modal */}
      <Modal
        open={Boolean(viewingEntry)}
        onClose={() => {
          setViewingEntry(null);
          if (searchParams.get('id')) setSearchParams({});
        }}
        title={viewingEntry?.title || ''}
        subtitle={
          viewingEntry
            ? `${format(new Date(viewingEntry.entryDate), 'EEEE, MMMM d, yyyy · h:mm a')} · ${viewingEntry.category}`
            : ''
        }
        maxWidth="max-w-3xl"
      >
        {viewingEntry && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-3 py-1 rounded-full bg-blush text-cocoa">Mood: {viewingEntry.mood}</span>
              {viewingEntry.weather && (
                <span className="px-3 py-1 rounded-full bg-ivory text-cocoa">{viewingEntry.weather}</span>
              )}
              {viewingEntry.location && (
                <span className="px-3 py-1 rounded-full bg-sage/60 text-cocoa flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> {viewingEntry.location}
                </span>
              )}
              {(viewingEntry.emotionTags || []).map((tag) => (
                <span key={tag} className="px-2.5 py-1 rounded-full bg-lavender/60 text-cocoa">
                  #{tag}
                </span>
              ))}
            </div>

            <div
              className="rounded-2xl bg-white/85 border border-roseSoft/35 p-6 text-cocoa leading-relaxed prose max-w-none"
              dangerouslySetInnerHTML={{ __html: viewingEntry.content || `<p>${viewingEntry.plainText}</p>` }}
            />

            {viewingEntry.reflectionAnswers &&
              Object.values(viewingEntry.reflectionAnswers).some((v) => v && v.trim()) && (
                <div className="rounded-2xl bg-blush/25 border border-roseSoft/40 p-4 space-y-1.5 text-xs">
                  <p className="font-semibold text-dusty uppercase tracking-wider">Daily Reflection</p>
                  {viewingEntry.reflectionAnswers.smiled && (
                    <p><strong>Smiled about:</strong> {viewingEntry.reflectionAnswers.smiled}</p>
                  )}
                  {viewingEntry.reflectionAnswers.grateful && (
                    <p><strong>Grateful for:</strong> {viewingEntry.reflectionAnswers.grateful}</p>
                  )}
                  {viewingEntry.reflectionAnswers.learned && (
                    <p><strong>Learned:</strong> {viewingEntry.reflectionAnswers.learned}</p>
                  )}
                  {viewingEntry.reflectionAnswers.improve && (
                    <p><strong>To improve:</strong> {viewingEntry.reflectionAnswers.improve}</p>
                  )}
                  {viewingEntry.reflectionAnswers.remember && (
                    <p><strong>Remember:</strong> {viewingEntry.reflectionAnswers.remember}</p>
                  )}
                </div>
              )}

            {viewingEntry.photos?.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {viewingEntry.photos.map((p, idx) => (
                  <img
                    key={idx}
                    src={resolveMediaUrl(p.url)}
                    alt="Entry photo"
                    className="rounded-2xl object-cover w-full h-40 border border-roseSoft/40"
                  />
                ))}
              </div>
            )}

            {viewingEntry.videos?.length > 0 && (
              <div className="space-y-3">
                {viewingEntry.videos.map((v, idx) => (
                  <video
                    key={idx}
                    src={resolveMediaUrl(v.url)}
                    controls
                    className="w-full rounded-2xl border border-roseSoft/40 max-h-80"
                  />
                ))}
              </div>
            )}

            {viewingEntry.voiceNotes?.length > 0 && (
              <div className="space-y-2">
                {viewingEntry.voiceNotes.map((a, idx) => (
                  <div key={idx} className="rounded-2xl bg-blush/30 p-3 flex items-center gap-3">
                    <Mic className="w-4 h-4 text-dusty" />
                    <audio src={resolveMediaUrl(a.url)} controls className="w-full h-9" />
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => handleDelete(viewingEntry._id)}
                className="dearly-btn-soft text-rose-600"
              >
                <Trash2 className="w-4 h-4" /> Delete
              </button>
              <button type="button" onClick={() => openEdit(viewingEntry)} className="dearly-btn-primary">
                <PenLine className="w-4 h-4" /> Edit Entry
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Create / Edit Entry Modal */}
      <Modal
        open={editorOpen}
        onClose={() => {
          setEditorOpen(false);
          setSearchParams({});
        }}
        title={editingId ? 'Edit Diary Entry' : 'New Diary Entry'}
        subtitle={autosaveStatus || 'Take a quiet breath and write freely.'}
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4">
          {/* Templates & Voice-to-Text */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {TEMPLATES.map((tpl) => (
                <button
                  key={tpl.name}
                  type="button"
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      templateUsed: tpl.name,
                      category: tpl.category,
                      content: f.content ? `${f.content}${tpl.html}` : tpl.html,
                    }))
                  }
                  className="px-3 py-1 rounded-full text-[11px] bg-white border border-roseSoft/50 text-cocoa hover:bg-blush/35"
                >
                  + {tpl.name}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={toggleDictation}
              className={`px-3 py-1 rounded-full text-xs border flex items-center gap-1.5 ${
                dictating ? 'bg-rose-500 text-white border-rose-500' : 'bg-cream border-roseSoft/60 text-cocoa'
              }`}
            >
              <Mic className="w-3.5 h-3.5" /> {dictating ? 'Stop Dictation' : 'Voice-to-Text'}
            </button>
          </div>

          <input
            type="text"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Give this moment a title..."
            className="dearly-input font-serif text-lg"
          />

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-muted block mb-1">Date & Time</label>
              <input
                type="datetime-local"
                value={form.entryDate}
                onChange={(e) => setForm((f) => ({ ...f, entryDate: e.target.value }))}
                className="dearly-input"
              />
            </div>
            <div>
              <label className="text-xs text-muted block mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                className="dearly-input"
              >
                {JOURNAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <VisibilitySelector
                visibility={form.visibility}
                onChange={(v) => setForm((f) => ({ ...f, visibility: v }))}
                allowedUsernames={form.allowedUsernames}
                onAllowedChange={(a) => setForm((f) => ({ ...f, allowedUsernames: a }))}
              />
            </div>
          </div>

          {/* Mood Pills */}
          <div>
            <label className="text-xs text-muted block mb-1.5">How are you feeling?</label>
            <div className="flex flex-wrap gap-2">
              {MOODS.map((m) => (
                <button
                  key={m.name}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, mood: m.name }))}
                  className={`px-3 py-1.5 rounded-full text-xs border transition ${
                    form.mood === m.name
                      ? 'bg-dusty text-cream border-dusty shadow-sm'
                      : 'bg-white border-roseSoft/50 text-cocoa hover:bg-blush/40'
                  }`}
                >
                  {m.emoji} {m.name}
                </button>
              ))}
            </div>
          </div>

          <RichEditor value={form.content} onChange={(html) => setForm((f) => ({ ...f, content: html }))} />

          {/* Daily Reflection Questions */}
          <div className="rounded-2xl bg-blush/20 border border-roseSoft/40 p-3.5">
            <button
              type="button"
              onClick={() => setShowReflections((s) => !s)}
              className="text-xs font-medium text-dusty flex items-center justify-between w-full"
            >
              <span>End-of-Day Reflection Questions (optional)</span>
              <span>{showReflections ? 'Hide' : 'Expand'}</span>
            </button>
            {showReflections && (
              <div className="grid sm:grid-cols-2 gap-2.5 mt-3">
                {[
                  ['smiled', 'What made you smile today?'],
                  ['grateful', 'What are you grateful for?'],
                  ['learned', 'What did you learn?'],
                  ['improve', 'What would you like to improve?'],
                  ['remember', 'One thing you want to remember?'],
                ].map(([key, label]) => (
                  <input
                    key={key}
                    type="text"
                    value={form.reflectionAnswers[key] || ''}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        reflectionAnswers: { ...f.reflectionAnswers, [key]: e.target.value },
                      }))
                    }
                    placeholder={label}
                    className="dearly-input text-xs"
                  />
                ))}
              </div>
            )}
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={form.emotionTags}
              onChange={(e) => setForm((f) => ({ ...f, emotionTags: e.target.value }))}
              placeholder="Emotion tags (calm, cozy)"
              className="dearly-input"
            />
            <select
              value={form.weather}
              onChange={(e) => setForm((f) => ({ ...f, weather: e.target.value }))}
              className="dearly-input"
            >
              <option value="">Weather (optional)</option>
              {WEATHER_OPTIONS.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={form.location}
              onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
              placeholder="Location (optional)"
              className="dearly-input"
            />
          </div>

          <div className="rounded-2xl border border-dashed border-roseSoft p-4 bg-cream/60">
            <label className="flex items-center justify-between cursor-pointer text-sm text-cocoa">
              <span className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-dusty" /> Attach photos, videos, or voice notes
              </span>
              <span className="text-xs text-dusty font-medium">Choose files</span>
              <input
                type="file"
                multiple
                accept="image/*,video/*,audio/*"
                onChange={(e) => setFiles(Array.from(e.target.files || []))}
                className="hidden"
              />
            </label>
            {files.length > 0 && (
              <p className="text-xs text-muted mt-2">{files.length} file(s) ready to upload</p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex flex-wrap gap-4 text-xs text-cocoa">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isFavorite}
                  onChange={(e) => setForm((f) => ({ ...f, isFavorite: e.target.checked }))}
                />
                Favorite ♡
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isPinLocked}
                  onChange={(e) => setForm((f) => ({ ...f, isPinLocked: e.target.checked }))}
                />
                <Lock className="w-3.5 h-3.5 text-dusty" /> Lock with PIN
              </label>
            </div>
            <div className="flex items-center gap-3">
              <button type="button" disabled={saving} onClick={() => saveEntry(true)} className="dearly-btn-soft">
                Save Draft
              </button>
              <button type="button" disabled={saving} onClick={() => saveEntry(false)} className="dearly-btn-primary">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Sparkles className="w-4 h-4" /> Save Entry</>}
              </button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
