import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, Users } from 'lucide-react';
import api from '../../services/api';
import { AdminBadge, AdminStatCard, useAdminSurface } from '../../components/AdminUI';

export default function AdminCommunityPage() {
  const s = useAdminSurface();
  const [data, setData] = useState(null);

  useEffect(() => {
    api
      .get('/admin/community')
      .then((res) => setData(res.data))
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold">Community &amp; Abuse Monitoring</h1>
        <p className={`text-xs mt-0.5 ${s.muted}`}>
          Review follow activity, blocked relationships, and automated abuse-risk indicators for manual verification.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <AdminStatCard title="Active Follows" value={data?.metrics?.totalFollows} icon={Users} />
        <AdminStatCard title="Pending Requests" value={data?.metrics?.pendingFollowRequests} />
        <AdminStatCard title="Reactions" value={data?.metrics?.totalReactions} />
        <AdminStatCard title="Blocks Active" value={data?.metrics?.totalBlocks} />
        <AdminStatCard title="Flagged Signals" value={data?.metrics?.flaggedCount} icon={ShieldAlert} />
      </div>

      <div className={`${s.card} p-5 space-y-3`}>
        <h2 className="font-serif text-lg font-semibold">Flagged Activity for Moderator Review</h2>
        {(data?.flags || []).length === 0 ? (
          <p className={`text-xs ${s.muted}`}>No suspicious spam bursts or repeated abuse patterns detected right now.</p>
        ) : (
          <div className="space-y-2">
            {data.flags.map((f, idx) => (
              <div key={idx} className={`${s.subCard} p-3 flex items-center justify-between gap-3 text-xs`}>
                <div>
                  <div className="flex items-center gap-2">
                    <AdminBadge tone={f.severity === 'high' ? 'red' : f.severity === 'medium' ? 'amber' : 'blue'}>
                      {f.severity}
                    </AdminBadge>
                    <span className="font-semibold">{f.indicator}</span>
                  </div>
                  <p className={`mt-1 ${s.muted}`}>{f.detail}</p>
                </div>
                {f.userId && (
                  <Link to={`/admin/users/${f.userId}`} className="rounded-full bg-[#C98FA5] text-white px-3.5 py-1.5 font-medium shrink-0">
                    Inspect User
                  </Link>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <div className={`${s.card} p-5 space-y-3`}>
          <h2 className="font-serif text-lg font-semibold">Recent Account Reports</h2>
          {(data?.reportedAccounts || []).length === 0 ? (
            <p className={`text-xs ${s.muted}`}>No account-level reports recorded.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {data.reportedAccounts.map((r) => (
                <div key={r._id} className={`${s.subCard} p-3 flex items-center justify-between gap-2`}>
                  <div>
                    <p className="font-medium">@{r.targetUser?.username || 'member'} · {r.reason}</p>
                    <p className={s.muted}>{r.details || 'No extra details'}</p>
                  </div>
                  <AdminBadge tone={r.status === 'pending' ? 'amber' : 'neutral'}>{r.status}</AdminBadge>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={`${s.card} p-5 space-y-3`}>
          <h2 className="font-serif text-lg font-semibold">Recent User Blocks</h2>
          {(data?.recentBlocks || []).length === 0 ? (
            <p className={`text-xs ${s.muted}`}>No block relationships recorded.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {data.recentBlocks.map((b) => (
                <div key={b._id} className={`${s.subCard} p-3 flex items-center justify-between gap-2`}>
                  <span>
                    <strong>@{b.blocker?.username}</strong> blocked <strong>@{b.blocked?.username}</strong>
                  </span>
                  <span className={s.muted}>{new Date(b.createdAt).toLocaleDateString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
