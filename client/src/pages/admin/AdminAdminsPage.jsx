import { useCallback, useEffect, useState } from 'react';
import { Shield, Trash2, UserPlus } from 'lucide-react';
import api from '../../services/api';
import { ADMIN_ROLE_LABELS, useAdminAuth } from '../../context/AdminAuthContext';
import { AdminBadge, AdminModal, useAdminSurface } from '../../components/AdminUI';

export default function AdminAdminsPage() {
  const s = useAdminSurface();
  const { adminUser, hasPerm } = useAdminAuth();

  const [admins, setAdmins] = useState([]);
  const [roles, setRoles] = useState([]);
  const [allPerms, setAllPerms] = useState([]);
  const [notice, setNotice] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [editingRole, setEditingRole] = useState(null);

  const [form, setForm] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
    role: 'moderator',
  });

  const loadData = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/admins');
      setAdmins(data.admins || []);
      setRoles(data.roles || []);
      setAllPerms(data.allPermissions || []);
    } catch {
      setAdmins([]);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    setNotice('');
    try {
      const { data } = await api.post('/admin/admins', form);
      setNotice(data.message);
      setCreateOpen(false);
      setForm({ name: '', username: '', email: '', password: '', role: 'moderator' });
      loadData();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Could not create administrator.');
    }
  };

  const handleChangeRole = async (id, role) => {
    try {
      const { data } = await api.patch(`/admin/admins/${id}`, { role });
      setNotice(data.message);
      loadData();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Role update blocked.');
    }
  };

  const handleRevoke = async (id, username) => {
    if (!window.confirm(`Revoke administrator privileges for @${username}?`)) return;
    try {
      const { data } = await api.delete(`/admin/admins/${id}`);
      setNotice(data.message);
      loadData();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Cannot revoke administrator.');
    }
  };

  const handleSaveRolePermissions = async () => {
    if (!editingRole) return;
    try {
      const { data } = await api.patch(`/admin/roles/${editingRole.roleName}`, {
        permissions: editingRole.permissions,
        description: editingRole.description,
      });
      setNotice(data.message);
      setEditingRole(null);
      loadData();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Could not update role permissions.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold">Admin Accounts &amp; Permissions</h1>
          <p className={`text-xs mt-0.5 ${s.muted}`}>
            Super Admin management for administrator accounts, role assignment, and least-privilege permissions.
          </p>
        </div>

        {hasPerm('admins:manage') && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#C98FA5] text-white px-4 py-2 text-xs font-medium hover:opacity-90"
          >
            <UserPlus className="w-4 h-4" /> Add Administrator
          </button>
        )}
      </div>

      {notice && (
        <div className={`${s.subCard} px-4 py-2.5 text-xs flex justify-between`}>
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Admin Accounts Table */}
      <div className={`${s.card} overflow-hidden`}>
        <div className="p-4 border-b border-inherit">
          <h2 className="font-serif text-lg font-semibold">Authorised Administrators</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className={`border-b border-inherit ${s.muted}`}>
                <th className="py-3 px-4">Administrator</th>
                <th className="py-3 px-3">Email</th>
                <th className="py-3 px-3">Role</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Last Login</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {admins.map((a) => (
                <tr key={a._id} className={s.tableRow}>
                  <td className="py-3 px-4">
                    <p className="font-medium">{a.name}</p>
                    <p className={`text-[11px] ${s.muted}`}>@{a.username}</p>
                  </td>
                  <td className="py-3 px-3">{a.email}</td>
                  <td className="py-3 px-3">
                    {hasPerm('admins:manage') && String(a._id) !== String(adminUser?._id) ? (
                      <select
                        value={a.role}
                        onChange={(e) => handleChangeRole(a._id, e.target.value)}
                        className={`${s.input} w-auto py-1`}
                      >
                        <option value="super_admin">Super Admin</option>
                        <option value="admin">Admin</option>
                        <option value="moderator">Moderator</option>
                        <option value="support_admin">Support Admin</option>
                      </select>
                    ) : (
                      <AdminBadge tone="rose">{ADMIN_ROLE_LABELS[a.role] || a.role}</AdminBadge>
                    )}
                  </td>
                  <td className="py-3 px-3">
                    <AdminBadge tone={a.accountStatus === 'active' ? 'green' : 'amber'}>{a.accountStatus}</AdminBadge>
                  </td>
                  <td className={`py-3 px-3 ${s.muted}`}>
                    {a.lastLoginAt ? new Date(a.lastLoginAt).toLocaleDateString() : 'Never'}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {hasPerm('admins:manage') && String(a._id) !== String(adminUser?._id) && (
                      <button
                        type="button"
                        onClick={() => handleRevoke(a._id, a.username)}
                        className="p-1.5 rounded-lg border border-inherit text-rose-700 hover:bg-rose-50"
                        title="Revoke Admin Role"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Role Permission Matrix */}
      <div className="grid sm:grid-cols-2 gap-4">
        {roles.map((r) => (
          <div key={r.roleName} className={`${s.card} p-5 space-y-3`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-serif text-lg font-semibold flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-[#C98FA5]" /> {r.label}
                </h3>
                <p className={`text-xs mt-0.5 ${s.muted}`}>{r.description}</p>
              </div>
              {r.roleName !== 'super_admin' && hasPerm('roles:manage') && (
                <button
                  type="button"
                  onClick={() => setEditingRole({ ...r })}
                  className="rounded-full border border-inherit px-3 py-1 text-xs hover:bg-[#F6DCE5]/45 shrink-0"
                >
                  Edit Permissions
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(r.permissions || []).map((p) => (
                <AdminBadge key={p} tone={p === '*' ? 'rose' : 'neutral'}>
                  {p === '*' ? 'All System Permissions (*)' : p}
                </AdminBadge>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Add Admin Modal */}
      <AdminModal open={createOpen} onClose={() => setCreateOpen(false)} title="Create New Administrator">
        <form onSubmit={handleCreateAdmin} className="space-y-3 text-xs">
          <input
            type="text"
            required
            placeholder="Full Name"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            className={s.input}
          />
          <input
            type="text"
            required
            placeholder="Username"
            value={form.username}
            onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
            className={s.input}
          />
          <input
            type="email"
            required
            placeholder="Administrator Email"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            className={s.input}
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="Strong password (8+ chars, upper, lower, number)"
            value={form.password}
            onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            className={s.input}
          />
          <select
            value={form.role}
            onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
            className={s.input}
          >
            <option value="support_admin">Support Admin</option>
            <option value="moderator">Moderator</option>
            <option value="admin">Admin</option>
            <option value="super_admin">Super Admin</option>
          </select>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="rounded-full border border-inherit px-4 py-1.5">
              Cancel
            </button>
            <button type="submit" className="rounded-full bg-[#C98FA5] text-white px-5 py-1.5 font-medium">
              Create Admin
            </button>
          </div>
        </form>
      </AdminModal>

      {/* Edit Role Permissions Modal */}
      <AdminModal
        open={Boolean(editingRole)}
        onClose={() => setEditingRole(null)}
        title={`Edit Permissions: ${editingRole?.label || ''}`}
      >
        {editingRole && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
              {allPerms.map((perm) => {
                const checked = editingRole.permissions.includes(perm);
                return (
                  <label key={perm} className="flex items-center gap-2 cursor-pointer py-1">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? [...editingRole.permissions, perm]
                          : editingRole.permissions.filter((p) => p !== perm);
                        setEditingRole((r) => ({ ...r, permissions: next }));
                      }}
                    />
                    <span className="font-mono text-[11px]">{perm}</span>
                  </label>
                );
              })}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingRole(null)} className="rounded-full border border-inherit px-4 py-1.5">
                Cancel
              </button>
              <button type="button" onClick={handleSaveRolePermissions} className="rounded-full bg-[#C98FA5] text-white px-5 py-1.5 font-medium">
                Save Permissions
              </button>
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  );
}
