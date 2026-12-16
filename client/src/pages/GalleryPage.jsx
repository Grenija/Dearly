import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import {
  Calendar,
  Camera,
  FolderPlus,
  Grid,
  Heart,
  Image as ImageIcon,
  LayoutGrid,
  ListOrdered,
  Loader2,
  MapPin,
  PenLine,
  Play,
  Plus,
  Printer,
  Search,
  Sparkles,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingState, Modal } from '../components/UI';
import CameraCaptureModal from '../components/CameraCaptureModal';
import VisibilitySelector, { VisibilityBadge } from '../components/VisibilitySelector';

export default function GalleryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [memories, setMemories] = useState([]);
  const [albums, setAlbums] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [layout, setLayout] = useState('polaroid'); // polaroid | masonry | timeline
  const [filters, setFilters] = useState({
    q: '',
    mediaType: '',
    album: '',
    isFavorite: '',
    date: '',
  });

  const [uploadOpen, setUploadOpen] = useState(searchParams.get('upload') === '1');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [albumModalOpen, setAlbumModalOpen] = useState(false);
  const [viewerItem, setViewerItem] = useState(null);
  const [editingMemory, setEditingMemory] = useState(null);
  const [slideshowOpen, setSlideshowOpen] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);
  const [saving, setSaving] = useState(false);

  const defaultMemoryVisibility = user?.preferences?.defaultVisibility === 'public' ? 'public' : 'only_me';

  const [uploadForm, setUploadForm] = useState({
    title: '',
    description: '',
    album: '',
    memoryDate: format(new Date(), 'yyyy-MM-dd'),
    location: '',
    locationLat: '',
    locationLng: '',
    comparisonMediaUrl: '',
    comparisonLabel: '',
    tags: '',
    isFavorite: false,
    visibility: defaultMemoryVisibility,
    allowedUsernames: '',
  });
  const [uploadFiles, setUploadFiles] = useState([]);
  const [uploadPreviews, setUploadPreviews] = useState([]);
  const [albumForm, setAlbumForm] = useState({ title: '', description: '' });

  useEffect(() => {
    if (!uploadOpen) {
      setUploadForm((f) => ({ ...f, visibility: defaultMemoryVisibility }));
    }
  }, [defaultMemoryVisibility, uploadOpen]);

  useEffect(() => {
    const next = uploadFiles.map((file) => ({
      name: file.name || 'capture.jpg',
      type: file.type || 'image/jpeg',
      url: URL.createObjectURL(file),
    }));
    setUploadPreviews(next);
    return () => {
      next.forEach((p) => URL.revokeObjectURL(p.url));
    };
  }, [uploadFiles]);

  const loadData = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const params = {
          page,
          limit: 18,
          q: filters.q || undefined,
          mediaType: filters.mediaType || undefined,
          album: filters.album || undefined,
          isFavorite: filters.isFavorite || undefined,
        };
        if (filters.date) {
          params.startDate = `${filters.date}T00:00:00`;
          params.endDate = `${filters.date}T23:59:59`;
        }
        const [memRes, albRes] = await Promise.all([
          api.get('/memories', { params }),
          api.get('/memories/albums'),
        ]);
        setMemories(memRes.data.memories || []);
        setPagination(memRes.data.pagination || { page: 1, totalPages: 1 });
        setAlbums(albRes.data.albums || []);
      } catch {
        showToast('Unable to load memory gallery.', 'error');
      } finally {
        setLoading(false);
      }
    },
    [filters, showToast]
  );

  useEffect(() => {
    loadData(1);
  }, [loadData]);

  // Auto-advance slideshow
  useEffect(() => {
    if (!slideshowOpen || memories.length === 0) return undefined;
    const timer = setInterval(() => {
      setSlideIndex((i) => (i + 1) % memories.length);
    }, 3500);
    return () => clearInterval(timer);
  }, [slideshowOpen, memories.length]);

  const handleRandomMemory = async () => {
    try {
      const { data } = await api.get('/memories/random');
      if (!data.memory) {
        showToast('Upload a memory first ♡', 'info');
      } else {
        setViewerItem(data.memory);
      }
    } catch {
      showToast('Could not pick a random memory.', 'error');
    }
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (uploadFiles.length === 0) {
      showToast('Please select one or more photos or videos.', 'error');
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      uploadFiles.forEach((f) => fd.append('files', f));
      fd.append('title', uploadForm.title);
      fd.append('description', uploadForm.description);
      if (uploadForm.album) fd.append('album', uploadForm.album);
      fd.append('memoryDate', uploadForm.memoryDate);
      fd.append('location', uploadForm.location);
      if (uploadForm.locationLat) fd.append('locationLat', uploadForm.locationLat);
      if (uploadForm.locationLng) fd.append('locationLng', uploadForm.locationLng);
      if (uploadForm.comparisonMediaUrl) fd.append('comparisonMediaUrl', uploadForm.comparisonMediaUrl);
      if (uploadForm.comparisonLabel) fd.append('comparisonLabel', uploadForm.comparisonLabel);
      fd.append('tags', uploadForm.tags);
      fd.append('isFavorite', String(uploadForm.isFavorite));
      fd.append('visibility', uploadForm.visibility);
      if (uploadForm.allowedUsernames) fd.append('allowedUsernames', uploadForm.allowedUsernames);

      await api.post('/memories', fd);
      showToast('Memories added to your scrapbook ♡');
      setUploadOpen(false);
      setSearchParams({});
      setUploadFiles([]);
      setUploadForm({
        title: '',
        description: '',
        album: '',
        memoryDate: format(new Date(), 'yyyy-MM-dd'),
        location: '',
        locationLat: '',
        locationLng: '',
        comparisonMediaUrl: '',
        comparisonLabel: '',
        tags: '',
        isFavorite: false,
        visibility: defaultMemoryVisibility,
        allowedUsernames: '',
      });
      loadData(1);
    } catch (err) {
      showToast(err.response?.data?.message || 'Upload failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateAlbum = async (e) => {
    e.preventDefault();
    if (!albumForm.title.trim()) return;
    setSaving(true);
    try {
      await api.post('/memories/albums', albumForm);
      showToast('Album created ♡');
      setAlbumModalOpen(false);
      setAlbumForm({ title: '', description: '' });
      loadData(1);
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not create album.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleFavorite = async (mem, e) => {
    e?.stopPropagation();
    try {
      await api.put(`/memories/${mem._id}`, { isFavorite: !mem.isFavorite });
      loadData(pagination.page);
    } catch {
      showToast('Could not update favorite.', 'error');
    }
  };

  const handleUpdateMemory = async (e) => {
    e.preventDefault();
    if (!editingMemory) return;
    setSaving(true);
    try {
      await api.put(`/memories/${editingMemory._id}`, {
        title: editingMemory.title,
        description: editingMemory.description,
        location: editingMemory.location,
        locationLat: editingMemory.locationLat || null,
        locationLng: editingMemory.locationLng || null,
        comparisonMediaUrl: editingMemory.comparisonMediaUrl || '',
        comparisonLabel: editingMemory.comparisonLabel || '',
        album: editingMemory.album?._id || editingMemory.album || '',
        tags: Array.isArray(editingMemory.tags) ? editingMemory.tags.join(', ') : editingMemory.tags,
        memoryDate: editingMemory.memoryDate?.slice(0, 10),
        visibility: editingMemory.visibility || 'only_me',
        allowedUsernames: editingMemory.allowedUsernames || '',
      });
      showToast('Memory updated ♡');
      setEditingMemory(null);
      loadData(pagination.page);
    } catch {
      showToast('Failed to update memory.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMemory = async (id) => {
    try {
      await api.delete(`/memories/${id}`);
      showToast('Moved to Recycle Bin.');
      setViewerItem(null);
      loadData(pagination.page);
    } catch {
      showToast('Failed to delete memory.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="font-serif text-3xl text-cocoa">Memory Gallery</h1>
          <p className="text-sm text-muted">Polaroid snapshots, home videos, slideshows, and printable keepsakes.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handleRandomMemory} className="dearly-btn-soft text-xs">
            <Sparkles className="w-3.5 h-3.5 text-dusty" /> Random Memory
          </button>
          <button
            type="button"
            onClick={() => {
              if (memories.length === 0) return;
              setSlideIndex(0);
              setSlideshowOpen(true);
            }}
            className="dearly-btn-soft text-xs"
          >
            <Play className="w-3.5 h-3.5 text-dusty" /> Slideshow
          </button>
          <button type="button" onClick={() => window.print()} className="dearly-btn-soft text-xs">
            <Printer className="w-3.5 h-3.5 text-dusty" /> Print Layout
          </button>
          <button type="button" onClick={() => setAlbumModalOpen(true)} className="dearly-btn-soft text-xs">
            <FolderPlus className="w-3.5 h-3.5 text-dusty" /> New Album
          </button>
          <button
            type="button"
            onClick={() => {
              setUploadOpen(true);
              setCameraOpen(true);
            }}
            className="dearly-btn-soft text-xs"
          >
            <Camera className="w-3.5 h-3.5 text-dusty" /> Take Photo
          </button>
          <button type="button" onClick={() => setUploadOpen(true)} className="dearly-btn-primary text-xs">
            <Plus className="w-4 h-4" /> Upload
          </button>
        </div>
      </div>

      {/* Album Pills */}
      {albums.length > 0 && (
        <div className="flex items-center gap-2.5 overflow-x-auto pb-1 print:hidden">
          <button
            type="button"
            onClick={() => setFilters((f) => ({ ...f, album: '' }))}
            className={`px-4 py-1.5 rounded-full text-xs border whitespace-nowrap transition ${
              !filters.album ? 'bg-dusty text-cream border-dusty' : 'bg-white border-roseSoft/50 text-cocoa'
            }`}
          >
            All Memories
          </button>
          {albums.map((alb) => (
            <button
              key={alb._id}
              type="button"
              onClick={() => setFilters((f) => ({ ...f, album: alb._id }))}
              className={`px-4 py-1.5 rounded-full text-xs border whitespace-nowrap transition ${
                filters.album === alb._id
                  ? 'bg-dusty text-cream border-dusty'
                  : 'bg-white border-roseSoft/50 text-cocoa hover:bg-blush/35'
              }`}
            >
              {alb.title} ({alb.memoryCount})
            </button>
          ))}
        </div>
      )}

      {/* Filter & Layout Bar */}
      <div className="dearly-card p-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={filters.q}
              onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
              placeholder="Search memories, places, tags..."
              className="dearly-input pl-10"
            />
          </div>
          <select
            value={filters.mediaType}
            onChange={(e) => setFilters((f) => ({ ...f, mediaType: e.target.value }))}
            className="dearly-input w-auto"
          >
            <option value="">Photos & Videos</option>
            <option value="photo">Photos Only</option>
            <option value="video">Videos Only</option>
          </select>
          <input
            type="date"
            value={filters.date}
            onChange={(e) => setFilters((f) => ({ ...f, date: e.target.value }))}
            className="dearly-input w-auto"
          />
          <button
            type="button"
            onClick={() =>
              setFilters((f) => ({ ...f, isFavorite: f.isFavorite === 'true' ? '' : 'true' }))
            }
            className={`px-3.5 py-2 rounded-full text-xs border transition flex items-center gap-1.5 ${
              filters.isFavorite === 'true'
                ? 'bg-blush border-dusty text-cocoa'
                : 'bg-white border-roseSoft/45 text-muted'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${filters.isFavorite === 'true' ? 'fill-dusty text-dusty' : ''}`} />
            Favorites
          </button>
        </div>

        <div className="inline-flex rounded-full border border-roseSoft/50 bg-white p-1">
          {[
            { id: 'polaroid', icon: Grid, label: 'Polaroid Grid' },
            { id: 'masonry', icon: LayoutGrid, label: 'Masonry' },
            { id: 'timeline', icon: ListOrdered, label: 'Timeline' },
          ].map((mode) => {
            const Icon = mode.icon;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setLayout(mode.id)}
                title={mode.label}
                className={`p-2 rounded-full transition ${
                  layout === mode.id ? 'bg-blush text-cocoa' : 'text-muted hover:text-cocoa'
                }`}
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Gallery View */}
      {loading ? (
        <LoadingState label="Developing your Polaroids..." />
      ) : memories.length === 0 ? (
        <EmptyState
          title="Your scrapbook is waiting"
          description="Upload favorite photographs and short videos to build your private Polaroid archive."
          actionLabel="Upload First Memory"
          onAction={() => setUploadOpen(true)}
        />
      ) : layout === 'timeline' ? (
        <div className="space-y-5 border-l-2 border-roseSoft/60 pl-6 ml-3">
          {memories.map((mem) => (
            <div
              key={mem._id}
              onClick={() => setViewerItem(mem)}
              className="dearly-card p-4 sm:p-5 flex flex-col sm:flex-row gap-5 cursor-pointer hover:bg-white transition relative"
            >
              <span className="w-3 h-3 rounded-full bg-dusty absolute -left-[31px] top-6 ring-4 ring-cream" />
              <div className="w-full sm:w-44 h-36 rounded-2xl overflow-hidden bg-blush/30 shrink-0">
                {mem.mediaType === 'video' ? (
                  <video src={resolveMediaUrl(mem.mediaUrl)} className="w-full h-full object-cover" />
                ) : (
                  <img
                    src={resolveMediaUrl(mem.mediaUrl)}
                    alt={mem.title}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                )}
              </div>
              <div className="flex-1 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-dusty font-medium">
                    {format(new Date(mem.memoryDate), 'MMMM d, yyyy')}
                  </span>
                  <button type="button" onClick={(e) => toggleFavorite(mem, e)}>
                    <Heart className={`w-4 h-4 ${mem.isFavorite ? 'fill-dusty text-dusty' : 'text-muted'}`} />
                  </button>
                </div>
                <h3 className="font-serif text-xl text-cocoa">{mem.title}</h3>
                {mem.description && <p className="text-sm text-cocoa/80">{mem.description}</p>}
                {mem.location && (
                  <p className="text-xs text-muted flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> {mem.location}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div
          className={
            layout === 'masonry'
              ? 'columns-1 sm:columns-2 lg:columns-3 gap-5 space-y-5'
              : 'grid sm:grid-cols-2 lg:grid-cols-3 gap-6'
          }
        >
          {memories.map((mem) => (
            <div
              key={mem._id}
              onClick={() => setViewerItem(mem)}
              className={`polaroid-frame cursor-pointer hover:-translate-y-1 transition break-inside-avoid ${
                layout === 'masonry' ? 'mb-5' : ''
              }`}
            >
              <div className="relative overflow-hidden rounded-sm bg-blush/30">
                {mem.mediaType === 'video' ? (
                  <div className="relative">
                    <video src={resolveMediaUrl(mem.mediaUrl)} className="w-full max-h-80 object-cover" />
                    <span className="absolute top-2 left-2 px-2.5 py-1 rounded-full bg-cocoa/70 text-cream text-[11px] flex items-center gap-1">
                      <Video className="w-3 h-3" /> Video
                    </span>
                  </div>
                ) : (
                  <img
                    src={resolveMediaUrl(mem.mediaUrl)}
                    alt={mem.title}
                    loading="lazy"
                    className={`w-full object-cover ${layout === 'polaroid' ? 'h-64' : 'h-auto'}`}
                  />
                )}
                {mem.comparisonMediaUrl && (
                  <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-white/85 text-[10px] text-cocoa">
                    Before & After
                  </span>
                )}
                <button
                  type="button"
                  onClick={(e) => toggleFavorite(mem, e)}
                  className="absolute top-2.5 right-2.5 p-2 rounded-full bg-white/85 shadow-sm hover:scale-110 transition print:hidden"
                  aria-label="Favorite memory"
                >
                  <Heart className={`w-4 h-4 ${mem.isFavorite ? 'fill-dusty text-dusty' : 'text-cocoa/70'}`} />
                </button>
              </div>
              <div className="pt-3 px-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-editorial italic text-lg text-cocoa leading-snug">{mem.title}</p>
                  <VisibilityBadge visibility={mem.visibility} />
                </div>
                <div className="flex items-center justify-between text-xs text-muted mt-1">
                  <span>{format(new Date(mem.memoryDate), 'MMM d, yyyy')}</span>
                  {mem.location && <span className="truncate max-w-[140px]">{mem.location}</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="flex justify-center gap-2 pt-2 print:hidden">
          {Array.from({ length: pagination.totalPages }).map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => loadData(idx + 1)}
              className={`w-9 h-9 rounded-full text-sm transition ${
                pagination.page === idx + 1
                  ? 'bg-dusty text-cream'
                  : 'bg-white border border-roseSoft/50 text-cocoa'
              }`}
            >
              {idx + 1}
            </button>
          ))}
        </div>
      )}

      {/* Slideshow Modal */}
      {slideshowOpen && memories[slideIndex] && (
        <div className="fixed inset-0 z-50 bg-cocoa/95 flex flex-col items-center justify-center p-6 text-cream">
          <button
            type="button"
            onClick={() => setSlideshowOpen(false)}
            className="absolute top-5 right-5 p-2.5 rounded-full bg-cream/20 text-cream"
          >
            <X className="w-6 h-6" />
          </button>
          <div className="max-w-3xl w-full text-center space-y-4">
            {memories[slideIndex].mediaType === 'video' ? (
              <video
                src={resolveMediaUrl(memories[slideIndex].mediaUrl)}
                controls
                autoPlay
                className="max-h-[70vh] mx-auto rounded-2xl"
              />
            ) : (
              <img
                src={resolveMediaUrl(memories[slideIndex].mediaUrl)}
                alt={memories[slideIndex].title}
                className="max-h-[70vh] mx-auto rounded-2xl object-contain shadow-2xl"
              />
            )}
            <h2 className="font-serif text-2xl">{memories[slideIndex].title}</h2>
            <p className="text-xs text-blush">
              {format(new Date(memories[slideIndex].memoryDate), 'MMMM d, yyyy')} · {slideIndex + 1} / {memories.length}
            </p>
          </div>
        </div>
      )}

      {/* Fullscreen Lightbox Viewer (including Before & After comparison!) */}
      {viewerItem && (
        <div className="fixed inset-0 z-50 bg-cocoa/90 backdrop-blur-md flex items-center justify-center p-4">
          <button
            type="button"
            onClick={() => setViewerItem(null)}
            className="absolute top-5 right-5 p-2.5 rounded-full bg-cream/20 text-cream hover:bg-cream/30"
          >
            <X className="w-6 h-6" />
          </button>
          <div className="max-w-4xl w-full grid md:grid-cols-12 gap-6 items-center bg-cream rounded-3xl p-5 sm:p-7 shadow-soft">
            <div className="md:col-span-7 space-y-3">
              <div className="bg-black/5 rounded-2xl overflow-hidden flex items-center justify-center max-h-[65vh]">
                {viewerItem.mediaType === 'video' ? (
                  <video src={resolveMediaUrl(viewerItem.mediaUrl)} controls autoPlay className="max-h-[64vh] w-full" />
                ) : (
                  <img
                    src={resolveMediaUrl(viewerItem.mediaUrl)}
                    alt={viewerItem.title}
                    className="max-h-[64vh] w-auto object-contain rounded-xl"
                  />
                )}
              </div>
              {viewerItem.comparisonMediaUrl && (
                <div className="rounded-2xl bg-white p-3 border border-roseSoft/40">
                  <p className="text-xs text-dusty mb-2">{viewerItem.comparisonLabel || 'Comparison Photo'}</p>
                  <img
                    src={resolveMediaUrl(viewerItem.comparisonMediaUrl)}
                    alt="Before/After comparison"
                    className="max-h-40 rounded-xl object-cover"
                  />
                </div>
              )}
            </div>
            <div className="md:col-span-5 space-y-4">
              <p className="text-xs text-dusty uppercase tracking-widest font-semibold flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" /> {format(new Date(viewerItem.memoryDate), 'MMMM d, yyyy')}
              </p>
              <h2 className="font-serif text-2xl text-cocoa">{viewerItem.title}</h2>
              {viewerItem.description && <p className="text-sm text-cocoa/85 leading-relaxed">{viewerItem.description}</p>}
              {viewerItem.location && (
                <p className="text-xs text-muted flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-dusty" /> {viewerItem.location}
                </p>
              )}
              {viewerItem.tags?.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {viewerItem.tags.map((t) => (
                    <span key={t} className="px-2.5 py-0.5 rounded-full bg-blush/60 text-xs text-cocoa">
                      #{t}
                    </span>
                  ))}
                </div>
              )}
              <div className="flex gap-2.5 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setEditingMemory({
                      ...viewerItem,
                      allowedUsernames: Array.isArray(viewerItem.allowedUsers)
                        ? viewerItem.allowedUsers
                            .map((u) => (typeof u === 'object' ? u.username : ''))
                            .filter(Boolean)
                            .join(', ')
                        : viewerItem.allowedUsernames || '',
                    });
                    setViewerItem(null);
                  }}
                  className="dearly-btn-soft flex-1"
                >
                  <PenLine className="w-4 h-4" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteMemory(viewerItem._id)}
                  className="dearly-btn-soft text-rose-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Upload Modal */}
      <Modal
        open={uploadOpen}
        onClose={() => {
          setUploadOpen(false);
          setSearchParams({});
        }}
        title="Add to Memory Gallery"
        subtitle="Upload photos or videos, take a photo with your camera, or tag locations and albums."
      >
        <form onSubmit={handleUploadSubmit} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block rounded-2xl border-2 border-dashed border-roseSoft p-5 text-center cursor-pointer bg-cream/60 hover:bg-blush/20 transition">
              <ImageIcon className="w-7 h-7 text-dusty mx-auto mb-1.5" />
              <p className="text-sm font-medium text-cocoa">Choose Photos or Videos</p>
              <p className="text-[11px] text-muted mt-1">Select from gallery or device</p>
              <input
                type="file"
                multiple
                accept="image/*,video/*"
                onChange={(e) => {
                  const chosen = Array.from(e.target.files || []);
                  if (chosen.length > 0) {
                    setUploadFiles((prev) => [...prev, ...chosen]);
                  }
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={() => setCameraOpen(true)}
              className="rounded-2xl border-2 border-dashed border-roseSoft p-5 text-center bg-cream/60 hover:bg-blush/20 transition flex flex-col items-center justify-center"
            >
              <Camera className="w-7 h-7 text-dusty mx-auto mb-1.5" />
              <p className="text-sm font-medium text-cocoa">Take Photo with Camera</p>
              <p className="text-[11px] text-muted mt-1">Live camera preview & instant snap</p>
            </button>
          </div>
          {uploadPreviews.length > 0 && (
            <div className="rounded-2xl bg-cream/70 border border-roseSoft/50 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs text-cocoa">
                <span className="font-medium">{uploadPreviews.length} item(s) ready to save</span>
                <button
                  type="button"
                  onClick={() => setUploadFiles([])}
                  className="text-muted hover:text-dusty underline"
                >
                  Clear all
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {uploadPreviews.map((p, idx) => (
                  <div key={`${p.name}-${idx}`} className="relative w-16 h-16 rounded-xl overflow-hidden border border-roseSoft/60 bg-ivory">
                    {p.type.startsWith('video/') ? (
                      <div className="w-full h-full flex items-center justify-center text-muted text-[10px]">Video</div>
                    ) : (
                      <img src={p.url} alt={p.name} className="w-full h-full object-cover" />
                    )}
                    <button
                      type="button"
                      onClick={() => setUploadFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-cocoa/80 text-cream flex items-center justify-center text-[10px]"
                      aria-label={`Remove ${p.name}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
          <input
            type="text"
            value={uploadForm.title}
            onChange={(e) => setUploadForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Title (optional — defaults to file name)"
            className="dearly-input"
          />
          <textarea
            rows={2}
            value={uploadForm.description}
            onChange={(e) => setUploadForm((f) => ({ ...f, description: e.target.value }))}
            placeholder="Story behind this moment..."
            className="dearly-input"
          />
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="date"
              value={uploadForm.memoryDate}
              onChange={(e) => setUploadForm((f) => ({ ...f, memoryDate: e.target.value }))}
              className="dearly-input"
            />
            <select
              value={uploadForm.album}
              onChange={(e) => setUploadForm((f) => ({ ...f, album: e.target.value }))}
              className="dearly-input"
            >
              <option value="">No Album</option>
              {albums.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.title}
                </option>
              ))}
            </select>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={uploadForm.location}
              onChange={(e) => setUploadForm((f) => ({ ...f, location: e.target.value }))}
              placeholder="Location name"
              className="dearly-input"
            />
            <input
              type="number"
              step="any"
              value={uploadForm.locationLat}
              onChange={(e) => setUploadForm((f) => ({ ...f, locationLat: e.target.value }))}
              placeholder="Latitude (optional)"
              className="dearly-input"
            />
            <input
              type="number"
              step="any"
              value={uploadForm.locationLng}
              onChange={(e) => setUploadForm((f) => ({ ...f, locationLng: e.target.value }))}
              placeholder="Longitude (optional)"
              className="dearly-input"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={uploadForm.tags}
              onChange={(e) => setUploadForm((f) => ({ ...f, tags: e.target.value }))}
              placeholder="Tags (spring, film, friends)"
              className="dearly-input"
            />
            <input
              type="text"
              value={uploadForm.comparisonMediaUrl}
              onChange={(e) => setUploadForm((f) => ({ ...f, comparisonMediaUrl: e.target.value }))}
              placeholder="Before/After comparison image URL (optional)"
              className="dearly-input"
            />
          </div>
          <VisibilitySelector
            visibility={uploadForm.visibility}
            onChange={(v) => setUploadForm((f) => ({ ...f, visibility: v }))}
            allowedUsernames={uploadForm.allowedUsernames}
            onAllowedChange={(a) => setUploadForm((f) => ({ ...f, allowedUsernames: a }))}
          />
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setUploadOpen(false)} className="dearly-btn-soft">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="dearly-btn-primary">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Memories'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Memory Modal */}
      <Modal
        open={Boolean(editingMemory)}
        onClose={() => setEditingMemory(null)}
        title="Edit Memory Details"
      >
        {editingMemory && (
          <form onSubmit={handleUpdateMemory} className="space-y-4">
            <input
              type="text"
              required
              value={editingMemory.title}
              onChange={(e) => setEditingMemory((m) => ({ ...m, title: e.target.value }))}
              className="dearly-input"
            />
            <textarea
              rows={3}
              value={editingMemory.description || ''}
              onChange={(e) => setEditingMemory((m) => ({ ...m, description: e.target.value }))}
              className="dearly-input"
            />
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                type="date"
                value={editingMemory.memoryDate ? editingMemory.memoryDate.slice(0, 10) : ''}
                onChange={(e) => setEditingMemory((m) => ({ ...m, memoryDate: e.target.value }))}
                className="dearly-input"
              />
              <input
                type="text"
                value={editingMemory.location || ''}
                onChange={(e) => setEditingMemory((m) => ({ ...m, location: e.target.value }))}
                placeholder="Location"
                className="dearly-input"
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                type="number"
                step="any"
                value={editingMemory.locationLat || ''}
                onChange={(e) => setEditingMemory((m) => ({ ...m, locationLat: e.target.value }))}
                placeholder="Latitude"
                className="dearly-input"
              />
              <input
                type="number"
                step="any"
                value={editingMemory.locationLng || ''}
                onChange={(e) => setEditingMemory((m) => ({ ...m, locationLng: e.target.value }))}
                placeholder="Longitude"
                className="dearly-input"
              />
            </div>
            <VisibilitySelector
              visibility={editingMemory.visibility}
              onChange={(v) => setEditingMemory((m) => ({ ...m, visibility: v }))}
              allowedUsernames={editingMemory.allowedUsernames || ''}
              onAllowedChange={(a) => setEditingMemory((m) => ({ ...m, allowedUsernames: a }))}
            />
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setEditingMemory(null)} className="dearly-btn-soft">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="dearly-btn-primary">
                Save Changes
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Create Album Modal */}
      <Modal open={albumModalOpen} onClose={() => setAlbumModalOpen(false)} title="Create Album">
        <form onSubmit={handleCreateAlbum} className="space-y-4">
          <input
            type="text"
            required
            value={albumForm.title}
            onChange={(e) => setAlbumForm((a) => ({ ...a, title: e.target.value }))}
            placeholder="Album title (e.g. Kyoto Autumn)"
            className="dearly-input"
          />
          <textarea
            rows={3}
            value={albumForm.description}
            onChange={(e) => setAlbumForm((a) => ({ ...a, description: e.target.value }))}
            placeholder="Short description..."
            className="dearly-input"
          />
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setAlbumModalOpen(false)} className="dearly-btn-soft">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="dearly-btn-primary">
              Create Album
            </button>
          </div>
        </form>
      </Modal>

      <CameraCaptureModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={(file) => {
          setUploadFiles((prev) => [...prev, file]);
          setUploadOpen(true);
          showToast('Photo captured! Fill details or click Save Memories ♡');
        }}
      />
    </div>
  );
}
