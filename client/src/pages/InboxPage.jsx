import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { format, formatDistanceToNow } from 'date-fns';
import {
  Archive,
  Cake,
  Clock,
  Gift,
  Inbox as InboxIcon,
  Lock,
  Mail,
  MailOpen,
  Mic,
  Reply,
  Search,
  Sparkles,
  Unlock,
} from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingState, Modal } from '../components/UI';

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'letters', label: 'Letters' },
  { id: 'birthday', label: 'Birthday Letters' },
  { id: 'voiceNotes', label: 'Voice Notes' },
  { id: 'capsules', label: 'Memory Capsules' },
  { id: 'unread', label: 'Unread' },
  { id: 'archived', label: 'Archived' },
];

const STATIONERY_CLASSES = {
  blush: 'bg-[#FFF5F8] border-[#E8B8C8]',
  lavender: 'bg-[#F7F3FC] border-[#CDBCEB]',
  'cream-parchment': 'bg-[#FAF4ED] border-[#DFBEAE]',
  vintage: 'bg-[#FBF5F3] border-[#D4A5A5] stationery-lined',
  'minimal-white': 'bg-white border-roseSoft/40',
  floral: 'bg-[#FFF9F5] border-[#B7CEB2]',
  birthday: 'bg-[#FFF7EA] border-[#E8B8C8]',
};

