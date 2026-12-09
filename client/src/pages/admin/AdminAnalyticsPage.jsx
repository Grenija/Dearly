import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '../../services/api';
import { AdminStatCard, formatBytes, useAdminSurface } from '../../components/AdminUI';

export default function AdminAnalyticsPage() {
  const s = useAdminSurface();
  const [range, setRange] = useState('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [analytics, setAnalytics] = useState(null);
  const [stats, setStats] = useState(null);

  useEffect(() => {
    const params = range === 'custom' && customFrom ? { range, from: customFrom, to: customTo } : { range };
    Promise.all([
      api.get('/admin/dashboard/stats'),
      api.get('/admin/dashboard/analytics', { params }),
    ])
      .then(([st, an]) => {
        setStats(st.data.stats);
        setAnalytics(an.data);
      })
      .catch(() => {});
  }, [range, customFrom, customTo]);

  const handleExport = async (format) => {
    try {
      const params =
        range === 'custom' && customFrom
          ? { format, range, from: customFrom, to: customTo }
          : { format, range };
      const res = await api.get('/admin/dashboard/analytics/export', {
        params,
        responseType: format === 'csv' ? 'blob' : 'json',
      });
      const blob =
        format === 'csv'
          ? res.data
          : new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dearly-analytics-${range}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // ignore error silently
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold">Analytics &amp; Platform Reports</h1>
          <p className={`text-xs mt-0.5 ${s.muted}`}>
            Aggregated platform statistics &amp; exports (private diary text and messages are strictly excluded).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleExport('csv')}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#C98FA5] text-white px-4 py-2 text-xs font-medium hover:opacity-90"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => handleExport('json')}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E8B8C8] px-4 py-2 text-xs font-medium hover:bg-[#F6DCE5]/45"
          >
            <Download className="w-3.5 h-3.5" /> Export JSON
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {['7d', '30d', '3m', '6m', '12m', 'custom'].map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => setRange(opt)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium ${
              range === opt ? 'bg-[#C98FA5] text-white' : `${s.card}`
            }`}
          >
            {opt === 'custom' ? 'Custom Range' : opt.toUpperCase()}
          </button>
        ))}
        {range === 'custom' && (
          <div className="flex items-center gap-2 text-xs">
            <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className={`${s.input} w-auto`} />
            <span>to</span>
            <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className={`${s.input} w-auto`} />
          </div>
        )}
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminStatCard title="Verified Accounts" value={stats?.verifiedUsers} subtext={`${stats?.unverifiedUsers || 0} unverified`} />
        <AdminStatCard title="Suspended / Disabled" value={(stats?.suspendedUsers || 0) + (stats?.disabledUsers || 0)} />
        <AdminStatCard title="Public Content" value={stats?.totalPublicContent} subtext={`${stats?.totalLikes || 0} reactions`} />
        <AdminStatCard title="Guide Conversations" value={analytics?.guideStats?.conversationsInRange || 0} />
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <div className={`${s.card} p-5`}>
          <h2 className="font-serif text-lg font-semibold mb-3">User Growth &amp; Active Trend</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={analytics?.timeline || []}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="registrations" name="New Registrations" stroke="#C98FA5" strokeWidth={2} />
                <Line type="monotone" dataKey="activeUsers" name="Active Users" stroke="#7F9C8D" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={`${s.card} p-5`}>
          <h2 className="font-serif text-lg font-semibold mb-3">Content &amp; Report Trends</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.timeline || []}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="memories" name="Memories" fill="#C98FA5" radius={[4, 4, 0, 0]} />
                <Bar dataKey="comments" name="Comments" fill="#9B8DC2" radius={[4, 4, 0, 0]} />
                <Bar dataKey="reports" name="Reports" fill="#E07A7A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div className={`${s.card} p-5 space-y-2`}>
          <h2 className="font-serif text-lg font-semibold">Storage Consumption Breakdown</h2>
          {(analytics?.storageBreakdown || []).map((item) => (
            <div key={item.type} className={`${s.subCard} p-3 flex items-center justify-between text-xs`}>
              <span className="capitalize font-medium">{item.type} files ({item.count})</span>
              <span className="font-mono font-semibold">{formatBytes(item.bytes)}</span>
            </div>
          ))}
        </div>

        <div className={`${s.card} p-5 space-y-2`}>
          <h2 className="font-serif text-lg font-semibold">Email Delivery &amp; AI Feedback Summary</h2>
          <div className="space-y-2 text-xs">
            {(analytics?.emailStats || []).map((em) => (
              <div key={em._id} className={`${s.subCard} p-3 flex items-center justify-between`}>
                <span className="capitalize">Email deliveries ({em._id})</span>
                <span className="font-semibold">{em.count}</span>
              </div>
            ))}
            {(analytics?.guideStats?.feedback || []).map((fb) => (
              <div key={fb._id} className={`${s.subCard} p-3 flex items-center justify-between`}>
                <span className="capitalize">Dearly Guide feedback: {fb._id}</span>
                <span className="font-semibold">{fb.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
