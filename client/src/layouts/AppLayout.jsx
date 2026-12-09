import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  BookMarked,
  BookOpen,
  Cake,
  CalendarDays,
  Check,
  CheckSquare,
  ChevronDown,
  Clock,
  Compass,
  Disc3,
  Film,
  Gift,
  Globe,
  HardDrive,
  Heart,
  Home,
  Image as ImageIcon,
  Inbox,
  Layers,
  LayoutGrid,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Mic,
  Palette,
  PenLine,
  Search,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  User as UserIcon,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api, { resolveMediaUrl } from '../services/api';
import { DearlyLogo } from '../components/UI';

const NAV_DROPDOWNS = [
  {
    id: 'memories',
    label: 'My Memories',
    items: [
      { to: '/app/diary', label: 'My Journal', icon: PenLine },
      { to: '/app/gallery', label: 'Memory Gallery', icon: ImageIcon },
      { to: '/app/memory-jar', label: 'Memory Jar', icon: Heart },
      { to: '/app/timelines', label: 'Memory Timeline', icon: Clock },
      { to: '/app/on-this-day', label: 'On This Day', icon: Compass },
      { to: '/app/time-capsule', label: 'Time Capsule', icon: Lock },
      { to: '/app/voice-notes', label: 'Voice Notes', icon: Mic },
      { to: '/app/calendar', label: 'Calendar', icon: CalendarDays },
      { to: '/app/map', label: 'Memory Map', icon: MapPin },
      { to: '/app/time-machine', label: 'Time Machine', icon: Clock },
    ],
  },
  {
    id: 'life',
    label: 'My Life',
    items: [
      { to: '/app/books', label: 'Reading Tracker', icon: BookOpen },
      { to: '/app/media', label: 'Movies & Series', icon: Film },
      { to: '/app/chapters', label: 'Life Chapters', icon: Layers },
      { to: '/app/milestones', label: 'Milestones', icon: Sparkles },
      { to: '/app/favorites', label: 'Little Things I Love', icon: Heart },
      { to: '/app/soundtrack', label: 'Soundtrack of My Life', icon: Disc3 },
      { to: '/app/vision-board', label: 'Vision Board', icon: LayoutGrid },
      { to: '/app/bucket-list', label: 'Bucket List', icon: CheckSquare },
      { to: '/app/yearbooks', label: 'Digital Yearbook', icon: BookMarked },
      { to: '/app/wrapped', label: 'Dearly Wrapped', icon: Sparkles },
      { to: '/app/recaps', label: 'Recaps', icon: Heart },
      { to: '/app/habits', label: 'Self-Care Habits', icon: Heart },
      { to: '/app/birthday', label: 'Birthday Countdown', icon: Cake },
    ],
  },
  {
    id: 'discover',
    label: 'Discover',
    items: [
      { to: '/app/discover', label: 'Discover People', icon: Users },
      { to: '/app/followers', label: 'Followers & Circle', icon: Heart },
      { to: '/app/discover?tab=public', label: 'Explore Public Memories', icon: Globe },
    ],
  },
];

