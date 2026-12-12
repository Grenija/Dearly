import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Compass, Globe, Lock, Search, Sparkles, UserCheck, UserPlus, Users } from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingState } from '../components/UI';
import SocialInteractionBar from '../components/SocialInteractionBar';

export default function DiscoverPeoplePage() {
  const { user } = useAuth();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const { showToast } = useToast();

  const initialTab = params.get('tab') === 'public' ? 'public' : 'people';
  const [tab, setTab] = useState(initialTab);
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [publicItems, setPublicItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');

  useEffect(() => {
    setTab(params.get('tab') === 'public' ? 'public' : 'people');
  }, [params]);

  const loadPeople = useCallback(
    async (q = '') => {
      setLoading(true);
      try {
        const [peopleRes, exploreRes] = await Promise.all([
          api.get(`/social/discover${q ? `?q=${encodeURIComponent(q)}` : ''}`),
          api.get('/social/explore'),
        ]);
        setUsers(peopleRes.data.users || []);
        setPublicItems(exploreRes.data.items || []);
      } catch {
        showToast('Unable to load Dearly community members.', 'error');
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    loadPeople();
  }, [loadPeople]);

  const handleFollowToggle = async (person) => {
    if (!user) {
      showToast('Sign in to follow people on Dearly ♡', 'info');
      return;
    }
    setBusyId(person._id);
    try {
      if (person.followStatus === 'accepted' || person.followStatus === 'pending') {
        await api.delete(`/social/follow/${person._id}`);
        showToast(person.followStatus === 'pending' ? 'Request cancelled.' : `Unfollowed @${person.username}.`);
      } else {
        const { data } = await api.post(`/social/follow/${person._id}`);
        showToast(data.message);
      }
      await loadPeople(query);
    } catch (err) {
      showToast(err.response?.data?.message || 'Unable to update follow status.', 'error');
    } finally {
      setBusyId('');
    }
  };

  const isStandalonePublic = !location.pathname.startsWith('/app');

  return (
    <div className={`space-y-6 max-w-5xl ${isStandalonePublic ? 'mx-auto px-4 py-8' : ''}`}>
      {isStandalonePublic && (
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-roseSoft/30">
          <Link to="/" className="font-serif text-2xl text-cocoa flex items-center gap-1.5">
            Dearly <span className="text-dusty">♡</span>
          </Link>
          <div className="flex items-center gap-2">
            {user ? (
              <Link to="/app" className="dearly-btn-primary text-xs py-1.5 px-4">
                Back to Sanctuary
              </Link>
            ) : (
              <>
                <Link to="/login" className="dearly-btn-soft text-xs py-1.5 px-4">
                  Sign In
                </Link>
                <Link to="/register" className="dearly-btn-primary text-xs py-1.5 px-4">
                  Sign Up with Google
                </Link>
              </>
            )}
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-cocoa flex items-center gap-2">
            <Compass className="w-7 h-7 text-dusty" /> Discover Dearly
          </h1>
          <p className="text-sm text-muted">
            Find friends on Dearly, explore public memories, and exchange thoughtful letters & capsules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setParams({})}
            className={`px-4 py-2 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition ${
              tab === 'people' ? 'bg-blush text-cocoa shadow-sm' : 'dearly-btn-soft'
            }`}
          >
            <Users className="w-3.5 h-3.5" /> People & Suggestions
          </button>
          <button
            type="button"
            onClick={() => setParams({ tab: 'public' })}
            className={`px-4 py-2 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition ${
              tab === 'public' ? 'bg-blush text-cocoa shadow-sm' : 'dearly-btn-soft'
            }`}
          >
            <Globe className="w-3.5 h-3.5" /> Public Memories
          </button>
        </div>
      </div>

      {tab === 'people' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadPeople(query);
          }}
          className="flex gap-2 w-full sm:w-auto max-w-md"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name or @username..."
              className="dearly-input pl-10"
            />
          </div>
          <button type="submit" className="dearly-btn-soft">
            Search
          </button>
        </form>
      )}

      {loading ? (
        <LoadingState label="Discovering Dearly community..." />
      ) : tab === 'public' ? (
        publicItems.length === 0 ? (
          <EmptyState
            title="No public memories shared yet"
            description="Only memories explicitly set to Public from public accounts appear here."
          />
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {publicItems.map((item) => (
              <div key={`${item.itemType}-${item._id}`} className="dearly-card p-4 flex flex-col justify-between gap-3">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <Link
                      to={`/profile/${item.owner?.username}`}
                      className="font-medium text-cocoa hover:text-dusty inline-flex items-center gap-2"
                    >
                      {item.owner?.avatarUrl ? (
                        <img
                          src={resolveMediaUrl(item.owner.avatarUrl)}
                          alt={item.owner.name}
                          className="w-6 h-6 rounded-full object-cover"
                        />
                      ) : (
                        <span className="w-6 h-6 rounded-full bg-blush flex items-center justify-center text-[10px]">
                          {item.owner?.name?.charAt(0) || 'D'}
                        </span>
                      )}
                      @{item.owner?.username}
                    </Link>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-blush/50 capitalize text-cocoa">
                      {item.itemType}
                    </span>
                  </div>

                  {item.mediaUrl && (
                    item.mediaType === 'video' ? (
                      <video src={resolveMediaUrl(item.mediaUrl)} controls className="w-full h-44 object-cover rounded-xl" />
                    ) : (
                      <img
                        src={resolveMediaUrl(item.mediaUrl)}
                        alt={item.title}
                        className="w-full h-44 object-cover rounded-xl"
                      />
                    )
                  )}

                  <div>
                    <h3 className="font-serif text-lg text-cocoa">{item.title}</h3>
                    {item.subtitle && <p className="text-xs text-muted line-clamp-2">{item.subtitle}</p>}
                  </div>
                </div>

                <SocialInteractionBar
                  targetType={item.itemType}
                  targetId={item._id}
                  ownerId={item.owner?._id}
                  compact
                />
              </div>
            ))}
          </div>
        )
      ) : users.length === 0 ? (
        <EmptyState
          title="No Dearly profiles matched"
          description="Try searching a different display name or username."
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {users.map((u) => (
            <div key={u._id} className="dearly-card p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  {u.avatarUrl ? (
                    <img
                      src={resolveMediaUrl(u.avatarUrl)}
                      alt={u.name}
                      className="w-12 h-12 rounded-full object-cover border border-roseSoft/50 shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-blush/60 flex items-center justify-center shrink-0">
                      <Sparkles className="w-5 h-5 text-dusty" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="font-serif text-lg text-cocoa truncate">{u.name}</p>
                      {u.accountPrivacy === 'private' && <Lock className="w-3.5 h-3.5 text-muted shrink-0" />}
                    </div>
                    <p className="text-xs text-dusty truncate">@{u.username}</p>
                  </div>
                </div>

                {u.bio && <p className="text-xs text-cocoa/85 line-clamp-2">{u.bio}</p>}
                {u.mutualCount > 0 && (
                  <p className="text-[11px] text-muted">
                    {u.mutualCount} mutual {u.mutualCount === 1 ? 'connection' : 'connections'}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-roseSoft/30">
                <button
                  type="button"
                  disabled={busyId === u._id}
                  onClick={() => handleFollowToggle(u)}
                  className={
                    u.followStatus === 'accepted'
                      ? 'dearly-btn-soft flex-1 py-1.5 text-xs'
                      : 'dearly-btn-primary flex-1 py-1.5 text-xs'
                  }
                >
                  {u.followStatus === 'accepted' ? (
                    <>
                      <UserCheck className="w-3.5 h-3.5" /> Following
                    </>
                  ) : u.followStatus === 'pending' ? (
                    <>Requested</>
                  ) : (
                    <>
                      <UserPlus className="w-3.5 h-3.5" /> Follow
                    </>
                  )}
                </button>
                <Link to={`/profile/${u.username}`} className="dearly-btn-soft py-1.5 px-3 text-xs">
                  View Profile
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
