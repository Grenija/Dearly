import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Clock, Download, HardDrive, RotateCcw, Shield, Trash2 } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingState, Modal } from '../components/UI';

function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export default function StorageRecyclePage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const loadStorage = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/storage');
      setData(res.data);
    } catch {
      showToast('Could not load storage summary.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadStorage();
  }, [loadStorage]);

  const handleRestore = async (item) => {
    try {
      await api.post('/storage/restore', { type: item.type, id: item.id });
      showToast('Restored from Recycle Bin ♡');
      loadStorage();
    } catch {
      showToast('Restore failed.', 'error');
    }
  };

  const handlePermanentDelete = async () => {
    if (!confirmDelete) return;
    try {
      await api.delete('/storage/permanent', {
        data: { type: confirmDelete.type, id: confirmDelete.id },
      });
      showToast('Permanently deleted and storage released.');
      setConfirmDelete(null);
      loadStorage();
    } catch {
      showToast('Permanent delete failed.', 'error');
    }
  };

  const handlePurgeExpired = async () => {
    try {
      const res = await api.post('/storage/purge-expired');
      showToast(res.data.message);
      loadStorage();
    } catch {
      showToast('Purge failed.', 'error');
    }
  };

  const handleDownload = async (endpoint, filename) => {
    try {
      const res = await api.get(endpoint, { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Export downloaded ♡');
    } catch {
      showToast('Export failed.', 'error');
    }
  };

  if (loading) return <LoadingState label="Calculating your sanctuary storage..." />;

  const st = data?.storage || {};
  const usedPct = st.limitBytes ? Math.min(100, Math.round((st.totalBytes / st.limitBytes) * 100)) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl text-cocoa">Storage, Recycle Bin & Backups</h1>
        <p className="text-sm text-muted">
          Monitor photo, video, and audio storage, restore recently deleted items, or export full sanctuary backups.
        </p>
      </div>

      {/* Storage Breakdown */}
      <section className="dearly-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-blush/60 flex items-center justify-center">
              <HardDrive className="w-5 h-5 text-dusty" />
            </div>
            <div>
              <h2 className="font-serif text-2xl text-cocoa">
                {formatBytes(st.totalBytes)} <span className="text-sm font-sans text-muted">/ {formatBytes(st.limitBytes)}</span>
              </h2>
              <p className="text-xs text-muted">{st.fileCount || 0} media file(s) stored</p>
            </div>
          </div>
          <span className="text-xs text-dusty font-medium">{usedPct}% used</span>
        </div>

        <div className="w-full h-2.5 rounded-full bg-blush/40 overflow-hidden">
          <div className="h-full bg-dusty rounded-full" style={{ width: `${usedPct}%` }} />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div className="rounded-2xl bg-cream p-3.5 border border-roseSoft/35">
            <p className="font-serif text-lg text-cocoa">{formatBytes(st.photoBytes)}</p>
            <p className="text-[11px] text-muted">Photographs</p>
          </div>
          <div className="rounded-2xl bg-cream p-3.5 border border-roseSoft/35">
            <p className="font-serif text-lg text-cocoa">{formatBytes(st.videoBytes)}</p>
            <p className="text-[11px] text-muted">Videos</p>
          </div>
          <div className="rounded-2xl bg-cream p-3.5 border border-roseSoft/35">
            <p className="font-serif text-lg text-cocoa">{formatBytes(st.audioBytes)}</p>
            <p className="text-[11px] text-muted">Voice Notes</p>
          </div>
          <div className="rounded-2xl bg-cream p-3.5 border border-roseSoft/35">
            <p className="font-serif text-lg text-cocoa">{formatBytes(st.otherBytes)}</p>
            <p className="text-[11px] text-muted">Documents</p>
          </div>
        </div>
      </section>

      {/* Backups & Exports */}
      <section className="dearly-card p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl text-cocoa flex items-center gap-2">
              <Shield className="w-5 h-5 text-dusty" /> Backups & Data Exports
            </h2>
            <p className="text-xs text-muted mt-1">
              Soft-deleted memories remain recoverable for <strong>{st.retentionDays} days</strong> before automatic purge.
              Download portable backups anytime.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => handleDownload('/auth/export-data', 'dearly-full-backup.json')}
            className="dearly-btn-primary text-xs"
          >
            <Download className="w-3.5 h-3.5" /> Full Sanctuary Backup (JSON)
          </button>
          <button
            type="button"
            onClick={() => handleDownload('/storage/export/journal', 'dearly-journal-export.json')}
            className="dearly-btn-soft text-xs"
          >
            <Download className="w-3.5 h-3.5 text-dusty" /> Export Journal Only
          </button>
          <button
            type="button"
            onClick={() => handleDownload('/storage/export/media', 'dearly-media-export.json')}
            className="dearly-btn-soft text-xs"
          >
            <Download className="w-3.5 h-3.5 text-dusty" /> Export Photo/Video Manifest
          </button>
        </div>
      </section>

      {/* Recently Deleted Recycle Bin */}
      <section className="dearly-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl text-cocoa">Recently Deleted (Recycle Bin)</h2>
            <p className="text-xs text-muted">
              Items deleted within the last {st.retentionDays} days can be restored or permanently removed.
            </p>
          </div>
          {data?.recycleBin?.length > 0 && (
            <button type="button" onClick={handlePurgeExpired} className="dearly-btn-soft text-xs">
              Purge Expired ({st.retentionDays}d+)
            </button>
          )}
        </div>

        {!data?.recycleBin?.length ? (
          <EmptyState
            title="Recycle Bin is empty"
            description="Deleted diary entries, gallery memories, jar notes, chapters, and letters will appear here safely for recovery."
          />
        ) : (
          <div className="space-y-2.5">
            {data.recycleBin.map((item) => (
              <div
                key={`${item.type}-${item.id}`}
                className="rounded-2xl bg-cream border border-roseSoft/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <span className="px-2.5 py-0.5 rounded-full bg-blush/65 text-[10px] text-cocoa">
                    {item.typeLabel}
                  </span>
                  <p className="font-medium text-sm text-cocoa mt-1">{item.title}</p>
                  <p className="text-[11px] text-muted">
                    Deleted {item.deletedAt ? format(new Date(item.deletedAt), 'MMM d, yyyy · h:mm a') : 'Recently'}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleRestore(item)}
                    className="dearly-btn-soft text-xs py-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-dusty" /> Restore
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(item)}
                    className="dearly-btn-soft text-xs py-1.5 text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete Forever
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Persistent Scheduled Jobs Status */}
      {data?.scheduledJobs?.length > 0 && (
        <section className="dearly-card p-6 space-y-3">
          <h2 className="font-serif text-xl text-cocoa flex items-center gap-2">
            <Clock className="w-4 h-4 text-dusty" /> Background Scheduled Jobs
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {data.scheduledJobs.map((job) => (
              <div key={job._id} className="rounded-2xl bg-cream p-3.5 border border-roseSoft/35 text-xs">
                <p className="font-medium text-cocoa">{job.jobName}</p>
                <p className="text-muted capitalize mt-0.5">Status: {job.status}</p>
                {job.lastRunAt && (
                  <p className="text-[10px] text-muted mt-0.5">
                    Last run: {format(new Date(job.lastRunAt), 'MMM d, HH:mm')}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Permanently Delete Item?"
        maxWidth="max-w-sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-cocoa/85">
            This permanently deletes <strong>{confirmDelete?.title}</strong> and releases any attached media from
            storage. This cannot be undone.
          </p>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setConfirmDelete(null)} className="dearly-btn-soft">
              Cancel
            </button>
            <button
              type="button"
              onClick={handlePermanentDelete}
              className="rounded-full bg-rose-500 text-white px-5 py-2 text-sm font-medium hover:bg-rose-600"
            >
              Delete Forever
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
