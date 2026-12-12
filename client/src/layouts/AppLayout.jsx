import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Check,
  ChevronDown,
  Compass,
  HardDrive,
  Heart,
  HelpCircle,
  Home,
  Images,
  LogOut,
  Mail,
  Menu,
  Palette,
  Search,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  User as UserIcon,
  WifiOff,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api, { resolveMediaUrl } from '../services/api';
import { DearlyLogo } from '../components/UI';

const MEMORIES_PATHS = [
  '/app/memories',
  '/app/diary',
  '/app/gallery',
  '/app/voice-notes',
  '/app/memory-jar',
  '/app/on-this-day',
  '/app/timelines',
  '/app/calendar',
  '/app/time-machine',
];

const LIFE_PATHS = [
  '/app/life',
  '/app/books',
  '/app/media',
  '/app/chapters',
  '/app/milestones',
  '/app/bucket-list',
  '/app/vision-board',
  '/app/yearbooks',
  '/app/wrapped',
  '/app/recaps',
  '/app/habits',
];

const COLLECTIONS_PATHS = ['/app/collections', '/app/favorites', '/app/soundtrack'];

const LETTERS_PATHS = ['/app/letters', '/app/inbox', '/app/time-capsule', '/app/capsules', '/app/birthday'];

const DISCOVER_PATHS = ['/app/discover', '/app/followers', '/app/following'];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

  const navRef = useRef(null);
  const myProfilePath = user?.username ? `/profile/${user.username}` : '/app/my-profile';

  const loadNotifications = async () => {
    try {
      const { data } = await api.get('/notifications');
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // silent
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  useEffect(() => {
    setNotifOpen(false);
    setProfileMenuOpen(false);
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setNotifOpen(false);
        setProfileMenuOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setProfileMenuOpen(false);
        setSearchOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      if (user?._id && localStorage.getItem(`dearly_offline_draft_${user._id}`)) {
        showToast('Back online! You have an unsaved diary draft ready to sync in My Memories.', 'info');
      }
    };
    const onOffline = () => {
      setIsOnline(false);
      showToast('You are offline — diary drafts will be saved safely on this device.', 'info');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [user, showToast]);

  const handleMarkRead = async (id) => {
    await api.patch(`/notifications/${id}/read`).catch(() => null);
    loadNotifications();
  };

  const handleDeleteNotif = async (id) => {
    await api.delete(`/notifications/${id}`).catch(() => null);
    loadNotifications();
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setSearchOpen(false);
    if (searchTerm.trim()) {
      navigate(`/app/search?q=${encodeURIComponent(searchTerm.trim())}`);
    } else {
      navigate('/app/search');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const mainNavItems = [
    {
      to: '/app',
      label: 'Home',
      icon: Home,
      isActive: location.pathname === '/app',
    },
    {
      to: '/app/memories',
      label: 'My Memories',
      icon: Images,
      isActive: MEMORIES_PATHS.some((p) => location.pathname.startsWith(p)),
    },
    {
      to: '/app/life',
      label: 'My Life',
      icon: Sparkles,
      isActive: LIFE_PATHS.some((p) => location.pathname.startsWith(p)),
    },
    {
      to: '/app/collections',
      label: 'My Collections',
      icon: Heart,
      isActive: COLLECTIONS_PATHS.some((p) => location.pathname.startsWith(p)),
    },
    {
      to: '/app/letters',
      label: 'Letters',
      icon: Mail,
      isActive: LETTERS_PATHS.some((p) => location.pathname.startsWith(p)),
    },
    {
      to: '/app/discover',
      label: 'Discover',
      icon: Compass,
      isActive: DISCOVER_PATHS.some((p) => location.pathname.startsWith(p)),
    },
    {
      to: myProfilePath,
      label: 'My Profile',
      icon: UserIcon,
      isActive: location.pathname === myProfilePath || location.pathname === '/app/my-profile',
    },
  ];

  return (
    <div className="min-h-screen dearly-backdrop flex flex-col overflow-x-hidden">
      {/* Top Header */}
      <header
        ref={navRef}
        className="sticky top-0 z-40 border-b border-roseSoft/35 bg-cream/90 backdrop-blur-md print:hidden"
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Mobile Drawer Trigger + Brand */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full border border-roseSoft/45 text-cocoa hover:bg-blush/35"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link to="/app" className="shrink-0">
              <DearlyLogo size="sm" />
            </Link>
          </div>

          {/* Center: Clean 7-Destination Navigation */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="Primary navigation">
            {mainNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={`px-3 py-2 rounded-full text-xs xl:text-sm transition inline-flex items-center gap-1.5 whitespace-nowrap ${
                    item.isActive
                      ? 'bg-blush/75 text-cocoa font-medium shadow-sm'
                      : 'text-cocoa/80 hover:text-cocoa hover:bg-blush/35'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 text-dusty shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Right: Utility Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {!isOnline && (
              <span className="px-2.5 py-1 rounded-full bg-blush text-[11px] text-cocoa inline-flex items-center gap-1">
                <WifiOff className="w-3 h-3" /> Offline
              </span>
            )}

            <button
              type="button"
              onClick={() => setSearchOpen((s) => !s)}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-full border border-roseSoft/45 bg-cream/85 text-cocoa hover:bg-blush/40 transition"
              aria-label="Search memories"
              title="Search Dearly"
            >
              <Search className="w-4 h-4 text-dusty" />
            </button>

            <Link
              to="/app/help"
              className="hidden sm:flex min-h-[38px] min-w-[38px] items-center justify-center rounded-full border border-roseSoft/45 bg-cream/85 text-cocoa hover:bg-blush/40 transition"
              aria-label="Help Centre"
              title="Help & Guides"
            >
              <HelpCircle className="w-4 h-4 text-dusty" />
            </Link>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  setNotifOpen((prev) => !prev);
                  loadNotifications();
                }}
                className="relative min-h-[38px] min-w-[38px] flex items-center justify-center rounded-full border border-roseSoft/45 bg-cream/85 text-cocoa hover:bg-blush/40 transition"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4 text-dusty" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-dusty text-[10px] text-cream flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    className="absolute right-0 mt-2 w-80 max-w-[90vw] dearly-card p-4 z-50 max-h-96 overflow-y-auto space-y-2.5 shadow-soft"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-serif text-base text-cocoa">Notifications</span>
                      <Link
                        to="/app/notifications"
                        onClick={() => setNotifOpen(false)}
                        className="text-xs text-dusty hover:underline"
                      >
                        See all
                      </Link>
                    </div>
                    {notifications.length === 0 ? (
                      <p className="text-xs text-muted py-4 text-center">No notifications right now ♡</p>
                    ) : (
                      <div className="space-y-2">
                        {notifications.slice(0, 6).map((n) => (
                          <div
                            key={n._id}
                            className={`rounded-2xl p-3 text-xs border ${
                              n.isRead
                                ? 'bg-cream/60 border-roseSoft/30 text-muted'
                                : 'bg-blush/35 border-roseSoft text-cocoa'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <Link
                                to={n.link || '/app'}
                                onClick={() => {
                                  if (!n.isRead) handleMarkRead(n._id);
                                  setNotifOpen(false);
                                }}
                                className="font-medium hover:underline"
                              >
                                {n.title}
                              </Link>
                              <div className="flex items-center gap-1 shrink-0">
                                {!n.isRead && (
                                  <button
                                    type="button"
                                    onClick={() => handleMarkRead(n._id)}
                                    title="Mark as read"
                                    className="p-1 text-dusty hover:text-cocoa"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDeleteNotif(n._id)}
                                  title="Delete"
                                  className="p-1 text-muted hover:text-cocoa"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                            <p className="mt-1 opacity-90">{n.message}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Utility Settings / Account Menu */}
            <div className="relative">
              <button
                type="button"
                aria-label="Settings and account menu"
                aria-expanded={profileMenuOpen}
                onClick={() => {
                  setNotifOpen(false);
                  setProfileMenuOpen((p) => !p);
                }}
                className="flex items-center gap-1.5 rounded-full border border-roseSoft/45 bg-cream/90 pl-1.5 pr-2.5 py-1 hover:border-dusty/60 transition min-h-[38px]"
              >
                {user?.avatarUrl ? (
                  <img
                    src={resolveMediaUrl(user.avatarUrl)}
                    alt={user.name}
                    className="w-7 h-7 rounded-full object-cover"
                  />
                ) : (
                  <span className="w-7 h-7 rounded-full bg-blush text-cocoa text-xs font-serif font-semibold flex items-center justify-center">
                    {user?.name?.charAt(0)?.toUpperCase() || 'D'}
                  </span>
                )}
                <ChevronDown
                  className={`w-3.5 h-3.5 text-muted transition-transform ${profileMenuOpen ? 'rotate-180' : ''}`}
                />
              </button>

              <AnimatePresence>
                {profileMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 top-full mt-2 w-56 dearly-card p-2 space-y-0.5 z-50 shadow-soft"
                  >
                    <div className="px-3 py-2 border-b border-roseSoft/30 mb-1">
                      <p className="text-xs font-medium text-cocoa truncate">{user?.name}</p>
                      <p className="text-[11px] text-muted truncate">@{user?.username}</p>
                    </div>
                    <Link
                      to={myProfilePath}
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-cocoa/85 hover:bg-blush/35"
                    >
                      <UserIcon className="w-3.5 h-3.5 text-dusty" /> My Profile
                    </Link>
                    <Link
                      to="/app/settings"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-cocoa/85 hover:bg-blush/35"
                    >
                      <Settings className="w-3.5 h-3.5 text-dusty" /> Account &amp; Companion Settings
                    </Link>
                    <Link
                      to="/app/themes"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-cocoa/85 hover:bg-blush/35"
                    >
                      <Palette className="w-3.5 h-3.5 text-dusty" /> Theme Settings
                    </Link>
                    <Link
                      to="/app/privacy-settings"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-cocoa/85 hover:bg-blush/35"
                    >
                      <Shield className="w-3.5 h-3.5 text-dusty" /> Privacy Settings
                    </Link>
                    <Link
                      to="/app/notifications"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-cocoa/85 hover:bg-blush/35"
                    >
                      <Bell className="w-3.5 h-3.5 text-dusty" /> Notifications
                    </Link>
                    <Link
                      to="/app/help"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-cocoa/85 hover:bg-blush/35"
                    >
                      <HelpCircle className="w-3.5 h-3.5 text-dusty" /> Help Centre
                    </Link>
                    <Link
                      to="/app/storage"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-cocoa/85 hover:bg-blush/35"
                    >
                      <HardDrive className="w-3.5 h-3.5 text-dusty" /> Storage &amp; Trash
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-rose-600 hover:bg-blush/35 mt-1 border-t border-roseSoft/30 pt-2"
                    >
                      <LogOut className="w-3.5 h-3.5" /> Logout
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Expandable Search Bar */}
        <AnimatePresence>
          {searchOpen && (
            <motion.form
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              onSubmit={handleSearchSubmit}
              className="border-t border-roseSoft/25 bg-cream/90 overflow-hidden"
            >
              <div className="max-w-3xl mx-auto px-4 py-2.5 flex gap-2">
                <input
                  type="text"
                  autoFocus
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search memories, journals, books, movies, milestones, letters..."
                  className="dearly-input py-1.5 text-xs"
                />
                <button type="submit" className="dearly-btn-primary py-1.5 px-4 text-xs shrink-0">
                  Search
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </header>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-cocoa/35 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: -290 }}
              animate={{ x: 0 }}
              exit={{ x: -290 }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className="relative z-10 w-72 max-w-[82vw] bg-cream h-full shadow-soft border-r border-roseSoft/40 p-4 overflow-y-auto space-y-4"
            >
              <div className="flex items-center justify-between">
                <DearlyLogo />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="p-2 rounded-full text-muted hover:bg-blush/40"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-1">
                {mainNavItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm transition ${
                        item.isActive ? 'bg-blush/70 text-cocoa font-medium' : 'text-cocoa/85 hover:bg-blush/35'
                      }`}
                    >
                      <Icon className="w-4 h-4 text-dusty" />
                      {item.label}
                    </Link>
                  );
                })}
              </div>

              <div className="rounded-2xl border border-roseSoft/35 p-2 space-y-0.5">
                <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted">Utilities</p>
                <Link to="/app/settings" className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs text-cocoa/85 hover:bg-blush/35">
                  <Settings className="w-3.5 h-3.5 text-dusty" /> Settings
                </Link>
                <Link to="/app/themes" className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs text-cocoa/85 hover:bg-blush/35">
                  <Palette className="w-3.5 h-3.5 text-dusty" /> Theme Settings
                </Link>
                <Link to="/app/privacy-settings" className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs text-cocoa/85 hover:bg-blush/35">
                  <Shield className="w-3.5 h-3.5 text-dusty" /> Privacy Settings
                </Link>
                <Link to="/app/notifications" className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs text-cocoa/85 hover:bg-blush/35">
                  <Bell className="w-3.5 h-3.5 text-dusty" /> Notifications
                </Link>
                <Link to="/app/help" className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs text-cocoa/85 hover:bg-blush/35">
                  <HelpCircle className="w-3.5 h-3.5 text-dusty" /> Help Centre
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs text-rose-600 hover:bg-blush/35"
                >
                  <LogOut className="w-3.5 h-3.5" /> Logout
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content (padded cleanly above mobile bottom bar) */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-7xl w-full mx-auto">
        <Outlet />
      </main>

      {/* Touch-Friendly Mobile App Bottom Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-roseSoft/40 bg-cream/95 backdrop-blur-md px-2 py-1.5 flex items-center justify-around print:hidden"
      >
        {[
          { to: '/app', label: 'Home', icon: Home, active: location.pathname === '/app' },
          {
            to: '/app/memories',
            label: 'Memories',
            icon: Images,
            active: MEMORIES_PATHS.some((p) => location.pathname.startsWith(p)),
          },
          {
            to: '/app/life',
            label: 'My Life',
            icon: Sparkles,
            active: LIFE_PATHS.some((p) => location.pathname.startsWith(p)),
          },
          {
            to: '/app/letters',
            label: 'Letters',
            icon: Mail,
            active: LETTERS_PATHS.some((p) => location.pathname.startsWith(p)),
          },
          {
            to: myProfilePath,
            label: 'Profile',
            icon: UserIcon,
            active: location.pathname === myProfilePath,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <Link
              key={tab.label}
              to={tab.to}
              className={`flex flex-col items-center justify-center min-h-[44px] px-2.5 rounded-2xl text-[10px] transition ${
                tab.active ? 'text-dusty font-semibold bg-blush/45' : 'text-muted hover:text-cocoa'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
