import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, AlertTriangle, CheckCircle2, Mail, RefreshCw, ShieldAlert } from 'lucide-react';
import api, { resolveMediaUrl } from '../../services/api';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { AdminBadge, AdminModal, useAdminSurface } from '../../components/AdminUI';

export default function AdminUserDetailPage() {
  const { id } = useParams();
  const s = useAdminSurface();
  const { hasPerm } = useAdminAuth();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [warnModal, setWarnModal] = useState(false);
  const [warnText, setWarnText] = useState('');
  const [statusModal, setStatusModal] = useState({ open: false, status: 'suspended', reason: '' });

  const loadUser = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/admin/users/${id}`);
      setData(res.data);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  const handleAction = async (fn) => {
    setNotice('');
    try {
      const res = await fn();
      if (res?.data?.message) setNotice(res.data.message);
      loadUser();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Action could not be completed.');
    }
  };

  if (loading) return <div className={`p-8 text-xs ${s.muted}`}>Loading user record...</div>;
  if (!data?.user) return <div className={`p-8 text-xs ${s.muted}`}>User not found.</div>;

  const { user: u, summary, reportsAgainst } = data;

  return (
    <div className="space-y-5">
      <Link to="/admin/users" className="inline-flex items-center gap-1.5 text-xs text-[#C98FA5] hover:underline">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to All Users
      </Link>

      {notice && (
        <div className={`${s.subCard} px-4 py-2.5 text-xs flex items-center justify-between`}>
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* User Header */}
      <div className={`${s.card} p-6 flex flex-wrap items-start justify-between gap-4`}>
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl overflow-hidden bg-[#E8B8C8] text-white flex items-center justify-center text-xl font-serif font-semibold shrink-0">
            {u.avatarUrl ? (
              <img src={resolveMediaUrl(u.avatarUrl)} alt={u.name} className="w-full h-full object-cover" />
            ) : (
              (u.name || 'U')[0].toUpperCase()
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-serif text-2xl font-semibold">{u.name}</h1>
              <AdminBadge tone={u.role === 'user' ? 'neutral' : 'rose'}>{u.role}</AdminBadge>
              <AdminBadge tone={u.accountStatus === 'active' ? 'green' : 'amber'}>{u.accountStatus}</AdminBadge>
            </div>
            <p className={`text-xs mt-1 ${s.muted}`}>
              @{u.username} · {u.email} ·{' '}
              {u.isEmailVerified ? (
                <span className="text-emerald-600 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Verified
                </span>
              ) : (
                <span className="text-amber-600 inline-flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" /> Unverified
                </span>
              )}
            </p>
            <p className={`text-[11px] mt-1 ${s.muted}`}>
              Joined {new Date(u.createdAt).toLocaleString()} · Last Login:{' '}
              {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : 'Never recorded'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          {!u.isEmailVerified && hasPerm('users:verify') && (
            <button
              type="button"
              onClick={() => handleAction(() => api.patch(`/admin/users/${u._id}`, { verifyEmail: true }))}
              className="rounded-full bg-emerald-600 text-white px-3.5 py-1.5 font-medium"
            >
              Verify Email
            </button>
          )}
          {!u.isEmailVerified && hasPerm('emails:trigger', 'users:verify') && (
            <button
              type="button"
              onClick={() => handleAction(() => api.post(`/admin/users/${u._id}/resend-verification`))}
              className="inline-flex items-center gap-1 rounded-full border border-inherit px-3.5 py-1.5"
            >
              <Mail className="w-3.5 h-3.5" /> Resend Verification
            </button>
          )}
          {hasPerm('users:reset_session') && (
            <button
              type="button"
              onClick={() => handleAction(() => api.post(`/admin/users/${u._id}/reset-session`))}
              className="inline-flex items-center gap-1 rounded-full border border-inherit px-3.5 py-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Reset Session
            </button>
          )}
          {hasPerm('users:warn') && (
            <button
              type="button"
              onClick={() => setWarnModal(true)}
              className="rounded-full border border-amber-300 text-amber-700 px-3.5 py-1.5"
            >
              Issue Warning
            </button>
          )}
          {hasPerm('users:suspend') && (
            <button
              type="button"
              onClick={() =>
                setStatusModal({
                  open: true,
                  status: u.accountStatus === 'active' ? 'suspended' : 'active',
                  reason: u.accountStatus === 'active' ? '' : 'Reactivated after review',
                })
              }
              className="rounded-full bg-[#C98FA5] text-white px-3.5 py-1.5 font-medium"
            >
              {u.accountStatus === 'active' ? 'Suspend / Disable' : 'Reactivate Account'}
            </button>
          )}
        </div>
      </div>

      {/* Privacy Notice */}
      <div className={`${s.subCard} p-3.5 text-xs flex items-center gap-2`}>
        <ShieldAlert className="w-4 h-4 text-[#C98FA5] shrink-0" />
        <span>
          Privacy guardrail: Private journals, letters, passwords, and unlocked personal files are strictly hidden from administrator account inspection.
        </span>
      </div>

      {/* Non-sensitive metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
        <div className={`${s.card} p-4`}>
          <p className={s.muted}>Account Privacy</p>
          <p className="text-lg font-serif font-semibold mt-1 capitalize">{u.accountPrivacy}</p>
        </div>
        <div className={`${s.card} p-4`}>
          <p className={s.muted}>Public Memories / Posts</p>
          <p className="text-lg font-serif font-semibold mt-1">
            {(summary?.publicMemoriesCount || 0) + (summary?.publicJournalsCount || 0)}
          </p>
        </div>
        <div className={`${s.card} p-4`}>
          <p className={s.muted}>Active Sessions</p>
          <p className="text-lg font-serif font-semibold mt-1">{summary?.activeSessionsCount || 0}</p>
        </div>
        <div className={`${s.card} p-4`}>
          <p className={s.muted}>Warnings Issued</p>
          <p className="text-lg font-serif font-semibold mt-1">{u.warningCount || 0}</p>
        </div>
      </div>

      {/* Warnings & Reports */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className={`${s.card} p-5 space-y-3`}>
          <h2 className="font-serif text-lg font-semibold">Moderation Warnings</h2>
          {(u.warnings || []).length === 0 ? (
            <p className={`text-xs ${s.muted}`}>No warnings issued on this account.</p>
          ) : (
            <div className="space-y-2">
              {u.warnings.map((w, idx) => (
                <div key={idx} className={`${s.subCard} p-3 text-xs`}>
                  <p>{w.message}</p>
                  <p className={`text-[10px] mt-1 ${s.muted}`}>{new Date(w.createdAt).toLocaleString()}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={`${s.card} p-5 space-y-3`}>
          <h2 className="font-serif text-lg font-semibold">Reports Linked to Account</h2>
          {(reportsAgainst || []).length === 0 ? (
            <p className={`text-xs ${s.muted}`}>No reports against this user.</p>
          ) : (
            <div className="space-y-2">
              {reportsAgainst.map((r) => (
                <div key={r._id} className={`${s.subCard} p-3 text-xs flex items-center justify-between gap-2`}>
                  <div>
                    <p className="font-medium capitalize">{r.targetType} · {r.reason}</p>
                    <p className={`text-[11px] ${s.muted}`}>{new Date(r.createdAt).toLocaleDateString()}</p>
                  </div>
                  <AdminBadge tone={r.status === 'pending' ? 'amber' : 'neutral'}>{r.status}</AdminBadge>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Warning Modal */}
      <AdminModal open={warnModal} onClose={() => setWarnModal(false)} title={`Issue Warning to @${u.username}`}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAction(async () => {
              const res = await api.post(`/admin/users/${u._id}/warn`, { message: warnText });
              setWarnModal(false);
              setWarnText('');
              return res;
            });
          }}
          className="space-y-3 text-xs"
        >
          <textarea
            rows={3}
            required
            value={warnText}
            onChange={(e) => setWarnText(e.target.value)}
            placeholder="Describe the community guideline notice..."
            className={s.input}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setWarnModal(false)} className="rounded-full border border-inherit px-4 py-1.5">
              Cancel
            </button>
            <button type="submit" className="rounded-full bg-[#C98FA5] text-white px-4 py-1.5 font-medium">
              Send Notice
            </button>
          </div>
        </form>
      </AdminModal>

      {/* Status Modal */}
      <AdminModal
        open={statusModal.open}
        onClose={() => setStatusModal({ open: false, status: 'suspended', reason: '' })}
        title={`Update Status for @${u.username}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAction(async () => {
              const res = await api.patch(`/admin/users/${u._id}/status`, {
                status: statusModal.status,
                reason: statusModal.reason,
              });
              setStatusModal({ open: false, status: 'suspended', reason: '' });
              return res;
            });
          }}
          className="space-y-3 text-xs"
        >
          <select
            value={statusModal.status}
            onChange={(e) => setStatusModal((m) => ({ ...m, status: e.target.value }))}
            className={s.input}
          >
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="disabled">Disabled</option>
          </select>
          <textarea
            rows={3}
            required={statusModal.status !== 'active'}
            value={statusModal.reason}
            onChange={(e) => setStatusModal((m) => ({ ...m, reason: e.target.value }))}
            placeholder="Required reason for suspending or disabling..."
            className={s.input}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setStatusModal({ open: false, status: 'suspended', reason: '' })}
              className="rounded-full border border-inherit px-4 py-1.5"
            >
              Cancel
            </button>
            <button type="submit" className="rounded-full bg-[#C98FA5] text-white px-4 py-1.5 font-medium">
              Confirm
            </button>
          </div>
        </form>
      </AdminModal>
    </div>
  );
}
