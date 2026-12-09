import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Check, Sparkles, UserMinus, Users, X } from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingState } from '../components/UI';

export default function ConnectionsPage() {
  const location = useLocation();
  const { showToast } = useToast();
  const initialTab = location.pathname.includes('following') ? 'following' : 'followers';

  const [tab, setTab] = useState(initialTab);
  const [followers, setFollowers] = useState([]);
  const [following, setFollowing] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [fRes, ingRes, reqRes] = await Promise.all([
        api.get('/social/users/me/followers'),
        api.get('/social/users/me/following'),
        api.get('/social/follow-requests'),
      ]);
      setFollowers(fRes.data.followers || []);
      setFollowing(ingRes.data.following || []);
      setRequests(reqRes.data.requests || []);
    } catch {
      showToast('Unable to load connections.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    setTab(location.pathname.includes('following') ? 'following' : 'followers');
  }, [location.pathname]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleRespond = async (followId, action) => {
    try {
      const { data } = await api.post(`/social/follow-requests/${followId}/respond`, { action });
      showToast(data.message);
      await loadAll();
    } catch {
      showToast('Action failed.', 'error');
    }
  };

  const handleRemoveFollower = async (followerId) => {
    try {
      await api.delete(`/social/followers/${followerId}`);
      showToast('Follower removed.');
      await loadAll();
    } catch {
      showToast('Unable to remove follower.', 'error');
    }
  };

  const handleUnfollow = async (userId) => {
    try {
      await api.delete(`/social/follow/${userId}`);
      showToast('Unfollowed.');
      await loadAll();
    } catch {
      showToast('Unable to unfollow.', 'error');
    }
  };

  if (loading) return <LoadingState label="Loading your Dearly circle..." />;

  const activeList = tab === 'followers' ? followers : following;

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa flex items-center gap-2">
            <Users className="w-7 h-7 text-dusty" /> Followers & Following
          </h1>
          <p className="text-sm text-muted">Manage your Dearly connections and private follow requests.</p>
        </div>
        <Link to="/app/discover" className="dearly-btn-primary text-xs">
          Discover People
        </Link>
      </div>

      {/* Pending Follow Requests */}
      {requests.length > 0 && (
        <section className="dearly-card p-5 space-y-3">
          <h2 className="font-serif text-xl text-cocoa">Pending Follow Requests ({requests.length})</h2>
          <div className="space-y-2.5">
            {requests.map((req) => (
              <div
                key={req._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-cream border border-roseSoft/40 p-3"
              >
                <div className="flex items-center gap-3">
                  {req.follower?.avatarUrl ? (
                    <img
                      src={resolveMediaUrl(req.follower.avatarUrl)}
                      alt={req.follower.name}
                      className="w-10 h-10 rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-blush flex items-center justify-center">
                      <Sparkles className="w-4 h-4 text-dusty" />
                    </div>
                  )}
                  <div>
                    <Link to={`/profile/${req.follower?.username}`} className="font-medium text-sm text-cocoa hover:underline">
                      {req.follower?.name}
                    </Link>
                    <p className="text-xs text-muted">@{req.follower?.username}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleRespond(req._id, 'accept')}
                    className="dearly-btn-primary py-1.5 px-3 text-xs"
                  >
                    <Check className="w-3.5 h-3.5" /> Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRespond(req._id, 'reject')}
                    className="dearly-btn-soft py-1.5 px-3 text-xs"
                  >
                    <X className="w-3.5 h-3.5" /> Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Tabs */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab('followers')}
          className={`px-4 py-2 rounded-full text-xs font-medium transition ${
            tab === 'followers' ? 'bg-blush text-cocoa shadow-sm' : 'dearly-btn-soft'
          }`}
        >
          Followers ({followers.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('following')}
          className={`px-4 py-2 rounded-full text-xs font-medium transition ${
            tab === 'following' ? 'bg-blush text-cocoa shadow-sm' : 'dearly-btn-soft'
          }`}
        >
          Following ({following.length})
        </button>
      </div>

      {activeList.length === 0 ? (
        <EmptyState
          title={tab === 'followers' ? 'No followers yet' : 'Not following anyone yet'}
          description="Discover other Dearly members to exchange letters, memories, and kind notes."
          action={
            <Link to="/app/discover" className="dearly-btn-soft text-xs">
              Explore Discover People
            </Link>
          }
        />
      ) : (
        <div className="grid sm:grid-cols-2 gap-3">
          {activeList.map((person) => (
            <div
              key={person._id}
              className="dearly-card p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                {person.avatarUrl ? (
                  <img
                    src={resolveMediaUrl(person.avatarUrl)}
                    alt={person.name}
                    className="w-11 h-11 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full bg-blush flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4 text-dusty" />
                  </div>
                )}
                <div className="min-w-0">
                  <Link to={`/profile/${person.username}`} className="font-serif text-base text-cocoa hover:underline block truncate">
                    {person.name}
                  </Link>
                  <p className="text-xs text-muted truncate">@{person.username}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => (tab === 'followers' ? handleRemoveFollower(person._id) : handleUnfollow(person._id))}
                className="dearly-btn-soft py-1.5 px-3 text-xs shrink-0"
              >
                <UserMinus className="w-3.5 h-3.5" /> {tab === 'followers' ? 'Remove' : 'Unfollow'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
