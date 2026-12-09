import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Plus, Save, Sparkles, Trash2 } from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingState, Modal } from '../components/UI';

const BACKGROUNDS = {
  'blush-linen': 'bg-gradient-to-br from-blush/55 via-cream to-roseSoft/30',
  'ivory-paper': 'bg-gradient-to-br from-ivory via-cream to-blush/20',
  'lavender-mist': 'bg-gradient-to-br from-lavender/65 via-cream to-blush/25',
  'sage-canvas': 'bg-gradient-to-br from-sage/60 via-cream to-ivory',
};

const STICKERS = ['✨', '🌸', '🎀', '🤍', '🦋', '🌙', '☕', '📖', '🌷', '🎞️'];

export default function VisionBoardPage() {
  const { showToast } = useToast();
  const canvasRef = useRef(null);

  const [boards, setBoards] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [itemOpen, setItemOpen] = useState(false);
  const [boardForm, setBoardForm] = useState({
    title: `${new Date().getFullYear()} Dream & Vision Board`,
    year: new Date().getFullYear(),
    background: 'blush-linen',
  });
  const [itemForm, setItemForm] = useState({
    itemType: 'affirmation',
    text: '',
    imageUrl: '',
    stickerIcon: '✨',
    color: 'blush',
  });
  const [itemFile, setItemFile] = useState(null);
  const [draggingId, setDraggingId] = useState(null);

  const loadBoards = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/vision-boards');
      const list = data.boards || [];
      setBoards(list);
      if (list.length > 0 && (!selected || !list.some((b) => b._id === selected._id))) {
        setSelected(list[0]);
      } else if (list.length === 0) {
        setSelected(null);
      }
    } catch {
      showToast('Failed to load vision boards.', 'error');
    } finally {
      setLoading(false);
    }
  }, [selected, showToast]);

  useEffect(() => {
    loadBoards();
  }, [loadBoards]);

  const handleCreateBoard = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.post('/vision-boards', boardForm);
      setSelected(data.board);
      setCreateOpen(false);
      showToast('Vision board created ♡');
      loadBoards();
    } catch {
      showToast('Could not create vision board.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddItem = async (e) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('itemType', itemForm.itemType);
      fd.append('text', itemForm.text);
      fd.append('stickerIcon', itemForm.stickerIcon);
      fd.append('color', itemForm.color);
      fd.append('x', String(20 + ((selected.items?.length || 0) % 4) * 180));
      fd.append('y', String(20 + Math.floor((selected.items?.length || 0) / 4) * 150));
      if (itemForm.imageUrl) fd.append('imageUrl', itemForm.imageUrl);
      if (itemFile) fd.append('image', itemFile);

      const { data } = await api.post(`/vision-boards/${selected._id}/items`, fd);
      setSelected(data.board);
      setItemOpen(false);
      setItemForm({ itemType: 'affirmation', text: '', imageUrl: '', stickerIcon: '✨', color: 'blush' });
      setItemFile(null);
      showToast('Added to your vision board ♡');
    } catch {
      showToast('Could not add item.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDropOnCanvas = (e) => {
    if (!draggingId || !selected || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.max(8, Math.min(rect.width - 180, e.clientX - rect.left - 80));
    const y = Math.max(8, Math.min(rect.height - 90, e.clientY - rect.top - 40));

    const updatedItems = selected.items.map((it) => (it.id === draggingId ? { ...it, x, y } : it));
    setSelected({ ...selected, items: updatedItems });
    setDraggingId(null);
  };

  const removeItem = (id) => {
    if (!selected) return;
    setSelected({ ...selected, items: selected.items.filter((i) => i.id !== id) });
  };

  const handleSaveBoard = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const { data } = await api.put(`/vision-boards/${selected._id}`, {
        title: selected.title,
        background: selected.background,
        items: selected.items,
      });
      setSelected(data.board);
      showToast('Vision board saved ♡');
      loadBoards();
    } catch {
      showToast('Failed to save board.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBoard = async (id) => {
    await api.delete(`/vision-boards/${id}`);
    showToast('Board moved to Recycle Bin.');
    setSelected(null);
    loadBoards();
  };

  if (loading && boards.length === 0) return <LoadingState label="Preparing your vision boards..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa">Vision Board</h1>
          <p className="text-sm text-muted">
            Pin affirmations, aesthetic photos, goals, and stickers—drag anywhere on your mood board.
          </p>
        </div>
        <button type="button" onClick={() => setCreateOpen(true)} className="dearly-btn-primary">
          <Plus className="w-4 h-4" /> New Vision Board
        </button>
      </div>

      {boards.length === 0 ? (
        <EmptyState
          title="Create your dream mood board"
          description="Collect affirmations, goals, images, and gentle reminders for the year ahead."
          actionLabel="Create Vision Board"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <div className="space-y-5">
          {/* Board Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {boards.map((b) => (
                <button
                  key={b._id}
                  type="button"
                  onClick={() => setSelected(b)}
                  className={`px-4 py-2 rounded-full text-xs border transition ${
                    selected?._id === b._id ? 'bg-dusty text-cream border-dusty' : 'bg-white border-roseSoft/50 text-cocoa'
                  }`}
                >
                  {b.title} ({b.year})
                </button>
              ))}
            </div>

            {selected && (
              <div className="flex flex-wrap gap-2">
                <select
                  value={selected.background}
                  onChange={(e) => setSelected({ ...selected, background: e.target.value })}
                  className="dearly-input w-auto text-xs py-1.5"
                >
                  <option value="blush-linen">Blush Linen</option>
                  <option value="ivory-paper">Ivory Paper</option>
                  <option value="lavender-mist">Lavender Mist</option>
                  <option value="sage-canvas">Sage Canvas</option>
                </select>
                <button type="button" onClick={() => setItemOpen(true)} className="dearly-btn-soft text-xs">
                  <Plus className="w-3.5 h-3.5 text-dusty" /> Pin Item
                </button>
                <button type="button" onClick={handleSaveBoard} disabled={saving} className="dearly-btn-primary text-xs">
                  <Save className="w-3.5 h-3.5" /> Save Board
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteBoard(selected._id)}
                  className="dearly-btn-soft text-xs text-rose-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Interactive Board Canvas */}
          {selected && (
            <div
              ref={canvasRef}
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDropOnCanvas}
              className={`dearly-card relative min-h-[540px] p-6 overflow-auto ${
                BACKGROUNDS[selected.background] || BACKGROUNDS['blush-linen']
              }`}
            >
              {selected.items?.length === 0 && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-muted pointer-events-none">
                  <Sparkles className="w-8 h-8 text-dusty mb-2" />
                  <p className="text-sm">Click &ldquo;Pin Item&rdquo; to add quotes, photos, goals, or stickers.</p>
                </div>
              )}

              {(selected.items || []).map((item) => (
                <div
                  key={item.id}
                  draggable
                  onDragStart={() => setDraggingId(item.id)}
                  style={{ left: item.x, top: item.y }}
                  className="sm:absolute mb-4 sm:mb-0 max-w-[230px] cursor-grab active:cursor-grabbing group"
                >
                  <div className="relative rounded-2xl bg-white/95 border border-roseSoft/55 p-3 shadow-card">
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-cream border border-roseSoft text-rose-500 text-xs hidden group-hover:flex items-center justify-center shadow"
                    >
                      ×
                    </button>

                    {item.itemType === 'sticker' && (
                      <div className="text-center px-3 py-1">
                        <span className="text-4xl">{item.stickerIcon}</span>
                        {item.text && <p className="text-xs text-cocoa mt-1">{item.text}</p>}
                      </div>
                    )}

                    {item.itemType === 'image' && item.imageUrl && (
                      <div className="space-y-1.5">
                        <img
                          src={resolveMediaUrl(item.imageUrl)}
                          alt={item.text || 'Vision'}
                          className="rounded-xl w-48 h-36 object-cover"
                        />
                        {item.text && (
                          <p className="font-editorial italic text-sm text-cocoa text-center">{item.text}</p>
                        )}
                      </div>
                    )}

                    {(item.itemType === 'quote' ||
                      item.itemType === 'affirmation' ||
                      item.itemType === 'goal') && (
                      <div className="space-y-1">
                        <span className="text-[10px] uppercase tracking-wider text-dusty font-semibold">
                          {item.itemType}
                        </span>
                        <p
                          className={`${
                            item.itemType === 'quote' ? 'font-editorial italic text-base' : 'text-sm font-medium'
                          } text-cocoa`}
                        >
                          {item.text}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Create Board Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New Vision Board">
        <form onSubmit={handleCreateBoard} className="space-y-4">
          <input
            type="text"
            required
            value={boardForm.title}
            onChange={(e) => setBoardForm((b) => ({ ...b, title: e.target.value }))}
            placeholder="Board title"
            className="dearly-input"
          />
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="number"
              value={boardForm.year}
              onChange={(e) => setBoardForm((b) => ({ ...b, year: Number(e.target.value) }))}
              className="dearly-input"
            />
            <select
              value={boardForm.background}
              onChange={(e) => setBoardForm((b) => ({ ...b, background: e.target.value }))}
              className="dearly-input"
            >
              <option value="blush-linen">Blush Linen</option>
              <option value="ivory-paper">Ivory Paper</option>
              <option value="lavender-mist">Lavender Mist</option>
              <option value="sage-canvas">Sage Canvas</option>
            </select>
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setCreateOpen(false)} className="dearly-btn-soft">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="dearly-btn-primary">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Create Board'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Pin Item Modal */}
      <Modal open={itemOpen} onClose={() => setItemOpen(false)} title="Pin to Vision Board">
        <form onSubmit={handleAddItem} className="space-y-4">
          <select
            value={itemForm.itemType}
            onChange={(e) => setItemForm((f) => ({ ...f, itemType: e.target.value }))}
            className="dearly-input"
          >
            <option value="affirmation">Affirmation</option>
            <option value="quote">Quote</option>
            <option value="goal">Personal Goal</option>
            <option value="image">Image</option>
            <option value="sticker">Sticker</option>
          </select>

          {itemForm.itemType === 'sticker' && (
            <div className="flex flex-wrap gap-2">
              {STICKERS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setItemForm((f) => ({ ...f, stickerIcon: s }))}
                  className={`w-10 h-10 rounded-xl text-xl border ${
                    itemForm.stickerIcon === s ? 'bg-blush border-dusty' : 'bg-white border-roseSoft/40'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          {itemForm.itemType === 'image' && (
            <div className="space-y-3">
              <input
                type="text"
                value={itemForm.imageUrl}
                onChange={(e) => setItemForm((f) => ({ ...f, imageUrl: e.target.value }))}
                placeholder="Image URL (optional)"
                className="dearly-input"
              />
              <label className="dearly-input flex items-center cursor-pointer text-muted">
                <span className="truncate">{itemFile ? itemFile.name : 'Or upload an image'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setItemFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
            </div>
          )}

          <textarea
            rows={3}
            value={itemForm.text}
            onChange={(e) => setItemForm((f) => ({ ...f, text: e.target.value }))}
            placeholder="Text, affirmation, caption, or goal..."
            className="dearly-input"
          />

          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setItemOpen(false)} className="dearly-btn-soft">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="dearly-btn-primary">
              Pin Item
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
