import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Ban, Flag, Globe, Lock, Shield, UserCheck } from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LoadingState } from '../components/UI';

export default function PrivacySettingsPage() {
  const { refreshUser } = useAuth();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [accountPrivacy, setAccountPrivacy] = useState('public');
  const [birthdayVisibility, setBirthdayVisibility] = useState('only_me');
  const [defaultVisibility, setDefaultVisibility] = useState('private');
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

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/privacy/account', {
        accountPrivacy,
        birthdayVisibility,
        defaultVisibility,
      });
      await refreshUser();
      showToast('Privacy & safety settings saved ♡');
    } catch (err) {
      showToast(err.response?.data?.message || 'Unable to save privacy settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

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

      <form onSubmit={handleSave} className="dearly-card p-6 space-y-5">
        <h2 className="font-serif text-xl text-cocoa">Account Visibility</h2>

        <div className="grid sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => setAccountPrivacy('public')}
            className={`text-left rounded-2xl border p-4 space-y-1.5 transition ${
              accountPrivacy === 'public' ? 'border-dusty bg-blush/35 ring-1 ring-dusty' : 'border-roseSoft/45 bg-cream'
            }`}
          >
            <p className="font-medium text-sm text-cocoa flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-dusty" /> Public Account
            </p>
            <p className="text-xs text-muted">
              Anyone can view your profile & items you explicitly set to Public. Private & Only Me items stay hidden.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setAccountPrivacy('private')}
            className={`text-left rounded-2xl border p-4 space-y-1.5 transition ${
              accountPrivacy === 'private' ? 'border-dusty bg-blush/35 ring-1 ring-dusty' : 'border-roseSoft/45 bg-cream'
            }`}
          >
            <p className="font-medium text-sm text-cocoa flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-dusty" /> Private Account
            </p>
            <p className="text-xs text-muted">
              Only approved followers can view your profile & shared sections. New followers require approval.
            </p>
          </button>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-muted block mb-1">Birthday Visibility (private by default)</label>
            <select
              value={birthdayVisibility}
              onChange={(e) => setBirthdayVisibility(e.target.value)}
              className="dearly-input text-xs"
            >
              <option value="only_me">Only Me (Completely Private)</option>
              <option value="followers">Approved Followers</option>
              <option value="public">Public Visitors</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-muted block mb-1">Default New Memory Visibility</label>
            <select
              value={defaultVisibility}
              onChange={(e) => setDefaultVisibility(e.target.value)}
              className="dearly-input text-xs"
            >
              <option value="private">Only Me (Recommended)</option>
              <option value="public">Public</option>
            </select>
          </div>
        </div>

        <button type="submit" disabled={saving} className="dearly-btn-primary text-xs">
          {saving ? 'Saving...' : 'Save Privacy Settings'}
        </button>
      </form>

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
