import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { Edit2, Flag, Heart, MessageCircle, Reply, Send, Smile, Sparkles, Star, Trash2 } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const REACTIONS = [
  { id: 'heart', label: 'Heart', icon: Heart },
  { id: 'sparkle', label: 'Sparkle', icon: Sparkles },
  { id: 'hug', label: 'Hug', icon: Smile },
  { id: 'star', label: 'Star', icon: Star },
];

export default function SocialInteractionBar({ targetType, targetId, ownerId, compact = false }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [reactionData, setReactionData] = useState({
    total: 0,
    counts: { heart: 0, sparkle: 0, hug: 0, star: 0 },
    myReaction: null,
    users: [],
  });
  const [comments, setComments] = useState([]);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [likesModalOpen, setLikesModalOpen] = useState(false);
  const [newText, setNewText] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');
  const [busy, setBusy] = useState(false);

  const loadInteractions = useCallback(async () => {
    if (!targetType || !targetId) return;
    try {
      const [rRes, cRes] = await Promise.all([
        api.get(`/social/reactions?targetType=${targetType}&targetId=${targetId}`),
        api.get(`/social/comments?targetType=${targetType}&targetId=${targetId}`),
      ]);
      setReactionData({
        total: rRes.data.total || 0,
        counts: rRes.data.counts || { heart: 0, sparkle: 0, hug: 0, star: 0 },
        myReaction: rRes.data.myReaction || null,
        users: rRes.data.users || [],
      });
      setComments(cRes.data.comments || []);
    } catch {
      // ignore unauthorized preview
    }
  }, [targetType, targetId]);

  useEffect(() => {
    loadInteractions();
  }, [loadInteractions]);

  const handleReact = async (reactionType) => {
    if (!user) {
      showToast('Please sign in to react to memories.', 'info');
      return;
    }
    const prev = reactionData;
    const isRemoving = prev.myReaction === reactionType;
    const nextCounts = { ...prev.counts };
    if (prev.myReaction) nextCounts[prev.myReaction] = Math.max(0, (nextCounts[prev.myReaction] || 0) - 1);
    if (!isRemoving) nextCounts[reactionType] = (nextCounts[reactionType] || 0) + 1;
    const nextTotal = Object.values(nextCounts).reduce((s, n) => s + n, 0);

    setReactionData({
      ...prev,
      counts: nextCounts,
      total: nextTotal,
      myReaction: isRemoving ? null : reactionType,
    });

    try {
      await api.post('/social/reactions', { targetType, targetId, reactionType });
      loadInteractions();
    } catch (err) {
      setReactionData(prev);
      showToast(err.response?.data?.message || 'Unable to save reaction.', 'error');
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!user) {
      showToast('Please sign in to leave a comment.', 'info');
      return;
    }
    if (!newText.trim()) return;
    setBusy(true);
    try {
      await api.post('/social/comments', {
        targetType,
        targetId,
        text: newText.trim(),
        parentComment: replyTo?._id || null,
      });
      setNewText('');
      setReplyTo(null);
      await loadInteractions();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not post comment.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async (id) => {
    if (!editText.trim()) return;
    try {
      await api.put(`/social/comments/${id}`, { text: editText.trim() });
      setEditingId(null);
      await loadInteractions();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not update comment.', 'error');
    }
  };

  const handleDeleteComment = async (id) => {
    try {
      await api.delete(`/social/comments/${id}`);
      await loadInteractions();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not delete comment.', 'error');
    }
  };

  const handleReportComment = async (comment) => {
    if (!user) return;
    try {
      await api.post('/social/report', {
        targetType: 'comment',
        targetId: comment._id,
        targetUser: comment.author?._id,
        reason: 'Inappropriate comment',
      });
      showToast('Comment reported privately.');
    } catch {
      showToast('Unable to report comment.', 'error');
    }
  };

  const topComments = comments.filter((c) => !c.parentComment);
  const repliesByParent = comments.reduce((acc, c) => {
    if (c.parentComment) {
      const key = String(c.parentComment);
      acc[key] = acc[key] || [];
      acc[key].push(c);
    }
    return acc;
  }, {});

  return (
    <div className={`pt-2 border-t border-roseSoft/30 space-y-2 ${compact ? 'text-[11px]' : 'text-xs'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          {REACTIONS.map((r) => {
            const Icon = r.icon;
            const active = reactionData.myReaction === r.id;
            const count = reactionData.counts[r.id] || 0;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => handleReact(r.id)}
                title={r.label}
                className={`px-2 py-1 rounded-full border inline-flex items-center gap-1 transition ${
                  active
                    ? 'bg-blush/70 border-dusty text-cocoa font-medium'
                    : 'border-roseSoft/35 text-muted hover:text-cocoa hover:bg-blush/25'
                }`}
              >
                <Icon className={`w-3 h-3 ${active ? 'fill-current text-dusty' : ''}`} />
                {count > 0 && <span>{count}</span>}
              </button>
            );
          })}
          {reactionData.total > 0 && (
            <button
              type="button"
              onClick={() => setLikesModalOpen((v) => !v)}
              className="text-[11px] text-muted hover:text-cocoa ml-1"
            >
              {reactionData.total} {reactionData.total === 1 ? 'reaction' : 'reactions'}
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setCommentsOpen((o) => !o)}
          className="inline-flex items-center gap-1 text-muted hover:text-cocoa px-2 py-1 rounded-full hover:bg-blush/25"
        >
          <MessageCircle className="w-3.5 h-3.5 text-dusty" />
          <span>{comments.length}</span>
        </button>
      </div>

      {likesModalOpen && reactionData.users.length > 0 && (
        <div className="rounded-xl bg-cream border border-roseSoft/40 p-2.5 flex flex-wrap gap-2">
          {reactionData.users.map((u) => (
            <Link
              key={`${u._id}-${u.reactionType}`}
              to={`/profile/${u.username}`}
              className="text-[11px] px-2 py-0.5 rounded-full bg-blush/40 text-cocoa hover:underline"
            >
              @{u.username} ({u.reactionType})
            </Link>
          ))}
        </div>
      )}

      {commentsOpen && (
        <div className="space-y-2.5 pt-1">
          {topComments.map((c) => {
            const isAuthor = user && String(c.author?._id) === String(user._id);
            const isOwner = user && ownerId && String(ownerId) === String(user._id);
            const replies = repliesByParent[String(c._id)] || [];

            return (
              <div key={c._id} className="space-y-1.5">
                <div className="rounded-xl bg-cream/80 border border-roseSoft/35 p-2.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <Link to={`/profile/${c.author?.username}`} className="font-medium text-cocoa hover:underline">
                      @{c.author?.username}
                    </Link>
                    <span className="text-[10px] text-muted">
                      {formatDistanceToNow(new Date(c.createdAt), { addSuffix: true })}
                      {c.isEdited ? ' · edited' : ''}
                    </span>
                  </div>

                  {editingId === c._id ? (
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        className="dearly-input py-1 px-2 text-xs"
                      />
                      <button type="button" onClick={() => handleSaveEdit(c._id)} className="dearly-btn-primary py-1 px-3 text-xs">
                        Save
                      </button>
                    </div>
                  ) : (
                    <p className="text-cocoa/90">{c.text}</p>
                  )}

                  <div className="flex items-center gap-3 text-[10px] text-muted pt-0.5">
                    {user && (
                      <button type="button" onClick={() => setReplyTo(c)} className="hover:text-cocoa inline-flex items-center gap-1">
                        <Reply className="w-3 h-3" /> Reply
                      </button>
                    )}
                    {isAuthor && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(c._id);
                          setEditText(c.text);
                        }}
                        className="hover:text-cocoa inline-flex items-center gap-1"
                      >
                        <Edit2 className="w-3 h-3" /> Edit
                      </button>
                    )}
                    {(isAuthor || isOwner) && (
                      <button
                        type="button"
                        onClick={() => handleDeleteComment(c._id)}
                        className="hover:text-rose-500 inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" /> Delete
                      </button>
                    )}
                    {user && !isAuthor && (
                      <button
                        type="button"
                        onClick={() => handleReportComment(c)}
                        className="hover:text-rose-500 inline-flex items-center gap-1 ml-auto"
                      >
                        <Flag className="w-2.5 h-2.5" /> Report
                      </button>
                    )}
                  </div>
                </div>

                {replies.map((rep) => {
                  const repAuthor = user && String(rep.author?._id) === String(user._id);
                  const repOwner = user && ownerId && String(ownerId) === String(user._id);
                  return (
                    <div key={rep._id} className="ml-5 rounded-xl bg-blush/25 border border-roseSoft/30 p-2 space-y-1">
                      <div className="flex items-center justify-between">
                        <Link to={`/profile/${rep.author?.username}`} className="font-medium text-cocoa hover:underline">
                          @{rep.author?.username}
                        </Link>
                        <span className="text-[10px] text-muted">
                          {formatDistanceToNow(new Date(rep.createdAt), { addSuffix: true })}
                        </span>
                      </div>
                      <p className="text-cocoa/90">{rep.text}</p>
                      {(repAuthor || repOwner) && (
                        <button
                          type="button"
                          onClick={() => handleDeleteComment(rep._id)}
                          className="text-[10px] text-muted hover:text-rose-500 inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" /> Delete
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}

          {user && (
            <form onSubmit={handleAddComment} className="space-y-1">
              {replyTo && (
                <div className="flex items-center justify-between text-[10px] text-dusty px-1">
                  <span>Replying to @{replyTo.author?.username}</span>
                  <button type="button" onClick={() => setReplyTo(null)} className="underline">
                    Cancel
                  </button>
                </div>
              )}
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newText}
                  onChange={(e) => setNewText(e.target.value)}
                  placeholder="Leave a kind note..."
                  className="dearly-input py-1.5 px-3 text-xs"
                />
                <button type="submit" disabled={busy} className="dearly-btn-primary py-1.5 px-3 text-xs shrink-0">
                  <Send className="w-3 h-3" />
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
