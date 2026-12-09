import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  MailCheck,
  RefreshCw,
  Search,
  ShieldAlert,
  UserCheck,
  UserX,
} from 'lucide-react';
import api, { resolveMediaUrl } from '../../services/api';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { AdminBadge, AdminModal, useAdminSurface } from '../../components/AdminUI';

const FILTERS = [
  { id: 'all', label: 'All Users' },
  { id: 'active', label: 'Active' },
  { id: 'suspended', label: 'Suspended' },
  { id: 'disabled', label: 'Disabled' },
  { id: 'verified', label: 'Verified' },
  { id: 'unverified', label: 'Unverified' },
  { id: 'admins', label: 'Admins' },
];

export default function AdminUsersPage() {
  const s = useAdminSurface();
  const { hasPerm } = useAdminAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const filter = searchParams.get('filter') || 'all';
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');

  // Status Confirmation Modal
  const [statusModal, setStatusModal] = useState({ open: false, user: null, nextStatus: 'suspended' });
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/users', { params: { q, filter, page, limit: 15 } });
      setUsers(data.users || []);
      setPagination(data.pagination || { total: 0, totalPages: 1 });
    } catch {
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, [q, filter, page]);

  useEffect(() => {
    const timer = setTimeout(loadUsers, 180);
    return () => clearTimeout(timer);
  }, [loadUsers]);

  const handleStatusConfirm = async (e) => {
    e.preventDefault();
    if (!statusModal.user) return;
    setSubmitting(true);
    setNotice('');
    try {
      const { data } = await api.patch(`/admin/users/${statusModal.user._id}/status`, {
        status: statusModal.nextStatus,
        reason,
      });
      setNotice(data.message);
      setStatusModal({ open: false, user: null, nextStatus: 'suspended' });
      setReason('');
      loadUsers();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Status update failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickAction = async (userId, actionType) => {
    setNotice('');
    try {
      if (actionType === 'reset-session') {
        const { data } = await api.post(`/admin/users/${userId}/reset-session`);
        setNotice(data.message);
      } else if (actionType === 'verify') {
        const { data } = await api.patch(`/admin/users/${userId}`, { verifyEmail: true });
        setNotice(data.message);
      } else if (actionType === 'resend-verification') {
        const { data } = await api.post(`/admin/users/${userId}/resend-verification`);
        setNotice(data.message);
      }
      loadUsers();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Action failed.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold">User Management</h1>
          <p className={`text-xs mt-0.5 ${s.muted}`}>
            Search, filter, verify, reset sessions, or moderate account status ({pagination.total} accounts).
          </p>
        </div>
      </div>

      {notice && (
        <div className={`${s.subCard} px-4 py-2.5 text-xs flex items-center justify-between`}>
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="underline text-[11px]">
            Dismiss
          </button>
        </div>
      )}

      {/* Search & Filters */}
      <div className={`${s.card} p-4 space-y-3`}>
        <div className="relative">
          <Search className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${s.muted}`} />
          <input
            type="text"
            value={q}
            onChange={(e) => {
              setPage(1);
              setQ(e.target.value);
            }}
            placeholder="Search by full name, username, or email address..."
            className={`${s.input} pl-10`}
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setPage(1);
                setSearchParams(f.id === 'all' ? {} : { filter: f.id });
              }}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                filter === f.id
                  ? 'bg-[#C98FA5] text-white'
                  : s.isDark
                    ? 'bg-[#241C2B] text-[#E7DCE1] hover:bg-[#322634]'
                    : 'bg-[#FAF5F7] text-[#534248] hover:bg-[#F6DCE5]/60'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Paginated Table */}
      <div className={`${s.card} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className={`border-b border-inherit ${s.muted}`}>
                <th className="py-3 px-4 font-medium">User</th>
                <th className="py-3 px-3 font-medium">Email</th>
                <th className="py-3 px-3 font-medium">Role</th>
                <th className="py-3 px-3 font-medium">Registered</th>
                <th className="py-3 px-3 font-medium">Last Active</th>
                <th className="py-3 px-3 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className={`py-10 text-center ${s.muted}`}>
                    Loading users...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className={`py-10 text-center ${s.muted}`}>
                    No users match this filter.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u._id} className={s.tableRow}>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full overflow-hidden bg-[#E8B8C8] text-white flex items-center justify-center font-semibold shrink-0">
                          {u.avatarUrl ? (
                            <img src={resolveMediaUrl(u.avatarUrl)} alt={u.name} className="w-full h-full object-cover" />
                          ) : (
                            (u.name || u.username || 'D')[0].toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium truncate max-w-[140px]">{u.name}</p>
                          <p className={`text-[11px] truncate ${s.muted}`}>@{u.username}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate max-w-[170px]">{u.email}</span>
                        {u.isEmailVerified ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" title="Verified" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" title="Unverified" />
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <AdminBadge tone={u.role === 'user' ? 'neutral' : 'rose'}>{u.role}</AdminBadge>
                    </td>
                    <td className={`py-3 px-3 ${s.muted}`}>{new Date(u.createdAt).toLocaleDateString()}</td>
                    <td className={`py-3 px-3 ${s.muted}`}>
                      {u.lastActiveAt || u.lastLoginAt
                        ? new Date(u.lastActiveAt || u.lastLoginAt).toLocaleDateString()
                        : '—'}
                    </td>
                    <td className="py-3 px-3">
                      <AdminBadge
                        tone={
                          u.accountStatus === 'active'
                            ? 'green'
                            : u.accountStatus === 'suspended'
                              ? 'amber'
                              : 'red'
                        }
                      >
                        {u.accountStatus}
                      </AdminBadge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          to={`/admin/users/${u._id}`}
                          className="p-1.5 rounded-lg border border-inherit hover:bg-[#F6DCE5]/45"
                          title="Inspect User Details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </Link>
                        {!u.isEmailVerified && hasPerm('users:verify') && (
                          <button
                            type="button"
                            onClick={() => handleQuickAction(u._id, 'verify')}
                            className="p-1.5 rounded-lg border border-inherit hover:bg-emerald-50 text-emerald-700"
                            title="Verify email manually"
                          >
                            <MailCheck className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {hasPerm('users:reset_session') && (
                          <button
                            type="button"
                            onClick={() => handleQuickAction(u._id, 'reset-session')}
                            className="p-1.5 rounded-lg border border-inherit hover:bg-[#F6DCE5]/45"
                            title="Reset authentication sessions"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {hasPerm('users:suspend') && u.accountStatus === 'active' && (
                          <button
                            type="button"
                            onClick={() => {
                              setReason('');
                              setStatusModal({ open: true, user: u, nextStatus: 'suspended' });
                            }}
                            className="p-1.5 rounded-lg border border-inherit hover:bg-rose-50 text-rose-700"
                            title="Suspend Account"
                          >
                            <UserX className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {hasPerm('users:suspend') && u.accountStatus !== 'active' && (
                          <button
                            type="button"
                            onClick={() => {
                              setReason('Account reactivated after review');
                              setStatusModal({ open: true, user: u, nextStatus: 'active' });
                            }}
                            className="p-1.5 rounded-lg border border-inherit hover:bg-emerald-50 text-emerald-700"
                            title="Reactivate Account"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-inherit flex items-center justify-between text-xs">
          <span className={s.muted}>
            Page {page} of {pagination.totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-full border border-inherit px-3 py-1 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-full border border-inherit px-3 py-1 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Confirmation Modal requiring Reason */}
      <AdminModal
        open={statusModal.open}
        onClose={() => setStatusModal({ open: false, user: null, nextStatus: 'suspended' })}
        title={
          statusModal.nextStatus === 'active'
            ? `Reactivate @${statusModal.user?.username}?`
            : `Are you sure you want to ${statusModal.nextStatus === 'disabled' ? 'disable' : 'suspend'} @${statusModal.user?.username}?`
        }
      >
        <form onSubmit={handleStatusConfirm} className="space-y-4 text-xs">
          <div className={`${s.subCard} p-3 flex items-start gap-2.5`}>
            <ShieldAlert className="w-4 h-4 text-[#C98FA5] shrink-0 mt-0.5" />
            <p>
              Changing an account to <strong>{statusModal.nextStatus}</strong> is logged in the Admin Audit Trail and revokes active tokens when restricting access.
            </p>
          </div>

          <div>
            <label className="font-medium block mb-1">Status Action</label>
            <select
              value={statusModal.nextStatus}
              onChange={(e) => setStatusModal((m) => ({ ...m, nextStatus: e.target.value }))}
              className={s.input}
            >
              <option value="suspended">Suspend Account</option>
              <option value="disabled">Disable Account</option>
              <option value="active">Reactivate (Active)</option>
            </select>
          </div>

          <div>
            <label className="font-medium block mb-1">
              Reason {statusModal.nextStatus !== 'active' ? '(required)' : '(optional)'}
            </label>
            <textarea
              rows={3}
              required={statusModal.nextStatus !== 'active'}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Document the administrative or policy reason..."
              className={s.input}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setStatusModal({ open: false, user: null, nextStatus: 'suspended' })}
              className="rounded-full border border-inherit px-4 py-1.5"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-full bg-[#C98FA5] text-white px-5 py-1.5 font-medium"
            >
              {submitting ? 'Applying...' : 'Confirm Change'}
            </button>
          </div>
        </form>
      </AdminModal>
    </div>
  );
}
