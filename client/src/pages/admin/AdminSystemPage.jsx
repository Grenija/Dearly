import { useCallback, useEffect, useState } from 'react';
import { Activity, Database, HardDrive, Lock, RotateCcw, Save, Shield } from 'lucide-react';
import api, { resolveMediaUrl } from '../../services/api';
import { ADMIN_ROLE_LABELS, useAdminAuth } from '../../context/AdminAuthContext';
import { AdminBadge, AdminStatCard, formatBytes, useAdminSurface } from '../../components/AdminUI';

export function AdminStorageBackupsPage() {
  const s = useAdminSurface();
  const { hasPerm } = useAdminAuth();
  const [storage, setStorage] = useState(null);
  const [backups, setBackups] = useState([]);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      const st = await api.get('/admin/system/storage');
      setStorage(st.data.storage);
      if (hasPerm('backups:create', 'backups:restore')) {
        const bk = await api.get('/admin/system/backups');
        setBackups(bk.data.backups || []);
      }
    } catch {
      // handled
    }
  }, [hasPerm]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateBackup = async () => {
    try {
      const { data } = await api.post('/admin/system/backups', { notes: 'Admin Studio snapshot' });
      setNotice(data.message);
      load();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Backup creation failed.');
    }
  };

  const handleRestore = async (id, name) => {
    if (!window.confirm(`Restore platform settings and role definitions from "${name}"?`)) return;
    try {
      const { data } = await api.post(`/admin/system/backups/${id}/restore`);
      setNotice(data.message);
      load();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Restore failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold">Storage &amp; Backups</h1>
          <p className={`text-xs mt-0.5 ${s.muted}`}>
            Real media storage consumption across photos, videos, voice recordings, and safe snapshot backups.
          </p>
        </div>
        {hasPerm('backups:create') && (
          <button
            type="button"
            onClick={handleCreateBackup}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#C98FA5] text-white px-4 py-2 text-xs font-medium"
          >
            <Database className="w-4 h-4" /> Create Snapshot Backup
          </button>
        )}
      </div>

      {notice && <div className={`${s.subCard} px-4 py-2.5 text-xs`}>{notice}</div>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminStatCard
          title="Total Media Usage"
          value={formatBytes(storage?.totalBytes)}
          subtext={`${storage?.totalFiles || 0} uploaded files`}
          icon={HardDrive}
        />
        <AdminStatCard title="Images" value={formatBytes(storage?.imageBytes)} subtext={`${storage?.imageFiles || 0} images`} />
        <AdminStatCard title="Videos" value={formatBytes(storage?.videoBytes)} subtext={`${storage?.videoFiles || 0} videos`} />
        <AdminStatCard title="Voice Notes" value={formatBytes(storage?.voiceBytes)} subtext={`${storage?.voiceFiles || 0} recordings`} />
      </div>

      <div className={`${s.card} p-5 space-y-3 text-xs`}>
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-lg font-semibold">Backup History</h2>
          <span className={s.muted}>Provider: {storage?.provider || 'Detecting...'}</span>
        </div>
        {backups.length === 0 ? (
          <p className={s.muted}>No configuration snapshots created yet.</p>
        ) : (
          backups.map((b) => (
            <div key={b._id} className={`${s.subCard} p-3 flex flex-wrap items-center justify-between gap-2`}>
              <div>
                <p className="font-semibold font-mono">{b.backupName}</p>
                <p className={s.muted}>
                  {b.totalDocuments} docs · {formatBytes(b.sizeBytes)} · Created {new Date(b.createdAt).toLocaleString()}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <AdminBadge tone="green">{b.status}</AdminBadge>
                {hasPerm('backups:restore') && (
                  <button
                    type="button"
                    onClick={() => handleRestore(b._id, b.backupName)}
                    className="inline-flex items-center gap-1 rounded-full border border-inherit px-3 py-1 hover:bg-[#F6DCE5]/45"
                  >
                    <RotateCcw className="w-3 h-3" /> Restore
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

export function AdminSystemHealthPage() {
  const s = useAdminSurface();
  const [health, setHealth] = useState(null);

  useEffect(() => {
    api
      .get('/admin/system/health')
      .then((res) => setHealth(res.data.health))
      .catch(() => {});
  }, []);

  const toneFor = (st) => (st === 'operational' ? 'green' : st === 'warning' ? 'amber' : 'red');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold">System Health Monitoring</h1>
        <p className={`text-xs mt-0.5 ${s.muted}`}>
          Live status checks reported directly by backend services, MongoDB, storage, SMTP, and scheduled jobs.
        </p>
      </div>

      {health && (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            {[
              ['Backend Server', health.backend.status, `Uptime ${health.backend.uptimeSeconds}s · RSS ${health.memoryRssMb} MB`],
              ['MongoDB Database', health.database.status, `readyState=${health.database.readyState}`],
              ['Media Storage', health.mediaStorage.status, health.mediaStorage.provider],
              ['Email Service (SMTP)', health.emailService.status, health.emailService.detail],
              ['Dearly Guide AI', health.aiService.status, health.aiService.detail],
            ].map(([name, st, detail]) => (
              <div key={name} className={`${s.card} p-5 flex items-start justify-between gap-3`}>
                <div>
                  <p className={`font-medium ${s.muted}`}>{name}</p>
                  <p className="font-serif text-lg font-semibold mt-1 capitalize">{st}</p>
                  <p className={`text-[11px] mt-1 ${s.muted}`}>{detail}</p>
                </div>
                <AdminBadge tone={toneFor(st)}>{st}</AdminBadge>
              </div>
            ))}
          </div>

          <div className={`${s.card} p-5 space-y-2.5 text-xs`}>
            <h2 className="font-serif text-lg font-semibold flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#C98FA5]" /> Scheduled Background Jobs
            </h2>
            {(health.jobs || []).length === 0 ? (
              <p className={s.muted}>No background job runs logged yet.</p>
            ) : (
              health.jobs.map((j) => (
                <div key={j.jobName} className={`${s.subCard} p-3 flex items-center justify-between gap-2`}>
                  <div>
                    <p className="font-semibold">{j.jobName}</p>
                    <p className={s.muted}>
                      Last run: {j.lastRunAt ? new Date(j.lastRunAt).toLocaleString() : 'Never'} · Processed {j.processedCount}
                    </p>
                    {j.errorMessage && <p className="text-rose-700 mt-0.5">{j.errorMessage}</p>}
                  </div>
                  <AdminBadge tone={j.status === 'failed' ? 'red' : 'green'}>{j.status}</AdminBadge>
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}

export function AdminAuditLogsPage() {
  const s = useAdminSurface();
  const [logs, setLogs] = useState([]);
  const [security, setSecurity] = useState(null);
  const [actionFilter, setActionFilter] = useState('');
  const [outcome, setOutcome] = useState('all');

  useEffect(() => {
    const t = setTimeout(() => {
      api
        .get('/admin/audit-logs', { params: { action: actionFilter, outcome } })
        .then((res) => setLogs(res.data.logs || []))
        .catch(() => {});
    }, 180);
    return () => clearTimeout(t);
  }, [actionFilter, outcome]);

  useEffect(() => {
    api
      .get('/admin/security/summary')
      .then((res) => setSecurity(res.data.security))
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold">Audit Trail &amp; Security Monitoring</h1>
        <p className={`text-xs mt-0.5 ${s.muted}`}>
          Immutable record of administrative logins, permission denials, moderation decisions, and settings updates.
        </p>
      </div>

      {security && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <AdminStatCard title="Failed Admin Logins (7d)" value={security.failedAdminLogins7d} icon={Lock} />
          <AdminStatCard title="Access Denied Events (7d)" value={security.deniedRequests7d} />
          <AdminStatCard title="Suspended / Disabled Users" value={security.suspendedOrDisabledUsers} />
          <AdminStatCard title="Escalated Reports" value={security.escalatedReports} />
        </div>
      )}

      <div className={`${s.card} p-4 flex flex-wrap gap-3 text-xs`}>
        <input
          type="text"
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          placeholder="Filter by action (e.g. ADMIN_LOGIN, REPORT, STATUS)..."
          className={`${s.input} sm:max-w-xs`}
        />
        <select value={outcome} onChange={(e) => setOutcome(e.target.value)} className={`${s.input} w-auto`}>
          <option value="all">All Outcomes</option>
          <option value="success">Success</option>
          <option value="denied">Denied</option>
          <option value="failure">Failure</option>
        </select>
      </div>

      <div className={`${s.card} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className={`border-b border-inherit ${s.muted}`}>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-3">Admin</th>
                <th className="py-3 px-3">Action</th>
                <th className="py-3 px-3">Resource</th>
                <th className="py-3 px-3">Reason / Notes</th>
                <th className="py-3 px-4">Outcome</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l._id} className={s.tableRow}>
                  <td className={`py-2.5 px-4 whitespace-nowrap ${s.muted}`}>
                    {new Date(l.timestamp).toLocaleString()}
                  </td>
                  <td className="py-2.5 px-3">
                    @{l.adminUsername} <span className={s.muted}>({l.adminRole})</span>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px]">{l.action}</td>
                  <td className="py-2.5 px-3">{l.resourceType}</td>
                  <td className={`py-2.5 px-3 max-w-[260px] truncate ${s.muted}`}>{l.reason || '—'}</td>
                  <td className="py-2.5 px-4">
                    <AdminBadge tone={l.outcome === 'success' ? 'green' : l.outcome === 'denied' ? 'amber' : 'red'}>
                      {l.outcome}
                    </AdminBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function AdminProfilePage() {
  const s = useAdminSurface();
  const { adminUser, recentLoginLogs, activeSessions, dashboardTheme, toggleDashboardTheme, refreshAdmin } =
    useAdminAuth();

  const [name, setName] = useState(adminUser?.name || '');
  const [username, setUsername] = useState(adminUser?.username || '');
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [notice, setNotice] = useState('');

  const handleProfileSave = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.put('/admin/auth/profile', { name, username });
      setNotice(data.message);
      refreshAdmin();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Update failed.');
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.put('/admin/auth/password', pwForm);
      if (data.token) localStorage.setItem('dearly_token', data.token);
      setPwForm({ currentPassword: '', newPassword: '' });
      setNotice(data.message);
    } catch (err) {
      setNotice(err.response?.data?.message || 'Password update failed.');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold">Administrator Profile &amp; Security</h1>
        <p className={`text-xs mt-0.5 ${s.muted}`}>
          Manage your administrator identity, dashboard theme, password, and recent login sessions.
        </p>
      </div>

      {notice && <div className={`${s.subCard} px-4 py-2.5 text-xs`}>{notice}</div>}

      <div className={`${s.card} p-6 flex flex-wrap items-center justify-between gap-4`}>
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl overflow-hidden bg-[#E8B8C8] text-white flex items-center justify-center text-lg font-serif font-semibold">
            {adminUser?.avatarUrl ? (
              <img src={resolveMediaUrl(adminUser.avatarUrl)} alt={adminUser.name} className="w-full h-full object-cover" />
            ) : (
              (adminUser?.name || 'A')[0].toUpperCase()
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-serif text-xl font-semibold">{adminUser?.name}</h2>
              <AdminBadge tone="rose">
                <Shield className="w-3 h-3 mr-1" /> {ADMIN_ROLE_LABELS[adminUser?.role] || adminUser?.role}
              </AdminBadge>
            </div>
            <p className={`text-xs ${s.muted}`}>@{adminUser?.username} · {adminUser?.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={toggleDashboardTheme}
          className="rounded-full border border-inherit px-4 py-2 text-xs font-medium hover:bg-[#F6DCE5]/45"
        >
          Dashboard Theme: {dashboardTheme === 'dark' ? 'Dark' : 'Light'}
        </button>
      </div>

      <div className="grid md:grid-cols-2 gap-4 text-xs">
        <form onSubmit={handleProfileSave} className={`${s.card} p-5 space-y-3`}>
          <h3 className="font-serif text-lg font-semibold">Profile Details</h3>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Full Name" className={s.input} />
          <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username" className={s.input} />
          <button type="submit" className="inline-flex items-center gap-1.5 rounded-full bg-[#C98FA5] text-white px-4 py-2 font-medium">
            <Save className="w-3.5 h-3.5" /> Save Profile
          </button>
        </form>

        <form onSubmit={handlePasswordChange} className={`${s.card} p-5 space-y-3`}>
          <h3 className="font-serif text-lg font-semibold">Change Administrator Password</h3>
          <input
            type="password"
            required
            placeholder="Current Password"
            value={pwForm.currentPassword}
            onChange={(e) => setPwForm((p) => ({ ...p, currentPassword: e.target.value }))}
            className={s.input}
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="New Strong Password (8+ chars)"
            value={pwForm.newPassword}
            onChange={(e) => setPwForm((p) => ({ ...p, newPassword: e.target.value }))}
            className={s.input}
          />
          <button type="submit" className="rounded-full bg-[#C98FA5] text-white px-4 py-2 font-medium">
            Update Password
          </button>
        </form>
      </div>

      <div className="grid md:grid-cols-2 gap-4 text-xs">
        <div className={`${s.card} p-5 space-y-2`}>
          <h3 className="font-serif text-lg font-semibold">Active Sessions ({activeSessions.length})</h3>
          {activeSessions.map((sess, i) => (
            <div key={i} className={`${s.subCard} p-3`}>
              <p className="font-medium truncate">{sess.userAgent || 'Dearly Admin Browser'}</p>
              <p className={s.muted}>Issued {new Date(sess.createdAt).toLocaleString()}</p>
            </div>
          ))}
        </div>
        <div className={`${s.card} p-5 space-y-2`}>
          <h3 className="font-serif text-lg font-semibold">Recent Admin Login Activity</h3>
          {recentLoginLogs.map((log) => (
            <div key={log._id} className={`${s.subCard} p-3 flex justify-between`}>
              <span>{log.action}</span>
              <span className={s.muted}>{new Date(log.timestamp).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
