import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { EyeOff, RotateCcw, Search, Trash2 } from 'lucide-react';
import api from '../../services/api';
import { AdminBadge, useAdminSurface } from '../../components/AdminUI';

export default function AdminContentPage() {
  const s = useAdminSurface();
  const [searchParams, setSearchParams] = useSearchParams();
  const type = searchParams.get('type') || 'all';
  const [q, setQ] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');

  const loadContent = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/content', { params: { type, q } });
      setItems(data.items || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [type, q]);

  useEffect(() => {
    const timer = setTimeout(loadContent, 180);
    return () => clearTimeout(timer);
  }, [loadContent]);

  const moderate = async (item, action) => {
    const note = window.prompt(`Optional moderation note for "${action}":`) || '';
    try {
      const { data } = await api.patch(`/admin/content/${item._id}/moderate`, {
        contentType: item.contentType,
        action,
        note,
      });
      setNotice(data.message);
      loadContent();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Moderation failed.');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold">Public Content Moderation</h1>
        <p className={`text-xs mt-0.5 ${s.muted}`}>
          Moderators only see publicly shared posts, public memories, and public comments — never private diaries or personal capsules.
        </p>
      </div>

      {notice && (
        <div className={`${s.subCard} px-4 py-2.5 text-xs flex justify-between`}>
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="underline">
            Dismiss
          </button>
        </div>
      )}

      <div className={`${s.card} p-4 space-y-3`}>
        <div className="relative">
          <Search className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${s.muted}`} />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search public posts, public memories, or comments..."
            className={`${s.input} pl-10`}
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            ['all', 'All Public Content'],
            ['journal', 'Public Journals / Blogs'],
            ['memory', 'Public Memories'],
            ['comment', 'Comments'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSearchParams(id === 'all' ? {} : { type: id })}
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                type === id ? 'bg-[#C98FA5] text-white' : `${s.subCard}`
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {loading ? (
          <div className={`${s.card} p-8 text-center text-xs ${s.muted}`}>Loading public items...</div>
        ) : items.length === 0 ? (
          <div className={`${s.card} p-8 text-center text-xs ${s.muted}`}>No public content found.</div>
        ) : (
          items.map((item) => (
            <div key={`${item.contentType}-${item._id}`} className={`${s.card} p-4 flex flex-wrap items-start justify-between gap-4 text-xs`}>
              <div className="space-y-1 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <AdminBadge tone="rose">{item.contentType}</AdminBadge>
                  <span className="font-semibold text-sm">{item.title}</span>
                  <span className={s.muted}>by @{item.owner?.username || 'member'}</span>
                  {item.isHiddenByModeration && <AdminBadge tone="amber">Hidden</AdminBadge>}
                  {item.deletedAt && <AdminBadge tone="red">Removed</AdminBadge>}
                </div>
                {item.preview && <p className={s.muted}>{item.preview}</p>}
                {item.moderationNote && (
                  <p className="text-[11px] text-[#B06984]">Moderation note: {item.moderationNote}</p>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {!item.isHiddenByModeration && !item.deletedAt && (
                  <button
                    type="button"
                    onClick={() => moderate(item, 'hide')}
                    className="inline-flex items-center gap-1 rounded-full border border-inherit px-3 py-1 hover:bg-amber-50 text-amber-700"
                  >
                    <EyeOff className="w-3.5 h-3.5" /> Hide
                  </button>
                )}
                {!item.deletedAt && (
                  <button
                    type="button"
                    onClick={() => moderate(item, 'remove')}
                    className="inline-flex items-center gap-1 rounded-full border border-inherit px-3 py-1 hover:bg-rose-50 text-rose-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                )}
                {(item.isHiddenByModeration || item.deletedAt) && (
                  <button
                    type="button"
                    onClick={() => moderate(item, 'restore')}
                    className="inline-flex items-center gap-1 rounded-full border border-emerald-200 px-3 py-1 text-emerald-700 hover:bg-emerald-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Restore
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
