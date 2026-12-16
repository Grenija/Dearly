import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Ban, Flag, Globe, Lock, Shield, UserCheck } from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LoadingState } from '../components/UI';

export default function PrivacySettingsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [accountPrivacy, setAccountPrivacy] = useState(user?.accountPrivacy || 'public');
  const [birthdayVisibility, setBirthdayVisibility] = useState(user?.birthdayVisibility || 'only_me');
  const [defaultVisibility, setDefaultVisibility] = useState(user?.preferences?.defaultVisibility || 'private');
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [reports, setReports] = useState([]);
  const [isAdmin, setIsAdmin] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/privacy/overview');
      setAccountPrivacy(data.accountPrivacy || 'public');
      setBirthdayVisibility(data.birthdayVisibility || 'only_me');
      setDefaultVisibility(data.defaultVisibility || 'private');
      setBlockedUsers(data.blockedUsers || []);
      setReports(data.reports || []);
      setIsAdmin(Boolean(data.isAdmin));
    } catch {
      showToast('Unable to load privacy settings.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleUnblock = async (userId) => {
    try {
      await api.delete(`/social/block/${userId}`);
      showToast('User unblocked.');
      loadOverview();
    } catch {
      showToast('Unable to unblock user.', 'error');
    }
  };

  const handleModerateReport = async (reportId, status, suspendTargetUser = false) => {
    try {
      await api.patch(`/social/reports/${reportId}`, { status, suspendTargetUser });
      showToast('Report status updated.');
      loadOverview();
    } catch {
      showToast('Could not update report.', 'error');
    }
  };

  if (loading) return <LoadingState label="Loading privacy sanctuary..." />;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-serif text-3xl text-cocoa flex items-center gap-2">
          <Shield className="w-7 h-7 text-dusty" /> Privacy & Safety
        </h1>
        <p className="text-sm text-muted">
          Dearly is private by default. Control who can follow you, view shared memories, or contact you.
        </p>
      </div>

      <div className="dearly-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-xl text-cocoa">Central Privacy Controls</h2>
            <p className="text-xs text-muted">
              Account discoverability and default memory visibility are managed in Account Setting; individual section visibility lives in Profile Setting.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href="/app/settings" className="dearly-btn-primary text-xs">
              Open Account Setting
            </a>
            <a href="/app/profile/customise" className="dearly-btn-soft text-xs">
              Open Profile Setting
            </a>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-2xl border border-roseSoft/45 bg-cream p-3.5">
            <p className="text-muted">Account Discoverability</p>
            <p className="font-medium text-cocoa mt-0.5 capitalize flex items-center gap-1.5">
              {accountPrivacy === 'private' ? <Lock className="w-3.5 h-3.5 text-dusty" /> : <Globe className="w-3.5 h-3.5 text-dusty" />}
              {accountPrivacy === 'private' ? 'Private Account' : 'Public Account'}
            </p>
          </div>
          <div className="rounded-2xl border border-roseSoft/45 bg-cream p-3.5">
            <p className="text-muted">Birthday Visibility</p>
            <p className="font-medium text-cocoa mt-0.5">
              {birthdayVisibility === 'public' ? 'Public' : birthdayVisibility === 'followers' ? 'Followers' : 'Only Me'}
            </p>
          </div>
          <div className="rounded-2xl border border-roseSoft/45 bg-cream p-3.5">
            <p className="text-muted">Default New Memory Visibility</p>
            <p className="font-medium text-cocoa mt-0.5">
              {defaultVisibility === 'public' ? 'Public' : 'Only Me'}
            </p>
          </div>
        </div>
      </div>

      {/* Blocked Users */}
      <section className="dearly-card p-6 space-y-3">
        <h2 className="font-serif text-xl text-cocoa flex items-center gap-2">
          <Ban className="w-5 h-5 text-dusty" /> Blocked Accounts ({blockedUsers.length})
        </h2>
        <p className="text-xs text-muted">
          Blocked users cannot view your profile, interact with your memories, follow you, or send letters/capsules.
        </p>
        {blockedUsers.length === 0 ? (
          <p className="text-xs italic text-muted">You have not blocked anyone.</p>
        ) : (
          <div className="space-y-2">
            {blockedUsers.map((b) => (
              <div
                key={b._id}
                className="flex items-center justify-between rounded-2xl bg-cream border border-roseSoft/40 p-3"
              >
                <div className="flex items-center gap-3">
                  {b.blocked?.avatarUrl && (
                    <img
                      src={resolveMediaUrl(b.blocked.avatarUrl)}
                      alt={b.blocked.name}
                      className="w-9 h-9 rounded-full object-cover"
                    />
                  )}
                  <div>
                    <p className="text-sm font-medium text-cocoa">{b.blocked?.name}</p>
                    <p className="text-xs text-muted">@{b.blocked?.username}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleUnblock(b.blocked?._id)}
                  className="dearly-btn-soft py-1 px-3 text-xs"
                >
                  <UserCheck className="w-3.5 h-3.5" /> Unblock
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Reports */}
      <section className="dearly-card p-6 space-y-3">
        <h2 className="font-serif text-xl text-cocoa flex items-center gap-2">
          <Flag className="w-5 h-5 text-dusty" /> {isAdmin ? 'Moderation Reports Queue' : 'My Submitted Reports'}
        </h2>
        {reports.length === 0 ? (
          <p className="text-xs italic text-muted">No safety reports on record.</p>
        ) : (
          <div className="space-y-2">
            {reports.map((rep) => (
              <div key={rep._id} className="rounded-2xl bg-cream border border-roseSoft/40 p-3 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-cocoa capitalize">
                    {rep.targetType} · {rep.reason}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-blush/50 capitalize">{rep.status}</span>
                </div>
                <p className="text-muted">Submitted {format(new Date(rep.createdAt), 'MMM d, yyyy')}</p>
                {isAdmin && rep.status === 'pending' && (
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleModerateReport(rep._id, 'resolved', false)}
                      className="dearly-btn-soft py-1 px-2.5 text-[11px]"
                    >
                      Mark Resolved
                    </button>
                    <button
                      type="button"
                      onClick={() => handleModerateReport(rep._id, 'resolved', true)}
                      className="dearly-btn-soft py-1 px-2.5 text-[11px] text-rose-600"
                    >
                      Suspend Account
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
