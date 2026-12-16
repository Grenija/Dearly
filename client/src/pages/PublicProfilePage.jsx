import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { format } from 'date-fns';
import {
  Ban,
  BookOpen,
  Calendar,
  Disc3,
  Edit3,
  ExternalLink,
  Flag,
  Heart,
  Image as ImageIcon,
  Lock,
  MapPin,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LoadingState, Modal } from '../components/UI';
import SocialInteractionBar from '../components/SocialInteractionBar';

const INTERACTION_TYPE_MAP = {
  gallery: 'memory',
  favoritePhotos: 'memory',
  reading: 'book',
  movies: 'media',
  memoryJar: 'memoryJar',
  littleThings: 'littleThing',
  chapters: 'chapter',
  timelines: 'timeline',
  milestones: 'milestone',
  favoriteJournal: 'journal',
};

function renderSectionCardItem(type, item) {
  switch (type) {
    case 'gallery':
    case 'favoritePhotos':
      return (
        <div key={item._id} className="polaroid-frame space-y-2">
          {item.mediaType === 'video' ? (
            <video src={resolveMediaUrl(item.mediaUrl)} controls className="w-full h-44 object-cover rounded" />
          ) : (
            <img
              src={resolveMediaUrl(item.mediaUrl)}
              alt={item.title}
              className="w-full h-44 object-cover rounded"
              loading="lazy"
            />
          )}
          <div>
            <p className="font-serif text-sm text-cocoa truncate">{item.title}</p>
            {item.location && <p className="text-[11px] text-muted truncate">{item.location}</p>}
          </div>
        </div>
      );
    case 'reading':
      return (
        <div key={item._id} className="rounded-2xl bg-cream border border-roseSoft/40 p-3 flex gap-3 items-center">
          {item.coverUrl ? (
            <img src={resolveMediaUrl(item.coverUrl)} alt={item.title} className="w-12 h-16 object-cover rounded-lg" />
          ) : (
            <div className="w-12 h-16 rounded-lg bg-blush/50 flex items-center justify-center">
              <BookOpen className="w-4 h-4 text-dusty" />
            </div>
          )}
          <div className="min-w-0">
            <p className="font-serif text-sm text-cocoa truncate">{item.title}</p>
            <p className="text-xs text-muted truncate">{item.author}</p>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-blush/50 text-cocoa">{item.status}</span>
          </div>
        </div>
      );
    case 'movies':
      return (
        <div key={item._id} className="rounded-2xl bg-cream border border-roseSoft/40 p-3 space-y-1">
          <p className="font-serif text-sm text-cocoa truncate">{item.title}</p>
          <p className="text-xs text-muted">
            {item.category} · {item.status} {item.rating ? `· ${item.rating}/5 ★` : ''}
          </p>
        </div>
      );
    case 'memoryJar':
      return (
        <div key={item._id} className="rounded-2xl bg-blush/35 border border-roseSoft/40 p-4 space-y-1.5">
          <span className="text-[10px] uppercase tracking-wider text-dusty">{item.category}</span>
          <p className="text-sm text-cocoa font-editorial italic">&ldquo;{item.note}&rdquo;</p>
        </div>
      );
    case 'littleThings':
      return (
        <div key={item._id} className="rounded-2xl bg-cream border border-roseSoft/40 p-3 space-y-1">
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-lavender/60 text-cocoa">{item.category}</span>
          <p className="font-serif text-sm text-cocoa">{item.title}</p>
          {item.notes && <p className="text-xs text-muted line-clamp-2">{item.notes}</p>}
        </div>
      );
    case 'chapters':
      return (
        <div key={item._id} className="rounded-2xl bg-cream border border-roseSoft/40 p-4 space-y-1">
          <p className="font-serif text-base text-cocoa">{item.title}</p>
          {item.description && <p className="text-xs text-muted line-clamp-2">{item.description}</p>}
        </div>
      );
    case 'soundtrack':
      return (
        <div key={item._id} className="rounded-2xl bg-cream border border-roseSoft/40 p-3 flex items-center gap-3">
          <Disc3 className="w-5 h-5 text-dusty shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-cocoa truncate">{item.title}</p>
            <p className="text-xs text-muted truncate">{item.artist}</p>
          </div>
          {item.spotifyUrl && (
            <a href={item.spotifyUrl} target="_blank" rel="noreferrer" className="text-xs text-dusty hover:underline">
              Listen
            </a>
          )}
        </div>
      );
    case 'timelines':
      return (
        <Link
          key={item._id}
          to={`/timeline/${item.shareSlug}`}
          className="rounded-2xl bg-cream border border-roseSoft/40 p-3 block hover:bg-blush/25 transition"
        >
          <p className="font-serif text-sm text-cocoa">{item.title}</p>
          {item.description && <p className="text-xs text-muted line-clamp-2">{item.description}</p>}
        </Link>
      );
    case 'milestones':
      return (
        <div key={item._id} className="rounded-2xl bg-cream border border-roseSoft/40 p-3.5 space-y-1">
          {item.photoUrl && (
            <img src={resolveMediaUrl(item.photoUrl)} alt={item.title} className="w-full h-36 object-cover rounded-xl mb-1.5" />
          )}
          <p className="font-serif text-sm text-cocoa">{item.title}</p>
          <p className="text-[11px] text-dusty">
            {item.category} {item.eventDate ? `· ${format(new Date(item.eventDate), 'MMM d, yyyy')}` : ''}
          </p>
          {item.description && <p className="text-xs text-muted line-clamp-2">{item.description}</p>}
        </div>
      );
    case 'visionBoard':
      return (
        <div key={item._id} className="rounded-2xl bg-blush/25 border border-roseSoft/40 p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="font-serif text-sm text-cocoa truncate">{item.title}</p>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-cream text-dusty">{item.year}</span>
          </div>
          {Array.isArray(item.items) && item.items.length > 0 && (
            <div className="grid grid-cols-2 gap-1.5">
              {item.items.slice(0, 4).map((bi) =>
                bi.imageUrl ? (
                  <img key={bi.id} src={resolveMediaUrl(bi.imageUrl)} alt={bi.text || 'Vision'} className="w-full h-20 object-cover rounded-lg" />
                ) : (
                  <div key={bi.id} className="rounded-lg bg-cream/90 p-2 text-[11px] text-cocoa line-clamp-2">
                    {bi.stickerIcon} {bi.text}
                  </div>
                )
              )}
            </div>
          )}
        </div>
      );
    case 'yearbooks':
      return (
        <div key={item._id} className="rounded-2xl bg-cream border border-roseSoft/40 p-3.5 space-y-1.5">
          {item.coverUrl && (
            <img src={resolveMediaUrl(item.coverUrl)} alt={item.title} className="w-full h-32 object-cover rounded-xl" />
          )}
          <p className="font-serif text-sm text-cocoa">{item.title}</p>
          <p className="text-[11px] text-muted">{item.year} Digital Yearbook</p>
        </div>
      );
    case 'voiceNotes':
      return (
        <div key={item._id} className="rounded-2xl bg-cream border border-roseSoft/40 p-3 space-y-1.5">
          <p className="font-serif text-sm text-cocoa">{item.title}</p>
          {item.audioUrl && <audio controls src={resolveMediaUrl(item.audioUrl)} className="w-full h-8" />}
          {item.description && <p className="text-xs text-muted line-clamp-2">{item.description}</p>}
        </div>
      );
    default:
      return (
        <div key={item._id} className="rounded-2xl bg-cream border border-roseSoft/40 p-3 space-y-1">
          <p className="font-serif text-sm text-cocoa">{item.title || item.note || 'Memory Keepsake'}</p>
          {(item.description || item.notes || item.plainText) && (
            <p className="text-xs text-muted line-clamp-3">{item.description || item.notes || item.plainText}</p>
          )}
        </div>
      );
  }
}

