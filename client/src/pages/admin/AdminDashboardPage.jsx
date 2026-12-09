import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Bot,
  Database,
  Flag,
  Heart,
  Image as ImageIcon,
  MessageSquare,
  Sparkles,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '../../services/api';
import { AdminBadge, AdminStatCard, formatBytes, useAdminSurface } from '../../components/AdminUI';

const PIE_COLORS = ['#C98FA5', '#7F9C8D', '#9B8DC2', '#D4A88B'];

export default function AdminDashboardPage() {
  const s = useAdminSurface();
  const [range, setRange] = useState('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  const [stats, setStats] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const params = range === 'custom' && customFrom ? { range, from: customFrom, to: customTo } : { range };
    Promise.all([
      api.get('/admin/dashboard/stats'),
      api.get('/admin/dashboard/analytics', { params }),
      api.get('/admin/dashboard/activity'),
    ])
      .then(([stRes, anRes, actRes]) => {
        if (!active) return;
        setStats(stRes.data.stats);
        setAnalytics(anRes.data);
        setActivity(actRes.data.activity || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [range, customFrom, customTo]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold">Platform Overview</h1>
          <p className={`text-xs mt-0.5 ${s.muted}`}>
            Live database metrics across Dearly members, public content, media storage, and moderation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {['7d', '30d', '3m', '6m', '12m', 'custom'].map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setRange(opt)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                range === opt
                  ? 'bg-[#C98FA5] text-white'
                  : s.isDark
                    ? 'bg-[#241C2B] text-[#E7DCE1] hover:bg-[#322634]'
                    : 'bg-white border border-[#EADCE2] text-[#4A3A40] hover:bg-[#F6DCE5]/45'
              }`}
            >
              {opt === 'custom' ? 'Custom' : opt.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {range === 'custom' && (
        <div className={`${s.card} p-3 flex flex-wrap items-center gap-3 text-xs`}>
          <span>Custom range:</span>
          <input
            type="date"
            value={customFrom}
            onChange={(e) => setCustomFrom(e.target.value)}
            className={`${s.input} w-auto`}
          />
          <span>to</span>
          <input
            type="date"
            value={customTo}
            onChange={(e) => setCustomTo(e.target.value)}
            className={`${s.input} w-auto`}
          />
        </div>
      )}

      {/* Primary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminStatCard
          title="Total Registered Users"
          value={stats?.totalUsers}
          subtext={`+${stats?.newToday || 0} today · +${stats?.newWeek || 0} week · +${stats?.newMonth || 0} month`}
          icon={Users}
        />
        <AdminStatCard
          title="Active vs Suspended"
          value={stats?.activeUsers}
          subtext={`${stats?.suspendedUsers || 0} suspended · ${stats?.disabledUsers || 0} disabled`}
          icon={UserCheck}
        />
        <AdminStatCard
          title="Public Memories & Posts"
          value={stats?.totalPublicContent}
          subtext={`${stats?.publicMemories || 0} memories · ${stats?.publicPosts || 0} journals`}
          icon={Sparkles}
        />
        <AdminStatCard
          title="Reports Awaiting Review"
          value={stats?.pendingReports}
          subtext={`${stats?.totalComments || 0} comments · ${stats?.totalLikes || 0} reactions`}
          icon={Flag}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <AdminStatCard
          title="Uploaded Media Files"
          value={stats?.totalUploadedMedia}
          subtext={
            analytics?.storageBreakdown
              ? `Total ${formatBytes(analytics.storageBreakdown.reduce((acc, x) => acc + (x.bytes || 0), 0))}`
              : 'Live file count'
          }
          icon={ImageIcon}
        />
        <AdminStatCard
          title="Dearly Guide Conversations"
          value={stats?.totalGuideConversations}
          subtext={`${analytics?.guideStats?.conversationsInRange || 0} in selected period`}
          icon={Bot}
        />
        <AdminStatCard
          title="Verified Emails"
          value={stats?.verifiedUsers}
          subtext={`${stats?.unverifiedUsers || 0} pending verification`}
          icon={Heart}
        />
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-3 gap-4">
        <div className={`${s.card} p-5 lg:col-span-2`}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-serif text-lg font-semibold">Growth &amp; Content Activity</h2>
            <Link to="/admin/analytics" className="text-xs text-[#C98FA5] hover:underline">
              Full Analytics →
            </Link>
          </div>
          {loading || !analytics?.timeline?.length ? (
            <div className={`h-64 flex items-center justify-center text-xs ${s.muted}`}>
              {loading ? 'Loading chart...' : 'No timestamped events inside this window yet.'}
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analytics.timeline}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="registrations" name="New Users" stroke="#C98FA5" fill="#F6DCE5" />
                  <Area type="monotone" dataKey="memories" name="Memories" stroke="#7F9C8D" fill="#DDE8DA" />
                  <Area type="monotone" dataKey="activeUsers" name="Active Users" stroke="#9B8DC2" fill="#E9E1F5" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className={`${s.card} p-5`}>
          <h2 className="font-serif text-lg font-semibold mb-3">Account Privacy Distribution</h2>
          {analytics?.accountPrivacyDistribution?.length ? (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={analytics.accountPrivacyDistribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={74}
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {analytics.accountPrivacyDistribution.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className={`h-56 flex items-center justify-center text-xs ${s.muted}`}>No user data yet</div>
          )}
        </div>
      </div>

      {/* Bottom Row: Media Storage Chart & Recent Platform Activity */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className={`${s.card} p-5`}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-serif text-lg font-semibold">Media Storage by Type</h2>
            <Link to="/admin/storage" className="text-xs text-[#C98FA5] hover:underline">
              Storage &amp; Backups →
            </Link>
          </div>
          {analytics?.storageBreakdown?.length ? (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.storageBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="type" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Files" fill="#C98FA5" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className={`h-56 flex items-center justify-center text-xs ${s.muted}`}>
              <Database className="w-4 h-4 mr-2" /> No media uploaded yet
            </div>
          )}
        </div>

        <div className={`${s.card} p-5`}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-serif text-lg font-semibold flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#C98FA5]" /> Recent Platform Activity
            </h2>
            <Link to="/admin/audit-logs" className="text-xs text-[#C98FA5] hover:underline">
              Audit Logs →
            </Link>
          </div>
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {activity.length === 0 ? (
              <p className={`text-xs ${s.muted}`}>No recent non-private events recorded.</p>
            ) : (
              activity.map((ev) => (
                <div key={ev.id} className={`${s.subCard} p-3 flex items-start justify-between gap-2 text-xs`}>
                  <div className="min-w-0">
                    <p className="font-medium truncate">{ev.title}</p>
                    <p className={`text-[11px] truncate ${s.muted}`}>{ev.subtitle}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <AdminBadge tone={ev.outcome === 'denied' || ev.outcome === 'failure' ? 'red' : ev.kind === 'report' ? 'amber' : 'rose'}>
                      {ev.kind}
                    </AdminBadge>
                    <p className={`text-[10px] mt-1 ${s.muted}`}>
                      {new Date(ev.timestamp).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