export default function InboxPage() {
  const [params] = useSearchParams();
  const { showToast } = useToast();

  const [category, setCategory] = useState(params.get('tab') || 'all');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const loadInbox = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(
        `/inbox?category=${encodeURIComponent(category)}${search ? `&q=${encodeURIComponent(search)}` : ''}`
      );
      setItems(data.items || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      showToast('Unable to load Dearly Inbox.', 'error');
    } finally {
      setLoading(false);
    }
  }, [category, search, showToast]);

  useEffect(() => {
    loadInbox();
  }, [loadInbox]);

  const handleOpenEntry = async (entry) => {
    setSelected(entry);
    if (!entry.isRead && !entry.isLocked) {
      if (entry.kind === 'letter' || entry.kind === 'birthday_letter') {
        await api.patch(`/inbox/letters/${entry.id}/state`, { markRead: true }).catch(() => null);
      } else if (entry.kind === 'voice_note') {
        await api.patch(`/inbox/voice-notes/${entry.id}/state`, { markRead: true }).catch(() => null);
      } else if (entry.kind === 'memory_capsule') {
        await api.post(`/inbox/capsules/${entry.id}/open`).catch(() => null);
      }
      loadInbox();
    }
  };

  const handleArchiveToggle = async (entry, e) => {
    e?.stopPropagation();
    const nextVal = !entry.isArchived;
    try {
      if (entry.kind === 'letter' || entry.kind === 'birthday_letter') {
        await api.patch(`/inbox/letters/${entry.id}/state`, { archived: nextVal });
      } else if (entry.kind === 'voice_note') {
        await api.patch(`/inbox/voice-notes/${entry.id}/state`, { archived: nextVal });
      } else if (entry.kind === 'memory_capsule') {
        await api.patch(`/inbox/capsules/${entry.id}/archive`, { archived: nextVal });
      }
      showToast(nextVal ? 'Moved to archive.' : 'Restored to inbox.');
      loadInbox();
    } catch {
      showToast('Could not update archive status.', 'error');
    }
  };

  const handleUnlockCapsule = async (entry) => {
    try {
      const { data } = await api.post(`/inbox/capsules/${entry.id}/open`);
      showToast('Memory Capsule opened ♡');
      setSelected({
        ...entry,
        isLocked: false,
        item: data.capsule,
      });
      loadInbox();
    } catch (err) {
      showToast(err.response?.data?.message || 'This capsule is still sealed until its opening date.', 'info');
    }
  };

  const handleReplySubmit = async (e) => {
    e.preventDefault();
    if (!replyText.trim() || !selected?.sender?.username) return;
    setSendingReply(true);
    try {
      await api.post('/inbox/letters', {
        recipientUsername: selected.sender.username,
        title: `Re: ${selected.title}`,
        content: replyText.trim(),
        parentLetter: selected.id,
        stationeryStyle: selected.item?.stationeryStyle || 'blush',
      });
      setReplyText('');
      showToast(`Reply sent to @${selected.sender.username} ♡`);
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not send reply.', 'error');
    } finally {
      setSendingReply(false);
    }
  };

  const getKindIcon = (kind, isLocked) => {
    if (kind === 'birthday_letter') return <Cake className="w-4 h-4 text-dusty" />;
    if (kind === 'voice_note') return <Mic className="w-4 h-4 text-dusty" />;
    if (kind === 'memory_capsule') return isLocked ? <Lock className="w-4 h-4 text-dusty" /> : <Gift className="w-4 h-4 text-dusty" />;
    return <Mail className="w-4 h-4 text-dusty" />;
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa flex items-center gap-2">
            <InboxIcon className="w-7 h-7 text-dusty" /> Dearly Inbox
            {unreadCount > 0 && (
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-blush text-cocoa font-sans">
                {unreadCount} unread
              </span>
            )}
          </h1>
          <p className="text-sm text-muted">
            Personal letters, birthday wishes, voice notes & sealed memory capsules from people you care about.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link to="/app/letters" className="dearly-btn-soft text-xs">
            Write a Letter
          </Link>
          <Link to="/app/capsules" className="dearly-btn-primary text-xs">
            Send Memory Capsule
          </Link>
        </div>
      </div>

      {/* Category Pills & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition ${
                category === cat.id ? 'bg-blush text-cocoa shadow-sm' : 'dearly-btn-soft py-1.5 px-3.5'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadInbox();
          }}
          className="relative w-full sm:w-60"
        >
          <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search inbox..."
            className="dearly-input pl-9 py-1.5 text-xs"
          />
        </form>
      </div>

      {loading ? (
        <LoadingState label="Checking your letterbox..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="Your Dearly letterbox is quiet"
          description="Letters, birthday wishes, voice notes, and memory capsules sent by friends will appear here."
          action={
            <Link to="/app/discover" className="dearly-btn-soft text-xs">
              Discover Friends on Dearly
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {items.map((entry) => (
            <div
              key={`${entry.kind}-${entry.id}`}
              onClick={() => handleOpenEntry(entry)}
              className={`dearly-card p-4 sm:p-5 flex items-start justify-between gap-4 cursor-pointer hover:border-dusty/60 transition ${
                !entry.isRead ? 'ring-1 ring-dusty/50' : ''
              }`}
            >
              <div className="flex items-start gap-3.5 min-w-0">
                {entry.sender?.avatarUrl ? (
                  <img
                    src={resolveMediaUrl(entry.sender.avatarUrl)}
                    alt={entry.sender.name}
                    className="w-11 h-11 rounded-full object-cover shrink-0 border border-roseSoft/50"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full bg-blush/60 flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4 text-dusty" />
                  </div>
                )}

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-blush/45 text-cocoa">
                      {getKindIcon(entry.kind, entry.isLocked)}
                      <span className="capitalize">{entry.kind.replace('_', ' ')}</span>
                    </span>
                    {!entry.isRead && (
                      <span className="w-2 h-2 rounded-full bg-dusty inline-block" title="Unread" />
                    )}
                    <span className="text-xs font-medium text-cocoa">
                      {entry.sender?.name}{' '}
                      <span className="text-muted font-normal">@{entry.sender?.username}</span>
                    </span>
                    <span className="text-[11px] text-muted">
                      · {formatDistanceToNow(new Date(entry.receivedAt), { addSuffix: true })}
                    </span>
                  </div>
                  <h3 className="font-serif text-lg text-cocoa truncate">{entry.title}</h3>
                  <p className="text-xs text-muted line-clamp-2">{entry.preview}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => handleArchiveToggle(entry, e)}
                title={entry.isArchived ? 'Restore to inbox' : 'Archive'}
                className="p-2 rounded-full border border-roseSoft/40 text-muted hover:text-cocoa shrink-0"
              >
                <Archive className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => {
          setSelected(null);
          setReplyText('');
        }}
        title={selected?.title || 'Message'}
      >
        {selected && (
          <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
            <div className="flex items-center justify-between text-xs text-muted border-b border-roseSoft/30 pb-2">
              <span>
                From{' '}
                <Link to={`/profile/${selected.sender?.username}`} className="text-dusty font-medium hover:underline">
                  {selected.sender?.name} (@{selected.sender?.username})
                </Link>
              </span>
              <span>{format(new Date(selected.receivedAt), 'PPP')}</span>
            </div>

            {selected.isLocked ? (
              <div className="rounded-3xl bg-blush/35 border border-roseSoft/50 p-6 text-center space-y-3">
                <Lock className="w-8 h-8 text-dusty mx-auto" />
                <p className="font-serif text-xl text-cocoa">Sealed Until Opening Date</p>
                <p className="text-xs text-muted">
                  Scheduled unlock: {format(new Date(selected.unlockDate), 'PPPp')} ({selected.item?.timezone || 'UTC'})
                </p>
                <div className="inline-flex items-center gap-1.5 text-xs text-cocoa bg-cream px-3 py-1 rounded-full">
                  <Clock className="w-3.5 h-3.5 text-dusty" />
                  Opens {formatDistanceToNow(new Date(selected.unlockDate), { addSuffix: true })}
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => handleUnlockCapsule(selected)}
                    className="dearly-btn-primary text-xs"
                  >
                    <Unlock className="w-3.5 h-3.5" /> Try Opening Capsule
                  </button>
                </div>
              </div>
            ) : selected.kind === 'voice_note' ? (
              <div className="rounded-3xl bg-cream border border-roseSoft/45 p-5 space-y-3">
                {selected.item?.description && <p className="text-sm text-cocoa/85">{selected.item.description}</p>}
                <audio controls src={resolveMediaUrl(selected.item?.audioUrl)} className="w-full" />
              </div>
            ) : selected.kind === 'memory_capsule' ? (
              <div className="space-y-4">
                <div className="rounded-3xl bg-blush/25 border border-roseSoft/45 p-5 space-y-2">
                  {selected.item?.specialNote && (
                    <p className="text-xs italic text-dusty">&ldquo;{selected.item.specialNote}&rdquo;</p>
                  )}
                  <p className="text-sm text-cocoa whitespace-pre-wrap leading-relaxed">{selected.item?.message}</p>
                </div>

                {selected.item?.attachments?.length > 0 && (
                  <div className="grid sm:grid-cols-2 gap-3">
                    {selected.item.attachments.map((att, idx) =>
                      att.mediaType === 'audio' ? (
                        <audio key={idx} controls src={resolveMediaUrl(att.url)} className="w-full" />
                      ) : att.mediaType === 'video' ? (
                        <video key={idx} controls src={resolveMediaUrl(att.url)} className="w-full rounded-2xl" />
                      ) : (
                        <img
                          key={idx}
                          src={resolveMediaUrl(att.url)}
                          alt={att.caption}
                          className="w-full h-44 object-cover rounded-2xl border border-roseSoft/40"
                        />
                      )
                    )}
                  </div>
                )}

                {selected.item?.attachedMemories?.length > 0 && (
                  <div className="grid sm:grid-cols-2 gap-3">
                    {selected.item.attachedMemories.map((m) => (
                      <div key={m._id} className="polaroid-frame space-y-1">
                        <img src={resolveMediaUrl(m.mediaUrl)} alt={m.title} className="w-full h-36 object-cover rounded" />
                        <p className="font-serif text-xs text-cocoa">{m.title}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div
                  className={`rounded-3xl border p-6 shadow-sm space-y-3 ${
                    STATIONERY_CLASSES[selected.item?.stationeryStyle || 'blush'] || STATIONERY_CLASSES.blush
                  }`}
                >
                  {selected.kind === 'birthday_letter' && (
                    <span className="inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full bg-blush text-cocoa">
                      <Cake className="w-3.5 h-3.5" /> Birthday Wishes
                    </span>
                  )}
                  <p className="font-editorial text-lg text-[#564348] whitespace-pre-wrap leading-relaxed">
                    {selected.item?.content}
                  </p>
                </div>

                {selected.item?.photos?.length > 0 && (
                  <div className="grid grid-cols-2 gap-3">
                    {selected.item.photos.map((p, idx) => (
                      <img
                        key={idx}
                        src={resolveMediaUrl(p.url)}
                        alt={p.title}
                        className="w-full h-40 object-cover rounded-2xl border border-roseSoft/40"
                      />
                    ))}
                  </div>
                )}

                <form onSubmit={handleReplySubmit} className="space-y-2 pt-2 border-t border-roseSoft/30">
                  <label className="text-xs font-medium text-cocoa flex items-center gap-1">
                    <Reply className="w-3.5 h-3.5 text-dusty" /> Reply with a Letter
                  </label>
                  <textarea
                    rows={3}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={`Write back to @${selected.sender?.username}...`}
                    className="dearly-input text-xs"
                  />
                  <button type="submit" disabled={sendingReply} className="dearly-btn-primary text-xs">
                    <MailOpen className="w-3.5 h-3.5" /> {sendingReply ? 'Sending...' : 'Send Reply'}
                  </button>
                </form>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