export default function PublicProfilePage() {
  const { username } = useParams();
  const location = useLocation();
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [followBusy, setFollowBusy] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportForm, setReportForm] = useState({ reason: 'Inappropriate content', details: '' });

  const targetUsername = username || currentUser?.username;

  const loadProfile = useCallback(async () => {
    if (!targetUsername) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/profiles/${encodeURIComponent(targetUsername)}`);
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'This Dearly profile is unavailable.');
    } finally {
      setLoading(false);
    }
  }, [targetUsername]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleFollowAction = async () => {
    if (!currentUser) {
      showToast('Please sign in to follow Dearly members.', 'info');
      return;
    }
    if (!data?.profile?._id) return;
    setFollowBusy(true);
    try {
      if (data.followStatus === 'accepted' || data.followStatus === 'pending') {
        await api.delete(`/social/follow/${data.profile._id}`);
        showToast(data.followStatus === 'pending' ? 'Follow request cancelled.' : 'Unfollowed.');
      } else {
        const res = await api.post(`/social/follow/${data.profile._id}`);
        showToast(res.data.message || 'Updated follow status ♡');
      }
      await loadProfile();
    } catch (err) {
      showToast(err.response?.data?.message || 'Action failed.', 'error');
    } finally {
      setFollowBusy(false);
    }
  };

  const handleBlock = async () => {
    if (!data?.profile?._id) return;
    try {
      await api.post(`/social/block/${data.profile._id}`);
      showToast(`Blocked @${data.profile.username}.`);
      setError('This profile is no longer visible.');
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not block user.', 'error');
    }
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/social/report', {
        targetType: 'user',
        targetId: data.profile._id,
        targetUser: data.profile._id,
        reason: reportForm.reason,
        details: reportForm.details,
      });
      setReportOpen(false);
      setReportForm({ reason: 'Inappropriate content', details: '' });
      showToast('Thank you — your report has been submitted privately.');
    } catch (err) {
      showToast(err.response?.data?.message || 'Unable to submit report.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingState label="Opening digital scrapbook..." />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4 text-center space-y-4">
        <div className="dearly-card p-8 space-y-3">
          <Lock className="w-8 h-8 text-dusty mx-auto" />
          <h1 className="font-serif text-2xl text-cocoa">Profile Unavailable</h1>
          <p className="text-sm text-muted">{error || 'This profile could not be found.'}</p>
          <Link to={currentUser ? '/app' : '/'} className="dearly-btn-soft inline-flex">
            Return Home
          </Link>
        </div>
      </div>
    );
  }

  const { profile, isOwner, isPrivateLocked, followStatus, followersCount, followingCount, sections, featuredMemoryData } =
    data;

  const accentStyle = profile.profileAccentColor ? { borderColor: profile.profileAccentColor } : undefined;

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      {currentUser && !location.pathname.startsWith('/app') && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <Link to="/app" className="dearly-btn-soft py-1.5 px-3.5 text-xs">
            ← Back to Dearly Home
          </Link>
          <div className="flex gap-2">
            <Link to="/app/settings" className="dearly-btn-soft py-1.5 px-3.5 text-xs">
              Account Setting
            </Link>
            <Link to="/app/inbox" className="dearly-btn-soft py-1.5 px-3.5 text-xs">
              Inbox
            </Link>
          </div>
        </div>
      )}

      {/* Scrapbook Cover & Header */}
      <section className="dearly-card overflow-hidden">
        <div
          className="h-44 sm:h-56 w-full relative"
          style={{
            background: profile.coverUrl
              ? `url(${resolveMediaUrl(profile.coverUrl)}) center/cover no-repeat`
              : 'linear-gradient(135deg, var(--dearly-accent-soft), var(--dearly-surface))',
          }}
        >
          {isOwner && (
            <Link
              to="/app/profile/customise"
              className="absolute top-4 right-4 dearly-btn-soft text-xs backdrop-blur"
            >
              <Edit3 className="w-3.5 h-3.5" /> Customise Profile
            </Link>
          )}
        </div>

        <div className="px-6 pb-6 sm:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 relative z-10">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              {profile.avatarUrl ? (
                <img
                  src={resolveMediaUrl(profile.avatarUrl)}
                  alt={profile.name}
                  style={accentStyle}
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover border-4 border-cream shadow-md bg-cream"
                />
              ) : (
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-blush flex items-center justify-center border-4 border-cream shadow-md">
                  <Sparkles className="w-8 h-8 text-dusty" />
                </div>
              )}
              <div className="pb-1">
                <div className="flex items-center gap-2">
                  <h1 className="font-serif text-2xl sm:text-3xl text-cocoa">{profile.name}</h1>
                  {profile.accountPrivacy === 'private' && (
                    <span className="px-2 py-0.5 rounded-full bg-blush/50 text-[11px] text-cocoa inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" /> Private
                    </span>
                  )}
                </div>
                <p className="text-sm text-dusty">@{profile.username}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isOwner && (
                <>
                  <button
                    type="button"
                    onClick={handleFollowAction}
                    disabled={followBusy}
                    className={followStatus === 'accepted' ? 'dearly-btn-soft text-xs' : 'dearly-btn-primary text-xs'}
                  >
                    {followStatus === 'accepted' ? (
                      <>
                        <UserCheck className="w-3.5 h-3.5" /> Following
                      </>
                    ) : followStatus === 'pending' ? (
                      <>Requested</>
                    ) : (
                      <>
                        <UserPlus className="w-3.5 h-3.5" /> Follow
                      </>
                    )}
                  </button>
                  {currentUser && (
                    <>
                      <Link
                        to={`/app/letters?recipient=${profile.username}`}
                        className="dearly-btn-soft text-xs"
                      >
                        Send Letter
                      </Link>
                      <button
                        type="button"
                        onClick={() => setReportOpen(true)}
                        title="Report profile"
                        className="p-2 rounded-full border border-roseSoft/40 text-muted hover:text-cocoa"
                      >
                        <Flag className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={handleBlock}
                        title="Block user"
                        className="p-2 rounded-full border border-roseSoft/40 text-muted hover:text-rose-500"
                      >
                        <Ban className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Bio & Optional Details */}
          {!isPrivateLocked && (
            <div className="mt-4 space-y-3">
              {profile.bio && <p className="text-sm text-cocoa/90 max-w-2xl leading-relaxed">{profile.bio}</p>}
              <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
                {isOwner ? (
                  <Link to="/app/followers" className="inline-flex items-center gap-1 font-medium text-cocoa hover:text-dusty">
                    <Users className="w-3.5 h-3.5 text-dusty" /> {followersCount} Followers · {followingCount} Following
                  </Link>
                ) : (
                  <span className="inline-flex items-center gap-1 font-medium text-cocoa">
                    <Users className="w-3.5 h-3.5 text-dusty" /> {followersCount} Followers · {followingCount} Following
                  </span>
                )}
                {profile.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-dusty" /> {profile.location}
                  </span>
                )}
                {profile.birthday && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-dusty" /> {format(new Date(profile.birthday), 'MMMM d')}
                  </span>
                )}
                {profile.websiteUrl && (
                  <a
                    href={profile.websiteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-dusty hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Website
                  </a>
                )}
                {profile.createdAt && (
                  <span>Joined {format(new Date(profile.createdAt), 'MMMM yyyy')}</span>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {isPrivateLocked ? (
        <section className="dearly-card p-10 text-center space-y-3">
          <Lock className="w-9 h-9 text-dusty mx-auto" />
          <h2 className="font-serif text-2xl text-cocoa">This sanctuary is private ♡</h2>
          <p className="text-sm text-muted max-w-md mx-auto">
            Follow @{profile.username} to request access to the scrapbook sections they share with approved followers.
          </p>
        </section>
      ) : (
        <>
          {/* Featured Memory */}
          {featuredMemoryData && (
            <section className="dearly-card p-6 space-y-3">
              <p className="text-xs uppercase tracking-widest text-dusty flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5" /> Featured Memory
              </p>
              <div className="flex flex-col sm:flex-row gap-4 items-center">
                {featuredMemoryData.mediaUrl && (
                  <img
                    src={resolveMediaUrl(featuredMemoryData.mediaUrl)}
                    alt={featuredMemoryData.title}
                    className="w-full sm:w-52 h-44 object-cover rounded-2xl border border-roseSoft/40"
                  />
                )}
                <div className="space-y-1.5">
                  <h3 className="font-serif text-xl text-cocoa">{featuredMemoryData.title}</h3>
                  {featuredMemoryData.customCaption && (
                    <p className="text-sm font-editorial italic text-cocoa/85">
                      &ldquo;{featuredMemoryData.customCaption}&rdquo;
                    </p>
                  )}
                  {featuredMemoryData.description && <p className="text-xs text-muted">{featuredMemoryData.description}</p>}
                </div>
              </div>
            </section>
          )}

          {/* Customised Profile Sections */}
          {sections.length === 0 ? (
            <section className="dearly-card p-10 text-center space-y-2">
              <ImageIcon className="w-8 h-8 text-dusty mx-auto" />
              <h2 className="font-serif text-xl text-cocoa">A quiet page, gently kept</h2>
              <p className="text-xs text-muted">
                {isOwner
                  ? 'Customise your profile to showcase your favourite albums, bookshelves, or memories.'
                  : 'No public showcase sections are enabled yet.'}
              </p>
            </section>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {sections.map((section) => (
                <section
                  key={section.id}
                  className={`dearly-card p-6 space-y-4 ${section.size === 'half' ? 'md:col-span-1' : 'md:col-span-2'}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-serif text-xl text-cocoa">{section.title}</h2>
                      {section.description && <p className="text-xs text-muted">{section.description}</p>}
                    </div>
                    {isOwner && (
                      <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-blush/45 text-cocoa capitalize">
                        {section.visibility.replace('_', ' ')}
                      </span>
                    )}
                  </div>

                  {section.items.length === 0 ? (
                    <p className="text-xs italic text-muted py-4">No shared items in this section yet.</p>
                  ) : (
                    <div
                      className={
                        section.layout === 'list'
                          ? 'space-y-2.5'
                          : section.layout === 'carousel'
                            ? 'flex gap-4 overflow-x-auto pb-2'
                            : section.layout === 'masonry'
                              ? 'columns-1 sm:columns-2 lg:columns-3 gap-4 space-y-4'
                              : `grid gap-4 ${section.size === 'half' ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'}`
                      }
                    >
                      {section.items.map((item) => {
                        const interactionType = INTERACTION_TYPE_MAP[section.type];
                        return (
                          <div
                            key={item._id}
                            className={`space-y-2 ${section.layout === 'carousel' ? 'min-w-[230px] shrink-0' : ''}`}
                          >
                            {renderSectionCardItem(section.type, item)}
                            {interactionType && (
                              <SocialInteractionBar
                                targetType={interactionType}
                                targetId={item._id}
                                ownerId={profile._id}
                                compact
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              ))}
            </div>
          )}
        </>
      )}

      <Modal open={reportOpen} onClose={() => setReportOpen(false)} title="Report Profile Privately">
        <form onSubmit={handleReportSubmit} className="space-y-4">
          <p className="text-xs text-muted">
            Reports are confidential. The reported person is never shown your identity.
          </p>
          <select
            value={reportForm.reason}
            onChange={(e) => setReportForm((r) => ({ ...r, reason: e.target.value }))}
            className="dearly-input"
          >
            <option value="Inappropriate content">Inappropriate content</option>
            <option value="Harassment or bullying">Harassment or bullying</option>
            <option value="Impersonation">Impersonation</option>
            <option value="Spam">Spam</option>
            <option value="Other">Other</option>
          </select>
          <textarea
            rows={3}
            value={reportForm.details}
            onChange={(e) => setReportForm((r) => ({ ...r, details: e.target.value }))}
            placeholder="Optional details..."
            className="dearly-input"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReportOpen(false)} className="dearly-btn-soft">
              Cancel
            </button>
            <button type="submit" className="dearly-btn-primary">
              Submit Report
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