const INBOX_SHORTCUTS = [
  { to: '/app/inbox?tab=letters', label: 'Received Letters', icon: Mail },
  { to: '/app/letters', label: 'Write / Sent Letters', icon: PenLine },
  { to: '/app/inbox?tab=birthday', label: 'Birthday Letters', icon: Cake },
  { to: '/app/inbox?tab=voiceNotes', label: 'Voice Notes', icon: Mic },
  { to: '/app/capsules', label: 'Memory Capsules', icon: Gift },
];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileAccordion, setMobileAccordion] = useState('memories');
  const [openDropdown, setOpenDropdown] = useState(null);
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

  // Close menus on route change
  useEffect(() => {
    setOpenDropdown(null);
    setNotifOpen(false);
    setProfileMenuOpen(false);
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  // Close dropdowns on outside click or Escape
  useEffect(() => {
    const handleOutside = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setOpenDropdown(null);
        setNotifOpen(false);
        setProfileMenuOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setOpenDropdown(null);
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
        showToast('Back online! You have an unsaved diary draft ready to sync in Digital Diary.', 'info');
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

  const isDropdownActive = (group) =>
    group.items.some((item) => location.pathname === item.to.split('?')[0]);

  const toggleMenu = (key) => {
    setNotifOpen(false);
    setProfileMenuOpen(false);
    setOpenDropdown((prev) => (prev === key ? null : key));
  };

  return (
    <div className="min-h-screen dearly-backdrop flex flex-col">
      {/* Sleek Horizontal Top Navigation */}
      <header
        ref={navRef}
        className="sticky top-0 z-40 border-b border-roseSoft/35 bg-cream/85 backdrop-blur-md print:hidden"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Left: Mobile Trigger + Dearly Logo */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-full border border-roseSoft/45 text-cocoa hover:bg-blush/35"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link to="/app" className="shrink-0">
              <DearlyLogo />
            </Link>
          </div>

          {/* Center: Desktop Primary Navigation (5 Clean Items) */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="Primary navigation">
            <NavLink
              to="/app"
              end
              className={({ isActive }) =>
                `px-3.5 py-2 rounded-full text-sm transition inline-flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-blush/70 text-cocoa font-medium shadow-sm'
                    : 'text-cocoa/80 hover:text-cocoa hover:bg-blush/35'
                }`
              }
            >
              <Home className="w-3.5 h-3.5 text-dusty" />
              Home
            </NavLink>

            {NAV_DROPDOWNS.map((group) => {
              const isOpen = openDropdown === group.id;
              const active = isDropdownActive(group);
              return (
                <div key={group.id} className="relative">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleMenu(group.id)}
                    className={`px-3.5 py-2 rounded-full text-sm transition inline-flex items-center gap-1 ${
                      active || isOpen
                        ? 'bg-blush/70 text-cocoa font-medium shadow-sm'
                        : 'text-cocoa/80 hover:text-cocoa hover:bg-blush/35'
                    }`}
                  >
                    <span>{group.label}</span>
                    <ChevronDown className={`w-3.5 h-3.5 text-dusty transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                  </button>

                  <AnimatePresence>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 6 }}
                        transition={{ duration: 0.15 }}
                        className={`absolute left-0 mt-2 dearly-card p-2 z-50 shadow-soft ${
                          group.items.length > 6 ? 'w-[360px] grid grid-cols-2 gap-1' : 'w-60 space-y-0.5'
                        }`}
                      >
                        {group.items.map((item) => {
                          const Icon = item.icon;
                          const itemActive =
                            location.pathname + location.search === item.to ||
                            (!item.to.includes('?') && location.pathname === item.to);
                          return (
                            <Link
                              key={item.to}
                              to={item.to}
                              onClick={() => setOpenDropdown(null)}
                              className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs transition ${
                                itemActive
                                  ? 'bg-blush/70 text-cocoa font-medium'
                                  : 'text-cocoa/85 hover:bg-blush/35 hover:text-cocoa'
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5 text-dusty shrink-0" />
                              <span className="truncate">{item.label}</span>
                            </Link>
                          );
                        })}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}

            {/* Inbox link + optional quick dropdown */}
            <div className="relative">
              <div className="inline-flex items-center">
                <NavLink
                  to="/app/inbox"
                  className={({ isActive }) =>
                    `pl-3.5 pr-2 py-2 rounded-l-full text-sm transition inline-flex items-center gap-1.5 ${
                      isActive || location.pathname.startsWith('/app/capsules') || location.pathname.startsWith('/app/letters')
                        ? 'bg-blush/70 text-cocoa font-medium'
                        : 'text-cocoa/80 hover:text-cocoa hover:bg-blush/35'
                    }`
                  }
                >
                  <Inbox className="w-3.5 h-3.5 text-dusty" />
                  Inbox
                </NavLink>
                <button
                  type="button"
                  aria-label="Inbox categories"
                  aria-expanded={openDropdown === 'inbox'}
                  onClick={() => toggleMenu('inbox')}
                  className={`pr-3 pl-1 py-2 rounded-r-full text-sm transition ${
                    openDropdown === 'inbox' ? 'bg-blush/70 text-cocoa' : 'text-cocoa/80 hover:bg-blush/35'
                  }`}
                >
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-dusty transition-transform ${
                      openDropdown === 'inbox' ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>

              <AnimatePresence>
                {openDropdown === 'inbox' && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    transition={{ duration: 0.15 }}
                    className="absolute left-0 mt-2 w-56 dearly-card p-2 space-y-0.5 z-50 shadow-soft"
                  >
                    {INBOX_SHORTCUTS.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          onClick={() => setOpenDropdown(null)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-cocoa/85 hover:bg-blush/35 hover:text-cocoa transition"
                        >
                          <Icon className="w-3.5 h-3.5 text-dusty shrink-0" />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </nav>

          {/* Right: Search, Notifications & Top-Right Profile Control */}
          <div className="flex items-center gap-2 shrink-0">
            {!isOnline && (
              <span className="px-2.5 py-1 rounded-full bg-blush text-[11px] text-cocoa inline-flex items-center gap-1">
                <WifiOff className="w-3 h-3" /> Offline
              </span>
            )}

            <button
              type="button"
              onClick={() => setSearchOpen((s) => !s)}
              className="p-2 rounded-full border border-roseSoft/45 bg-cream/85 text-cocoa hover:bg-blush/40 transition"
              aria-label="Search memories"
              title="Search Dearly"
            >
              <Search className="w-4 h-4 text-dusty" />
            </button>

            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setOpenDropdown(null);
                  setProfileMenuOpen(false);
                  setNotifOpen((prev) => !prev);
                  loadNotifications();
                }}
                className="relative p-2 rounded-full border border-roseSoft/45 bg-cream/85 text-cocoa hover:bg-blush/40 transition"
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
                    className="absolute right-0 mt-2 w-80 dearly-card p-4 z-50 max-h-96 overflow-y-auto space-y-2.5 shadow-soft"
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

            {/* Top-Right Profile Button -> opens My Profile directly + Chevron opens Account Menu */}
            <div className="relative flex items-center rounded-full border border-roseSoft/45 bg-cream/90 hover:border-dusty/60 transition">
              <Link
                to={myProfilePath}
                title="View My Profile"
                className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-l-full hover:bg-blush/30 transition"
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
                <span className="text-sm font-medium text-cocoa hidden sm:inline">
                  {user?.name?.split(' ')[0]}
                </span>
              </Link>
              <button
                type="button"
                aria-label="Account menu"
                aria-expanded={profileMenuOpen}
                onClick={() => {
                  setOpenDropdown(null);
                  setNotifOpen(false);
                  setProfileMenuOpen((p) => !p);
                }}
                className="pl-1 pr-2.5 py-2 rounded-r-full text-muted hover:text-cocoa hover:bg-blush/30 transition"
              >
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${profileMenuOpen ? 'rotate-180' : ''}`} />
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
                      <Settings className="w-3.5 h-3.5 text-dusty" /> Account Settings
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
                      to="/app/storage"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-cocoa/85 hover:bg-blush/35"
                    >
                      <HardDrive className="w-3.5 h-3.5 text-dusty" /> Storage & Trash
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

        {/* Expandable Compact Search Bar */}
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
                  placeholder="Search diary entries, photos, books, movies, milestones..."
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

      {/* Mobile Collapsible Navigation Drawer */}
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
              className="relative z-10 w-72 bg-cream h-full shadow-soft border-r border-roseSoft/40 p-4 overflow-y-auto space-y-4"
            >
              <div className="flex items-center justify-between">
                <DearlyLogo />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="p-1.5 rounded-full text-muted hover:bg-blush/40"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <NavLink
                to="/app"
                end
                className="flex items-center gap-2.5 px-3 py-2 rounded-2xl text-sm font-medium bg-blush/50 text-cocoa"
              >
                <Home className="w-4 h-4 text-dusty" /> Home
              </NavLink>

              {NAV_DROPDOWNS.map((group) => {
                const expanded = mobileAccordion === group.id;
                return (
                  <div key={group.id} className="rounded-2xl border border-roseSoft/35 p-2">
                    <button
                      type="button"
                      onClick={() => setMobileAccordion(expanded ? '' : group.id)}
                      className="w-full flex items-center justify-between px-2 py-1.5 text-xs font-semibold text-cocoa"
                    >
                      <span>{group.label}</span>
                      <ChevronDown className={`w-3.5 h-3.5 transition ${expanded ? 'rotate-180' : ''}`} />
                    </button>
                    {expanded && (
                      <div className="mt-1 space-y-0.5">
                        {group.items.map((item) => {
                          const Icon = item.icon;
                          return (
                            <Link
                              key={item.to}
                              to={item.to}
                              className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-xs text-cocoa/85 hover:bg-blush/35"
                            >
                              <Icon className="w-3.5 h-3.5 text-dusty" />
                              {item.label}
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}

              <div className="rounded-2xl border border-roseSoft/35 p-2 space-y-0.5">
                <p className="px-2 py-1 text-xs font-semibold text-cocoa">Inbox</p>
                {INBOX_SHORTCUTS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-xs text-cocoa/85 hover:bg-blush/35"
                    >
                      <Icon className="w-3.5 h-3.5 text-dusty" />
                      {item.label}
                    </Link>
                  );
                })}
              </div>

              <div className="rounded-2xl border border-roseSoft/35 p-2 space-y-0.5">
                <p className="px-2 py-1 text-xs font-semibold text-cocoa">Account</p>
                <Link to={myProfilePath} className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-xs text-cocoa/85 hover:bg-blush/35">
                  <UserIcon className="w-3.5 h-3.5 text-dusty" /> My Profile
                </Link>
                <Link to="/app/settings" className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-xs text-cocoa/85 hover:bg-blush/35">
                  <Settings className="w-3.5 h-3.5 text-dusty" /> Account Settings
                </Link>
                <Link to="/app/themes" className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-xs text-cocoa/85 hover:bg-blush/35">
                  <Palette className="w-3.5 h-3.5 text-dusty" /> Theme Settings
                </Link>
                <Link to="/app/privacy-settings" className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-xs text-cocoa/85 hover:bg-blush/35">
                  <Shield className="w-3.5 h-3.5 text-dusty" /> Privacy Settings
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-xs text-rose-600 hover:bg-blush/35"
                >
                  <LogOut className="w-3.5 h-3.5" /> Logout
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
        <Outlet />
      </main>
    </div>
  );
}
