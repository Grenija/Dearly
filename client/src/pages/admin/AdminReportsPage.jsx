import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Eye, ShieldAlert } from 'lucide-react';
import api from '../../services/api';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { AdminBadge, AdminModal, useAdminSurface } from '../../components/AdminUI';

const STATUS_TABS = ['all', 'pending', 'under_review', 'resolved', 'rejected', 'dismissed', 'escalated'];

export default function AdminReportsPage() {
  const s = useAdminSurface();
  const { hasPerm } = useAdminAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const status = searchParams.get('status') || 'all';
  const targetType = searchParams.get('targetType') || 'all';

  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [scopedContent, setScopedContent] = useState(null);
  const [decision, setDecision] = useState({ status: 'resolved', action: '', resolutionNote: '' });
  const [notice, setNotice] = useState('');

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/reports', { params: { status, targetType } });
      setReports(data.reports || []);
    } catch {
      setReports([]);
    } finally {
      setLoading(false);
    }
  }, [status, targetType]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const openReport = async (id) => {
    try {
      const { data } = await api.get(`/admin/reports/${id}`);
      setSelected(data.report);
      setScopedContent(data.scopedContent);
      setDecision({
        status: data.report.status === 'pending' ? 'under_review' : data.report.status,
        action: '',
        resolutionNote: data.report.resolutionNote || '',
      });
    } catch (err) {
      setNotice(err.response?.data?.message || 'Unable to inspect report.');
    }
  };

  const handleResolve = async (e) => {
    e.preventDefault();
    if (!selected) return;
    try {
      const { data } = await api.patch(`/admin/reports/${selected._id}`, decision);
      setNotice(data.message);
      setSelected(null);
      loadReports();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Permission denied or invalid moderation action.');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold">Report Management</h1>
        <p className={`text-xs mt-0.5 ${s.muted}`}>
          Review reported content and accounts through an audit-logged, narrowly scoped moderation workflow.
        </p>
      </div>

      {notice && (
        <div className={`${s.subCard} px-4 py-2.5 text-xs flex justify-between`}>
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        {STATUS_TABS.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setSearchParams({ ...(targetType !== 'all' ? { targetType } : {}), ...(st !== 'all' ? { status: st } : {}) })}
            className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
              status === st ? 'bg-[#C98FA5] text-white' : `${s.card}`
            }`}
          >
            {st.replace('_', ' ')}
          </button>
        ))}
      </div>

      <div className={`${s.card} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className={`border-b border-inherit ${s.muted}`}>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-3">Reporter</th>
                <th className="py-3 px-3">Reported User</th>
                <th className="py-3 px-3">Reason</th>
                <th className="py-3 px-3">Date</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Review</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className={`py-8 text-center ${s.muted}`}>
                    Loading reports...
                  </td>
                </tr>
              ) : reports.length === 0 ? (
                <tr>
                  <td colSpan={7} className={`py-8 text-center ${s.muted}`}>
                    No reports in this category.
                  </td>
                </tr>
              ) : (
                reports.map((r) => (
                  <tr key={r._id} className={s.tableRow}>
                    <td className="py-3 px-4 capitalize font-medium">{r.targetType}</td>
                    <td className="py-3 px-3">@{r.reporter?.username || 'member'}</td>
                    <td className="py-3 px-3">{r.targetUser ? `@${r.targetUser.username}` : '—'}</td>
                    <td className="py-3 px-3 max-w-[200px] truncate">{r.reason}</td>
                    <td className={`py-3 px-3 ${s.muted}`}>{new Date(r.createdAt).toLocaleDateString()}</td>
                    <td className="py-3 px-3">
                      <AdminBadge
                        tone={
                          r.status === 'pending'
                            ? 'amber'
                            : r.status === 'escalated'
                              ? 'red'
                              : r.status === 'resolved'
                                ? 'green'
                                : 'neutral'
                        }
                      >
                        {r.status}
                      </AdminBadge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openReport(r._id)}
                        className="inline-flex items-center gap-1 rounded-full border border-inherit px-3 py-1 hover:bg-[#F6DCE5]/45"
                      >
                        <Eye className="w-3.5 h-3.5" /> View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Report Inspection & Decision Modal */}
      <AdminModal open={Boolean(selected)} onClose={() => setSelected(null)} title="Review Community Report">
        {selected && (
          <form onSubmit={handleResolve} className="space-y-4 text-xs">
            <div className={`${s.subCard} p-3.5 space-y-1.5`}>
              <p>
                <strong>Report ID:</strong> <span className="font-mono">{selected._id}</span>
              </p>
              <p>
                <strong>Reason:</strong> {selected.reason}
              </p>
              {selected.details && (
                <p>
                  <strong>Details:</strong> {selected.details}
                </p>
              )}
            </div>

            {scopedContent && (
              <div className={`${s.subCard} p-3.5 space-y-1 border-l-4 border-l-[#C98FA5]`}>
                <p className="font-semibold flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-[#C98FA5]" />
                  Scoped Content Preview ({scopedContent.visibility || scopedContent.targetType})
                </p>
                {scopedContent.missing ? (
                  <p className={s.muted}>Target item has already been removed.</p>
                ) : (
                  <>
                    <p className="font-medium">{scopedContent.title}</p>
                    {scopedContent.snippet && <p className={s.muted}>{scopedContent.snippet}</p>}
                  </>
                )}
              </div>
            )}

            {hasPerm('reports:resolve', 'reports:escalate') && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-medium block mb-1">Update Status</label>
                    <select
                      value={decision.status}
                      onChange={(e) => setDecision((d) => ({ ...d, status: e.target.value }))}
                      className={s.input}
                    >
                      <option value="under_review">Under Review</option>
                      <option value="resolved">Resolved</option>
                      <option value="dismissed">Dismissed</option>
                      <option value="rejected">Rejected</option>
                      {hasPerm('reports:escalate') && <option value="escalated">Escalated</option>}
                    </select>
                  </div>
                  <div>
                    <label className="font-medium block mb-1">Moderation Action</label>
                    <select
                      value={decision.action}
                      onChange={(e) => setDecision((d) => ({ ...d, action: e.target.value }))}
                      className={s.input}
                    >
                      <option value="">Status update only</option>
                      <option value="hide_content">Hide Public Content</option>
                      <option value="remove_content">Remove Reported Content</option>
                      <option value="warn_user">Issue User Warning</option>
                      {hasPerm('users:suspend') && <option value="suspend_user">Suspend Reported User</option>}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="font-medium block mb-1">Resolution Note (Audit Logged)</label>
                  <textarea
                    rows={3}
                    value={decision.resolutionNote}
                    onChange={(e) => setDecision((d) => ({ ...d, resolutionNote: e.target.value }))}
                    placeholder="Document your moderation decision..."
                    className={s.input}
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setSelected(null)} className="rounded-full border border-inherit px-4 py-1.5">
                    Cancel
                  </button>
                  <button type="submit" className="rounded-full bg-[#C98FA5] text-white px-5 py-1.5 font-medium">
                    Save Decision
                  </button>
                </div>
              </>
            )}
          </form>
        )}
      </AdminModal>
    </div>
  );
}
