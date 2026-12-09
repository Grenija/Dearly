import { useCallback, useEffect, useState } from 'react';
import { Bell, MailCheck, Megaphone, Plus, RefreshCw, Trash2 } from 'lucide-react';
import api from '../../services/api';
import { AdminBadge, AdminStatCard, useAdminSurface } from '../../components/AdminUI';

export function AdminAnnouncementsPage() {
  const s = useAdminSurface();
  const [announcements, setAnnouncements] = useState([]);
  const [form, setForm] = useState({
    title: '',
    message: '',
    category: 'feature',
    targetAudience: 'all',
    showBanner: true,
    expiryDate: '',
  });
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/announcements');
      setAnnouncements(data.announcements || []);
    } catch {
      setAnnouncements([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/admin/announcements', form);
      setNotice(data.message);
      setForm({ title: '', message: '', category: 'feature', targetAudience: 'all', showBanner: true, expiryDate: '' });
      load();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Unable to create announcement.');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this announcement?')) return;
    await api.delete(`/admin/announcements/${id}`);
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold">Platform Announcements</h1>
        <p className={`text-xs mt-0.5 ${s.muted}`}>
          Create, schedule, and expire feature notices, maintenance banners, or community updates.
        </p>
      </div>

      {notice && <div className={`${s.subCard} px-4 py-2.5 text-xs`}>{notice}</div>}

      <form onSubmit={handleCreate} className={`${s.card} p-5 space-y-3 text-xs`}>
        <h2 className="font-serif text-lg font-semibold flex items-center gap-2">
          <Megaphone className="w-4 h-4 text-[#C98FA5]" /> New Announcement
        </h2>
        <div className="grid sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            placeholder="Title"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            className={s.input}
          />
          <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className={s.input}>
            <option value="feature">Feature Update</option>
            <option value="maintenance">Maintenance Notice</option>
            <option value="security">Security Update</option>
            <option value="guidelines">Community Guidelines</option>
            <option value="general">General</option>
          </select>
          <select value={form.targetAudience} onChange={(e) => setForm((f) => ({ ...f, targetAudience: e.target.value }))} className={s.input}>
            <option value="all">All Users</option>
            <option value="verified">Verified Users Only</option>
            <option value="new_users">Recent Users</option>
            <option value="admins">Administrators Only</option>
          </select>
        </div>
        <textarea
          rows={2}
          required
          placeholder="Announcement message..."
          value={form.message}
          onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
          className={s.input}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.showBanner}
                onChange={(e) => setForm((f) => ({ ...f, showBanner: e.target.checked }))}
              />
              Show as top banner
            </label>
            <input
              type="date"
              value={form.expiryDate}
              onChange={(e) => setForm((f) => ({ ...f, expiryDate: e.target.value }))}
              className={`${s.input} w-auto`}
              title="Optional expiry date"
            />
          </div>
          <button type="submit" className="inline-flex items-center gap-1 rounded-full bg-[#C98FA5] text-white px-4 py-2 font-medium">
            <Plus className="w-3.5 h-3.5" /> Publish Announcement
          </button>
        </div>
      </form>

      <div className="space-y-2.5">
        {announcements.map((a) => (
          <div key={a._id} className={`${s.card} p-4 flex items-start justify-between gap-3 text-xs`}>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-sm">{a.title}</span>
                <AdminBadge tone="rose">{a.category}</AdminBadge>
                <AdminBadge tone="neutral">{a.targetAudience}</AdminBadge>
                <AdminBadge tone={a.status === 'active' ? 'green' : 'amber'}>{a.status}</AdminBadge>
              </div>
              <p className={s.muted}>{a.message}</p>
            </div>
            <button type="button" onClick={() => handleDelete(a._id)} className="p-1.5 rounded-lg text-rose-700 hover:bg-rose-50">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminNotificationsPage() {
  const s = useAdminSurface();
  const [batches, setBatches] = useState([]);
  const [form, setForm] = useState({ title: '', message: '', category: 'general', targetAudience: 'all' });
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/notifications');
      setBatches(data.notifications || []);
    } catch {
      setBatches([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSend = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/admin/notifications', form);
      setNotice(data.message);
      setForm({ title: '', message: '', category: 'general', targetAudience: 'all' });
      load();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Dispatch failed.');
    }
  };

  const handleRetry = async (id) => {
    const { data } = await api.post(`/admin/notifications/${id}/retry`);
    setNotice(data.message);
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold">System Notification Broadcasts</h1>
        <p className={`text-xs mt-0.5 ${s.muted}`}>
          Send official Dearly notices to selected audiences cleanly without impersonating any member.
        </p>
      </div>

      {notice && <div className={`${s.subCard} px-4 py-2.5 text-xs`}>{notice}</div>}

      <form onSubmit={handleSend} className={`${s.card} p-5 space-y-3 text-xs`}>
        <h2 className="font-serif text-lg font-semibold flex items-center gap-2">
          <Bell className="w-4 h-4 text-[#C98FA5]" /> Dispatch Platform Notification
        </h2>
        <div className="grid sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            placeholder="Notification title"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            className={s.input}
          />
          <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className={s.input}>
            <option value="general">General Announcement</option>
            <option value="feature">Feature Update</option>
            <option value="maintenance">Maintenance Notice</option>
            <option value="security">Security Notification</option>
            <option value="account">Account Notice</option>
          </select>
          <select value={form.targetAudience} onChange={(e) => setForm((f) => ({ ...f, targetAudience: e.target.value }))} className={s.input}>
            <option value="all">All Active Members</option>
            <option value="verified">Verified Members</option>
            <option value="new_users">New Members (14d)</option>
            <option value="admins">Administrators Only</option>
          </select>
        </div>
        <textarea
          rows={2}
          required
          placeholder="Message body..."
          value={form.message}
          onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
          className={s.input}
        />
        <button type="submit" className="rounded-full bg-[#C98FA5] text-white px-5 py-2 font-medium">
          Send System Notification
        </button>
      </form>

      <div className={`${s.card} p-5 space-y-2.5 text-xs`}>
        <h2 className="font-serif text-lg font-semibold">Recent Delivery Batches</h2>
        {batches.map((b) => (
          <div key={b._id} className={`${s.subCard} p-3 flex flex-wrap items-center justify-between gap-2`}>
            <div>
              <p className="font-semibold">{b.title}</p>
              <p className={s.muted}>
                Category: {b.category} · Target: {b.targetAudience} · Delivered {b.deliveredCount}/{b.totalTargeted}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <AdminBadge tone={b.status === 'sent' ? 'green' : 'amber'}>{b.status}</AdminBadge>
              <button
                type="button"
                onClick={() => handleRetry(b._id)}
                className="inline-flex items-center gap-1 rounded-full border border-inherit px-2.5 py-1 hover:bg-[#F6DCE5]/45"
              >
                <RefreshCw className="w-3 h-3" /> Retry
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminEmailsPage() {
  const s = useAdminSurface();
  const [data, setData] = useState(null);

  useEffect(() => {
    api
      .get('/admin/emails')
      .then((res) => setData(res.data))
      .catch(() => {});
  }, []);

  const sentCount = (data?.summary || []).filter((x) => x._id.status === 'sent').reduce((a, b) => a + b.count, 0);
  const failedCount = (data?.summary || []).filter((x) => x._id.status === 'failed').reduce((a, b) => a + b.count, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold">Email &amp; Verification Monitoring</h1>
        <p className={`text-xs mt-0.5 ${s.muted}`}>
          SMTP diagnostics and delivery logs (verification codes, reset tokens, and SMTP passwords are never exposed).
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <AdminStatCard
          title="SMTP Configuration"
          value={data?.smtp?.configured ? 'Configured' : 'Not Configured'}
          subtext={`Host: ${data?.smtp?.host || 'none'} · Port ${data?.smtp?.port || 587}`}
          icon={MailCheck}
        />
        <AdminStatCard title="Emails Accepted / Sent" value={sentCount} />
        <AdminStatCard title="Failed Deliveries" value={failedCount} />
      </div>

      <div className={`${s.card} overflow-hidden`}>
        <div className="p-4 border-b border-inherit">
          <h2 className="font-serif text-lg font-semibold">Recent System Email Events</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className={`border-b border-inherit ${s.muted}`}>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-3">Recipient (Masked)</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Diagnostics</th>
                <th className="py-3 px-4">Time</th>
              </tr>
            </thead>
            <tbody>
              {(data?.logs || []).map((l) => (
                <tr key={l._id} className={s.tableRow}>
                  <td className="py-2.5 px-4 capitalize font-medium">{l.type}</td>
                  <td className="py-2.5 px-3 font-mono">{l.recipientMasked}</td>
                  <td className="py-2.5 px-3">
                    <AdminBadge tone={l.status === 'sent' ? 'green' : 'red'}>{l.status}</AdminBadge>
                  </td>
                  <td className={`py-2.5 px-3 ${s.muted}`}>{l.errorCode || l.provider}</td>
                  <td className={`py-2.5 px-4 ${s.muted}`}>{new Date(l.createdAt).toLocaleString()}</td>
                </tr>
              ))}
              {(!data?.logs || data.logs.length === 0) && (
                <tr>
                  <td colSpan={5} className={`py-8 text-center ${s.muted}`}>
                    No email delivery events recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
