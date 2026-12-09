import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  BookMarked,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useToast } from '../context/ToastContext';
import { YEARBOOK_THEMES } from '../utils/constants';
import { EmptyState, LoadingState, Modal } from '../components/UI';
import { RibbonBow } from '../components/Decorations';

export default function YearbooksPage() {
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();

  const [yearbooks, setYearbooks] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [genOpen, setGenOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [genForm, setGenForm] = useState({
    year: new Date().getFullYear(),
    title: `My ${new Date().getFullYear()} Dearly Yearbook`,
    theme: 'blush-editorial',
  });
  const [coverFile, setCoverFile] = useState(null);

  const loadYearbooks = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/yearbooks');
      const list = data.yearbooks || [];
      setYearbooks(list);
      const targetId = searchParams.get('id');
      if (targetId) {
        const found = list.find((y) => y._id === targetId);
        if (found) setSelected(found);
      } else if (list.length > 0 && !selected) {
        setSelected(list[0]);
      }
    } catch {
      showToast('Failed to load yearbooks.', 'error');
    } finally {
      setLoading(false);
    }
  }, [searchParams, selected, showToast]);

  useEffect(() => {
    loadYearbooks();
  }, [loadYearbooks]);

  const handleGenerate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.post('/yearbooks/generate', genForm);
      showToast('Your Digital Yearbook has been compiled ♡');
      setGenOpen(false);
      setSelected(data.yearbook);
      loadYearbooks();
    } catch (err) {
      showToast(err.response?.data?.message || 'Generation failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdits = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('title', selected.title);
      fd.append('subtitle', selected.subtitle || '');
      fd.append('theme', selected.theme);
      fd.append('introduction', selected.introduction || '');
      fd.append('closingReflection', selected.closingReflection || '');
      fd.append('sections', JSON.stringify(selected.sections || []));
      if (coverFile) fd.append('cover', coverFile);

      const { data } = await api.put(`/yearbooks/${selected._id}`, fd);
      setSelected(data.yearbook);
      setCoverFile(null);
      showToast('Yearbook changes saved ♡');
      loadYearbooks();
    } catch {
      showToast('Failed to save yearbook.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExportPdf = async () => {
    if (!selected) return;
    try {
      const res = await api.get(`/yearbooks/${selected._id}/export`, { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dearly-yearbook-${selected.year}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Yearbook PDF downloaded ♡');
    } catch {
      showToast('Failed to export PDF.', 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/yearbooks/${id}`);
      showToast('Yearbook deleted.');
      setSelected(null);
      loadYearbooks();
    } catch {
      showToast('Delete failed.', 'error');
    }
  };

  const moveSection = (idx, dir) => {
    if (!selected) return;
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= selected.sections.length) return;
    const copy = [...selected.sections];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    setSelected({ ...selected, sections: copy });
  };

  const toggleSection = (idx) => {
    if (!selected) return;
    const copy = selected.sections.map((s, i) => (i === idx ? { ...s, enabled: !s.enabled } : s));
    setSelected({ ...selected, sections: copy });
  };

  const updateSectionField = (idx, field, val) => {
    if (!selected) return;
    const copy = selected.sections.map((s, i) => (i === idx ? { ...s, [field]: val } : s));
    setSelected({ ...selected, sections: copy });
  };

  if (loading && yearbooks.length === 0) return <LoadingState label="Binding your digital yearbook..." />;

  const themeObj = YEARBOOK_THEMES.find((t) => t.id === selected?.theme) || YEARBOOK_THEMES[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa">Digital Yearbook Generator</h1>
          <p className="text-sm text-muted">
            Turn your year of memories, books, quotes, and letters into an editorial PDF keepsake.
          </p>
        </div>
        <button type="button" onClick={() => setGenOpen(true)} className="dearly-btn-primary">
          <Plus className="w-4 h-4" /> Generate Yearbook
        </button>
      </div>

      {yearbooks.length === 0 ? (
        <EmptyState
          title="Compile your first Digital Yearbook"
          description="Dearly automatically gathers your monthly highlights, favorite photos, books, films, quotes, and milestones into one customizable edition."
          actionLabel="Generate My Yearbook"
          onAction={() => setGenOpen(true)}
        />
      ) : (
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Editions List + Customization Panel */}
          <div className="lg:col-span-4 space-y-5">
            <div className="space-y-2.5">
              {yearbooks.map((yb) => (
                <div
                  key={yb._id}
                  onClick={() => setSelected(yb)}
                  className={`dearly-card p-4 cursor-pointer flex items-center justify-between transition ${
                    selected?._id === yb._id ? 'ring-2 ring-dusty bg-white' : 'hover:bg-white/90'
                  }`}
                >
                  <div>
                    <h3 className="font-serif text-lg text-cocoa">{yb.title}</h3>
                    <p className="text-xs text-muted">Edition {yb.year}</p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(yb._id);
                    }}
                    className="p-1.5 text-muted hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            {selected && (
              <div className="dearly-card p-5 space-y-4">
                <h3 className="font-serif text-xl text-cocoa flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-dusty" /> Customize Edition
                </h3>
                <div>
                  <label className="text-xs text-muted block mb-1">Yearbook Title</label>
                  <input
                    type="text"
                    value={selected.title}
                    onChange={(e) => setSelected({ ...selected, title: e.target.value })}
                    className="dearly-input"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted block mb-1">Theme</label>
                  <div className="grid grid-cols-2 gap-2">
                    {YEARBOOK_THEMES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSelected({ ...selected, theme: t.id })}
                        className={`p-2.5 rounded-2xl border text-xs text-left transition ${
                          selected.theme === t.id ? 'border-dusty ring-1 ring-dusty bg-white' : 'border-roseSoft/40 bg-cream'
                        }`}
                      >
                        <div className={`h-4 rounded-full bg-gradient-to-r ${t.preview} mb-1.5`} />
                        {t.name}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="dearly-input flex items-center cursor-pointer text-xs text-muted">
                  <span className="truncate">{coverFile ? coverFile.name : 'Upload custom cover image'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
                <div>
                  <label className="text-xs text-muted block mb-1">Personal Introduction</label>
                  <textarea
                    rows={3}
                    value={selected.introduction || ''}
                    onChange={(e) => setSelected({ ...selected, introduction: e.target.value })}
                    className="dearly-input"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted block mb-1">Closing Reflection</label>
                  <textarea
                    rows={3}
                    value={selected.closingReflection || ''}
                    onChange={(e) => setSelected({ ...selected, closingReflection: e.target.value })}
                    className="dearly-input"
                  />
                </div>

                {/* Section Order & Visibility */}
                <div className="space-y-2">
                  <label className="text-xs text-muted block">Arrange Chapters</label>
                  {(selected.sections || []).map((sec, idx) => (
                    <div
                      key={sec.id}
                      className="rounded-xl bg-cream border border-roseSoft/35 p-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className={`truncate ${sec.enabled === false ? 'line-through text-muted' : 'text-cocoa'}`}>
                        {sec.title}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button type="button" onClick={() => toggleSection(idx)} className="p-1 text-dusty">
                          {sec.enabled === false ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => moveSection(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 text-muted disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveSection(idx, 1)}
                          disabled={idx === selected.sections.length - 1}
                          className="p-1 text-muted disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col gap-2 pt-2">
                  <button type="button" onClick={handleSaveEdits} disabled={saving} className="dearly-btn-soft w-full">
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Save className="w-4 h-4" /> Save Changes</>}
                  </button>
                  <button type="button" onClick={handleExportPdf} className="dearly-btn-primary w-full">
                    <Download className="w-4 h-4" /> Export Printable PDF
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Live Editorial Yearbook Preview */}
          <div className="lg:col-span-8 space-y-6">
            {selected && (
              <>
                {/* Cover Page */}
                <div className={`dearly-card p-8 sm:p-12 text-center bg-gradient-to-br ${themeObj.preview} relative`}>
                  <RibbonBow className="w-12 h-12 text-dusty mx-auto mb-3" />
                  <p className="text-xs uppercase tracking-[0.22em] text-dusty font-semibold">
                    Dearly Digital Yearbook · {selected.year}
                  </p>
                  <h2 className="font-serif text-3xl sm:text-5xl text-cocoa mt-3">{selected.title}</h2>
                  <p className="font-editorial italic text-lg text-muted mt-2">{selected.subtitle}</p>
                  {selected.coverUrl && (
                    <img
                      src={resolveMediaUrl(selected.coverUrl)}
                      alt="Yearbook cover"
                      className="max-h-72 mx-auto rounded-2xl object-cover shadow-polaroid mt-6 border-4 border-white"
                    />
                  )}
                  {selected.introduction && (
                    <p className="max-w-xl mx-auto text-sm sm:text-base text-cocoa/85 leading-relaxed mt-6 font-editorial italic">
                      “{selected.introduction}”
                    </p>
                  )}
                </div>

                {/* Chapters */}
                {(selected.sections || [])
                  .filter((s) => s.enabled !== false)
                  .map((sec, idx) => (
                    <div key={sec.id} className="dearly-card p-6 sm:p-8 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-roseSoft/35 pb-3">
                        <input
                          type="text"
                          value={sec.title}
                          onChange={(e) => {
                            const realIdx = selected.sections.findIndex((x) => x.id === sec.id);
                            updateSectionField(realIdx, 'title', e.target.value);
                          }}
                          className="font-serif text-2xl text-cocoa bg-transparent focus:outline-none focus:border-b focus:border-dusty"
                        />
                        <span className="text-xs text-muted">Chapter {idx + 1}</span>
                      </div>

                      <input
                        type="text"
                        value={sec.customNote || ''}
                        onChange={(e) => {
                          const realIdx = selected.sections.findIndex((x) => x.id === sec.id);
                          updateSectionField(realIdx, 'customNote', e.target.value);
                        }}
                        placeholder="Add a personal chapter note..."
                        className="w-full text-sm font-editorial italic text-muted bg-transparent focus:outline-none"
                      />

                      {sec.items?.length > 0 ? (
                        sec.type === 'favorite_photos' ? (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                            {sec.items.map((item, i) => (
                              <div key={i} className="polaroid-frame">
                                {item.mediaUrl && (
                                  <img
                                    src={resolveMediaUrl(item.mediaUrl)}
                                    alt={item.title}
                                    className="h-32 w-full object-cover rounded-sm"
                                  />
                                )}
                                <p className="text-xs font-editorial italic text-cocoa text-center mt-2 truncate">
                                  {item.title}
                                </p>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="grid sm:grid-cols-2 gap-3">
                            {sec.items.map((item, i) => (
                              <div key={i} className="rounded-2xl bg-cream border border-roseSoft/35 p-4 space-y-1">
                                <p className="font-serif text-base text-cocoa">{item.title}</p>
                                {item.subtitle && <p className="text-xs text-dusty">{item.subtitle}</p>}
                                {(item.description || item.excerpt) && (
                                  <p className="text-xs text-cocoa/80 line-clamp-3">
                                    {item.description || item.excerpt}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        )
                      ) : (
                        <p className="text-xs text-muted italic">No memories in this chapter for {selected.year} yet.</p>
                      )}
                    </div>
                  ))}

                {/* Closing */}
                {selected.closingReflection && (
                  <div className="dearly-card p-8 text-center bg-gradient-to-br from-cream to-blush/35">
                    <BookMarked className="w-6 h-6 text-dusty mx-auto mb-2" />
                    <h3 className="font-serif text-2xl text-cocoa">Closing Reflection</h3>
                    <p className="font-editorial italic text-lg text-cocoa/85 max-w-xl mx-auto mt-2">
                      “{selected.closingReflection}”
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Generate Modal */}
      <Modal open={genOpen} onClose={() => setGenOpen(false)} title="Generate Digital Yearbook">
        <form onSubmit={handleGenerate} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted block mb-1">Year</label>
              <input
                type="number"
                required
                value={genForm.year}
                onChange={(e) =>
                  setGenForm((f) => ({
                    ...f,
                    year: Number(e.target.value),
                    title: `My ${e.target.value} Dearly Yearbook`,
                  }))
                }
                className="dearly-input"
              />
            </div>
            <div>
              <label className="text-xs text-muted block mb-1">Theme</label>
              <select
                value={genForm.theme}
                onChange={(e) => setGenForm((f) => ({ ...f, theme: e.target.value }))}
                className="dearly-input"
              >
                {YEARBOOK_THEMES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <input
            type="text"
            required
            value={genForm.title}
            onChange={(e) => setGenForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Yearbook title"
            className="dearly-input"
          />
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setGenOpen(false)} className="dearly-btn-soft">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="dearly-btn-primary">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Compile Yearbook'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
