import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Copy,
  Eye,
  GripVertical,
  Loader2,
  MapPin,
  Plus,
  Trash2,
} from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingState, Modal } from '../components/UI';

export default function TimelinesPage() {
  const { showToast } = useToast();
  const [timelines, setTimelines] = useState([]);
  const [selected, setSelected] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [timelineForm, setTimelineForm] = useState({
    title: '',
    description: '',
    visibility: 'private',
  });
  const [coverFile, setCoverFile] = useState(null);

  const [itemForm, setItemForm] = useState({
    title: '',
    caption: '',
    eventDate: format(new Date(), 'yyyy-MM-dd'),
    dateLabel: '',
    location: '',
  });
  const [itemMedia, setItemMedia] = useState(null);
  const [dragIdx, setDragIdx] = useState(null);

  const loadTimelines = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/timelines');
      const list = data.timelines || [];
      setTimelines(list);
      if (list.length > 0 && !selected) {
        const detail = await api.get(`/timelines/${list[0]._id}`);
        setSelected(detail.data.timeline);
        setItems(detail.data.items || []);
      }
    } catch {
      showToast('Failed to load timelines.', 'error');
    } finally {
      setLoading(false);
    }
  }, [selected, showToast]);

  useEffect(() => {
    loadTimelines();
  }, [loadTimelines]);

  const selectTimeline = async (id) => {
    try {
      const { data } = await api.get(`/timelines/${id}`);
      setSelected(data.timeline);
      setItems(data.items || []);
    } catch {
      showToast('Could not open timeline.', 'error');
    }
  };

  const handleCreateTimeline = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('title', timelineForm.title);
      fd.append('description', timelineForm.description);
      fd.append('visibility', timelineForm.visibility);
      if (coverFile) fd.append('cover', coverFile);

      const { data } = await api.post('/timelines', fd);
      showToast('Timeline created ♡');
      setCreateOpen(false);
      setTimelineForm({ title: '', description: '', visibility: 'private' });
      setCoverFile(null);
      setSelected(data.timeline);
      setItems([]);
      loadTimelines();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to create timeline.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateVisibility = async (visibility) => {
    if (!selected) return;
    try {
      const { data } = await api.put(`/timelines/${selected._id}`, { visibility });
      setSelected(data.timeline);
      setTimelines((prev) => prev.map((t) => (t._id === selected._id ? { ...t, visibility } : t)));
      showToast(`Timeline visibility set to ${visibility}.`);
    } catch {
      showToast('Could not update visibility.', 'error');
    }
  };

  const handleAddItem = async (e) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(itemForm).forEach(([k, v]) => fd.append(k, v));
      if (itemMedia) fd.append('media', itemMedia);

      await api.post(`/timelines/${selected._id}/items`, fd);
      showToast('Memory added to timeline ♡');
      setItemModalOpen(false);
      setItemForm({
        title: '',
        caption: '',
        eventDate: format(new Date(), 'yyyy-MM-dd'),
        dateLabel: '',
        location: '',
      });
      setItemMedia(null);
      selectTimeline(selected._id);
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not add memory.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const persistOrder = async (newItems) => {
    setItems(newItems);
    if (!selected) return;
    try {
      await api.put(`/timelines/${selected._id}/items/reorder`, {
        orderedIds: newItems.map((i) => i._id),
      });
    } catch {
      showToast('Could not save order.', 'error');
    }
  };

  const moveItem = (idx, dir) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    persistOrder(copy);
  };

  const handleDrop = (targetIdx) => {
    if (dragIdx === null || dragIdx === targetIdx) return;
    const copy = [...items];
    const [moved] = copy.splice(dragIdx, 1);
    copy.splice(targetIdx, 0, moved);
    setDragIdx(null);
    persistOrder(copy);
  };

  const handleDeleteItem = async (itemId) => {
    if (!selected) return;
    try {
      await api.delete(`/timelines/${selected._id}/items/${itemId}`);
      selectTimeline(selected._id);
      showToast('Timeline memory removed.');
    } catch {
      showToast('Failed to remove item.', 'error');
    }
  };

  const handleDeleteTimeline = async (id) => {
    try {
      await api.delete(`/timelines/${id}`);
      showToast('Timeline deleted.');
      setSelected(null);
      setItems([]);
      loadTimelines();
    } catch {
      showToast('Failed to delete timeline.', 'error');
    }
  };

  const copyShareUrl = () => {
    if (!selected) return;
    const url = `${window.location.origin}/timeline/${selected.shareSlug}`;
    navigator.clipboard.writeText(url);
    showToast('Shareable timeline link copied ♡');
  };

  if (loading && timelines.length === 0) return <LoadingState label="Unrolling your memory timelines..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa">Memory Timelines</h1>
          <p className="text-sm text-muted">Curate private chapters or shareable chronological journeys.</p>
        </div>
        <button type="button" onClick={() => setCreateOpen(true)} className="dearly-btn-primary">
          <Plus className="w-4 h-4" /> New Timeline
        </button>
      </div>

      {timelines.length === 0 ? (
        <EmptyState
          title="Create your first timeline"
          description="Build collections like 'My 2026', 'Travel Diaries', or 'Little Moments of Happiness' and order them your way."
          actionLabel="Create Timeline"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Timeline List */}
          <div className="lg:col-span-4 space-y-3">
            {timelines.map((t) => (
              <div
                key={t._id}
                onClick={() => selectTimeline(t._id)}
                className={`dearly-card p-4 cursor-pointer transition ${
                  selected?._id === t._id ? 'ring-2 ring-dusty bg-white' : 'hover:bg-white/90'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-serif text-lg text-cocoa">{t.title}</h3>
                    <p className="text-xs text-muted capitalize">
                      {t.visibility} · {t.itemCount ?? 0} moments
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteTimeline(t._id);
                    }}
                    className="p-1.5 text-muted hover:text-rose-600"
                    aria-label="Delete timeline"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Selected Timeline Canvas */}
          <div className="lg:col-span-8">
            {selected && (
              <div className="dearly-card p-6 sm:p-7 space-y-6">
                {selected.coverUrl && (
                  <img
                    src={resolveMediaUrl(selected.coverUrl)}
                    alt={selected.title}
                    className="h-44 w-full object-cover rounded-2xl border border-roseSoft/40"
                  />
                )}
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="font-serif text-2xl sm:text-3xl text-cocoa">{selected.title}</h2>
                    {selected.description && <p className="text-sm text-muted mt-1">{selected.description}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={selected.visibility}
                      onChange={(e) => handleUpdateVisibility(e.target.value)}
                      className="dearly-input w-auto text-xs py-1.5"
                    >
                      <option value="private">Private</option>
                      <option value="unlisted">Unlisted Link</option>
                      <option value="public">Public</option>
                    </select>
                    {selected.visibility !== 'private' && (
                      <button type="button" onClick={copyShareUrl} className="dearly-btn-soft text-xs py-1.5">
                        <Copy className="w-3.5 h-3.5" /> Copy Share URL
                      </button>
                    )}
                    <button type="button" onClick={() => setItemModalOpen(true)} className="dearly-btn-primary text-xs">
                      <Plus className="w-3.5 h-3.5" /> Add Moment
                    </button>
                  </div>
                </div>

                {items.length === 0 ? (
                  <p className="text-sm text-muted py-8 text-center">
                    No moments in this timeline yet. Add your first photograph or memory note!
                  </p>
                ) : (
                  <div className="space-y-4 border-l-2 border-roseSoft/60 pl-5 ml-2">
                    {items.map((item, idx) => (
                      <div
                        key={item._id}
                        draggable
                        onDragStart={() => setDragIdx(idx)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => handleDrop(idx)}
                        className="relative rounded-2xl bg-cream border border-roseSoft/40 p-4 flex flex-col sm:flex-row gap-4 group"
                      >
                        <span className="w-3 h-3 rounded-full bg-dusty absolute -left-[27px] top-6 ring-4 ring-white" />
                        {item.mediaUrl && (
                          <div className="w-full sm:w-36 h-28 rounded-xl overflow-hidden shrink-0 bg-blush/30">
                            {item.mediaType === 'video' ? (
                              <video src={resolveMediaUrl(item.mediaUrl)} controls className="w-full h-full object-cover" />
                            ) : (
                              <img
                                src={resolveMediaUrl(item.mediaUrl)}
                                alt={item.title}
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>
                        )}
                        <div className="flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs text-dusty font-medium flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {item.dateLabel || format(new Date(item.eventDate), 'MMM d, yyyy')}
                            </span>
                            <div className="flex items-center gap-1">
                              <GripVertical className="w-4 h-4 text-muted cursor-grab" title="Drag to reorder" />
                              <button
                                type="button"
                                onClick={() => moveItem(idx, -1)}
                                disabled={idx === 0}
                                className="p-1 text-muted hover:text-cocoa disabled:opacity-30"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveItem(idx, 1)}
                                disabled={idx === items.length - 1}
                                className="p-1 text-muted hover:text-cocoa disabled:opacity-30"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteItem(item._id)}
                                className="p-1 text-muted hover:text-rose-600"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <h4 className="font-serif text-lg text-cocoa">{item.title}</h4>
                          {item.caption && <p className="text-sm text-cocoa/80">{item.caption}</p>}
                          {item.location && (
                            <p className="text-xs text-muted flex items-center gap-1 pt-1">
                              <MapPin className="w-3 h-3 text-dusty" /> {item.location}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {selected.visibility !== 'private' && (
                  <p className="text-xs text-muted flex items-center gap-1.5 pt-2">
                    <Eye className="w-3.5 h-3.5 text-dusty" /> Public URL: /timeline/{selected.shareSlug}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create Timeline Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Memory Timeline">
        <form onSubmit={handleCreateTimeline} className="space-y-4">
          <input
            type="text"
            required
            value={timelineForm.title}
            onChange={(e) => setTimelineForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Timeline title (e.g. My Travel Diaries)"
            className="dearly-input"
          />
          <textarea
            rows={3}
            value={timelineForm.description}
            onChange={(e) => setTimelineForm((f) => ({ ...f, description: e.target.value }))}
            placeholder="What story does this timeline tell?"
            className="dearly-input"
          />
          <select
            value={timelineForm.visibility}
            onChange={(e) => setTimelineForm((f) => ({ ...f, visibility: e.target.value }))}
            className="dearly-input"
          >
            <option value="private">Private (Only me)</option>
            <option value="unlisted">Unlisted (Anyone with link)</option>
            <option value="public">Public (Shareable link)</option>
          </select>
          <label className="dearly-input flex items-center cursor-pointer text-muted">
            <span className="truncate">{coverFile ? coverFile.name : 'Cover photo (optional)'}</span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
              className="hidden"
            />
          </label>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setCreateOpen(false)} className="dearly-btn-soft">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="dearly-btn-primary">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Create Timeline'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Timeline Item Modal */}
      <Modal open={itemModalOpen} onClose={() => setItemModalOpen(false)} title="Add Moment to Timeline">
        <form onSubmit={handleAddItem} className="space-y-4">
          <input
            type="text"
            required
            value={itemForm.title}
            onChange={(e) => setItemForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Moment title"
            className="dearly-input"
          />
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="date"
              value={itemForm.eventDate}
              onChange={(e) => setItemForm((f) => ({ ...f, eventDate: e.target.value }))}
              className="dearly-input"
            />
            <input
              type="text"
              value={itemForm.dateLabel}
              onChange={(e) => setItemForm((f) => ({ ...f, dateLabel: e.target.value }))}
              placeholder="Custom date label (e.g. Summer '26)"
              className="dearly-input"
            />
          </div>
          <input
            type="text"
            value={itemForm.location}
            onChange={(e) => setItemForm((f) => ({ ...f, location: e.target.value }))}
            placeholder="Location (optional)"
            className="dearly-input"
          />
          <textarea
            rows={3}
            value={itemForm.caption}
            onChange={(e) => setItemForm((f) => ({ ...f, caption: e.target.value }))}
            placeholder="Caption or story..."
            className="dearly-input"
          />
          <label className="dearly-input flex items-center cursor-pointer text-muted">
            <span className="truncate">{itemMedia ? itemMedia.name : 'Attach photo or video (optional)'}</span>
            <input
              type="file"
              accept="image/*,video/*"
              onChange={(e) => setItemMedia(e.target.files?.[0] || null)}
              className="hidden"
            />
          </label>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setItemModalOpen(false)} className="dearly-btn-soft">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="dearly-btn-primary">
              Add Moment
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
