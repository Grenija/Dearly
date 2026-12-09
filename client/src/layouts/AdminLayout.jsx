import { useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  BookOpenCheck,
  Bot,
  ChevronLeft,
  ChevronRight,
  Database,
  FileWarning,
  Flag,
  Heart,
  LayoutDashboard,
  Lock,
  LogOut,
  MailCheck,
  Megaphone,
  Menu,
  MessageSquareWarning,
  Moon,
  Palette,
  Settings,
  Shield,
  ShieldAlert,
  Sparkles,
  Sun,
  UserCheck,
  UserCog,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { ADMIN_ROLE_LABELS, useAdminAuth } from '../context/AdminAuthContext';
import { resolveMediaUrl } from '../services/api';

const SIDEBAR_GROUPS = [
  {
    title: 'Main',
    items: [
      { label: 'Dashboard Overview', to: '/admin/dashboard', icon: LayoutDashboard, perms: ['dashboard:view'] },
      { label: 'Analytics', to: '/admin/analytics', icon: BarChart3, perms: ['analytics:view', 'dashboard:view'] },
      { label: 'Activity Logs', to: '/admin/audit-logs', icon: Activity, perms: ['audit:view', 'security:view'] },
    ],
  },
  {
    title: 'User Management',
    items: [
      { label: 'All Users', to: '/admin/users', icon: Users, perms: ['users:view'] },
      { label: 'Active Users', to: '/admin/users?filter=active', icon: UserCheck, perms: ['users:view'] },
      { label: 'Suspended Users', to: '/admin/users?filter=suspended', icon: UserX, perms: ['users:view'] },
      { label: 'Admin Accounts', to: '/admin/admins', icon: UserCog, perms: ['admins:manage', 'roles:manage'] },
      { label: 'User Reports', to: '/admin/reports?targetType=user', icon: Flag, perms: ['reports:view'] },
    ],
  },
  {
    title: 'Content Management',
    items: [
      { label: 'Journal / Blog Posts', to: '/admin/content?type=journal', icon: BookOpenCheck, perms: ['content:moderate'] },
      { label: 'Public Memories', to: '/admin/content?type=memory', icon: Sparkles, perms: ['content:moderate'] },
      { label: 'Comments', to: '/admin/content?type=comment', icon: MessageSquareWarning, perms: ['content:moderate'] },
      { label: 'Media Management', to: '/admin/storage?tab=media', icon: Database, perms: ['storage:view'] },
      { label: 'Reported Content', to: '/admin/reports', icon: FileWarning, perms: ['reports:view'] },
    ],
  },
  {
    title: 'Community Management',
    items: [
      { label: 'Community & Abuse', to: '/admin/community', icon: ShieldAlert, perms: ['community:manage', 'reports:view'] },
    ],
  },
  {
    title: 'Website Management',
    items: [
      { label: 'Website Settings', to: '/admin/settings', icon: Settings, perms: ['website:settings'] },
      { label: 'Theme Management', to: '/admin/themes', icon: Palette, perms: ['themes:manage', 'website:settings'] },
      { label: 'Announcements', to: '/admin/announcements', icon: Megaphone, perms: ['announcements:manage', 'dashboard:view'] },
      { label: 'Notifications', to: '/admin/notifications', icon: Bell, perms: ['notifications:manage'] },
      { label: 'Email Monitoring', to: '/admin/emails', icon: MailCheck, perms: ['emails:view'] },
      { label: 'FAQ Management', to: '/admin/faqs', icon: BookOpenCheck, perms: ['faqs:manage', 'ai:view'] },
    ],
  },
  {
    title: 'AI Management',
    items: [
      { label: 'Dearly Guide AI', to: '/admin/ai-assistant', icon: Bot, perms: ['ai:view', 'ai:manage'] },
    ],
  },
  {
    title: 'Security & System',
    items: [
      { label: 'Audit & Security', to: '/admin/audit-logs?tab=security', icon: Lock, perms: ['security:view', 'audit:view'] },
      { label: 'Storage & Backups', to: '/admin/storage', icon: Database, perms: ['storage:view', 'backups:create'] },
      { label: 'System Health', to: '/admin/system-health', icon: Activity, perms: ['health:view', 'dashboard:view'] },
      { label: 'Admin Profile', to: '/admin/profile', icon: Shield, perms: ['dashboard:view', 'users:view', 'reports:view'] },
    ],
  },
];

export default function AdminLayout() {
  const { adminUser, loading, accessDenied, hasPerm, dashboardTheme, toggleDashboardTheme, adminLogout } =
    useAdminAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F5F7] text-[#3B2D32]">
        <div className="text-center space-y-2">
          <Sparkles className="w-6 h-6 mx-auto text-[#C98FA5] animate-pulse" />
          <p className="text-sm font-medium">Verifying administrator credentials...</p>
        </div>
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F5F7] px-4 text-[#2E2428]">
        <div className="max-w-md w-full rounded-3xl bg-white border border-[#E8B8C8]/60 shadow-lg p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#F6DCE5] text-[#B36683] flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="font-serif text-2xl font-semibold">Access Denied (403)</h1>
          <p className="text-sm text-[#6E5C63]">
            This area is restricted to authorised Dearly administrators. Your current account does not have administrator permissions.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <Link
              to="/app"
              className="rounded-full bg-[#C98FA5] text-white px-5 py-2 text-xs font-medium hover:opacity-90"
            >
              Return to My Sanctuary
            </Link>
            <Link
              to="/admin/login"
              className="rounded-full border border-[#E8B8C8] px-5 py-2 text-xs font-medium text-[#5A474E] hover:bg-[#F6DCE5]/40"
            >
              Sign in as Admin
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!adminUser) {
    return <Navigate to="/admin/login" state={{ from: location.pathname }} replace />;
  }

  const isDark = dashboardTheme === 'dark';

  const handleSignOut = async () => {
    await adminLogout();
    navigate('/admin/login');
  };

  const renderNavLinks = (mobile = false) => (
    <div className="space-y-4 py-3">
      {SIDEBAR_GROUPS.map((group) => {
        const visibleItems = group.items.filter((item) => !item.perms || hasPerm(...item.perms));
        if (visibleItems.length === 0) return null;

        return (
          <div key={group.title} className="px-2.5">
            {(!collapsed || mobile) && (
              <p
                className={`px-2.5 mb-1 text-[10px] font-semibold uppercase tracking-wider ${
                  isDark ? 'text-[#B89CA7]' : 'text-[#8F7A82]'
                }`}
              >
                {group.title}
              </p>
            )}
            <div className="space-y-0.5">
              {visibleItems.map((item) => {
                const Icon = item.icon;
                const currentFull = `${location.pathname}${location.search}`;
                const active =
                  item.to.includes('?') ? currentFull === item.to : location.pathname === item.to && !location.search;

                return (
                  <NavLink
                    key={item.to + item.label}
                    to={item.to}
                    onClick={() => mobile && setMobileOpen(false)}
                    title={collapsed && !mobile ? item.label : undefined}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition ${
                      active
                        ? 'bg-[#C98FA5] text-white shadow-sm'
                        : isDark
                          ? 'text-[#E7DCE1] hover:bg-[#2A2029]'
                          : 'text-[#4B3B41] hover:bg-[#F6DCE5]/55'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {(!collapsed || mobile) && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div
      className={`min-h-screen flex ${
        isDark ? 'bg-[#121016] text-[#F3ECF0]' : 'bg-[#F7F4F6] text-[#2E2428]'
      } transition-colors`}
    >
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col border-r shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[74px]' : 'w-64'
        } ${isDark ? 'bg-[#1A1520] border-[#322634]' : 'bg-white border-[#EADCE2]'}`}
      >
        <div
          className={`h-16 px-4 flex items-center justify-between border-b ${
            isDark ? 'border-[#322634]' : 'border-[#EADCE2]'
          }`}
        >
          <Link to="/admin/dashboard" className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#E8B8C8] to-[#C98FA5] text-white flex items-center justify-center shrink-0 shadow-sm">
              <Heart className="w-4 h-4 fill-white" />
            </span>
            {!collapsed && (
              <div className="min-w-0">
                <p className="font-serif font-semibold text-base leading-none">Dearly</p>
                <p className={`text-[10px] mt-0.5 ${isDark ? 'text-[#C98FA5]' : 'text-[#A66D83]'}`}>
                  Admin Studio
                </p>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className={`p-1.5 rounded-lg transition ${
              isDark ? 'hover:bg-[#2A2029] text-[#C8B8BF]' : 'hover:bg-[#F6DCE5]/60 text-[#7A646C]'
            }`}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">{renderNavLinks(false)}</div>

        <div className={`p-3 border-t text-xs ${isDark ? 'border-[#322634]' : 'border-[#EADCE2]'}`}>
          <button
            type="button"
            onClick={handleSignOut}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl font-medium transition ${
              isDark ? 'text-rose-300 hover:bg-[#2D1B24]' : 'text-rose-700 hover:bg-rose-50'
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/45" onClick={() => setMobileOpen(false)} />
          <aside
            className={`relative z-10 w-72 max-w-[82vw] h-full flex flex-col border-r ${
              isDark ? 'bg-[#1A1520] border-[#322634]' : 'bg-white border-[#EADCE2]'
            }`}
          >
            <div className="h-16 px-4 flex items-center justify-between border-b border-inherit">
              <div className="flex items-center gap-2">
                <Heart className="w-5 h-5 text-[#C98FA5]" />
                <span className="font-serif font-semibold">Dearly Admin Studio</span>
              </div>
              <button type="button" onClick={() => setMobileOpen(false)} className="p-1.5 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{renderNavLinks(true)}</div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header
          className={`h-16 px-4 sm:px-6 border-b flex items-center justify-between gap-3 sticky top-0 z-30 backdrop-blur-md ${
            isDark ? 'bg-[#1A1520]/90 border-[#322634]' : 'bg-white/90 border-[#EADCE2]'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-inherit"
              aria-label="Open admin menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
                isDark ? 'bg-[#2C1F2B] text-[#E8B8C8]' : 'bg-[#F6DCE5]/70 text-[#8F5068]'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              {ADMIN_ROLE_LABELS[adminUser.role] || adminUser.role}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={toggleDashboardTheme}
              className={`p-2 rounded-xl border text-xs flex items-center gap-1.5 transition ${
                isDark
                  ? 'border-[#3B2D3E] bg-[#241C2B] text-[#EBD7DF] hover:bg-[#2E2436]'
                  : 'border-[#EADCE2] bg-[#FAF7F8] text-[#524047] hover:bg-[#F6DCE5]/45'
              }`}
              title={`Switch to ${isDark ? 'Light' : 'Dark'} Admin Theme`}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span className="hidden md:inline">{isDark ? 'Light Mode' : 'Dark Mode'}</span>
            </button>

            <Link
              to="/admin/profile"
              className={`flex items-center gap-2 rounded-full pl-1.5 pr-3 py-1 border transition ${
                isDark
                  ? 'border-[#3B2D3E] bg-[#241C2B] hover:bg-[#2E2436]'
                  : 'border-[#EADCE2] bg-[#FAF7F8] hover:bg-[#F6DCE5]/45'
              }`}
            >
              <div className="w-7 h-7 rounded-full overflow-hidden bg-[#E8B8C8] text-white flex items-center justify-center text-xs font-semibold">
                {adminUser.avatarUrl ? (
                  <img
                    src={resolveMediaUrl(adminUser.avatarUrl)}
                    alt={adminUser.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  (adminUser.name || 'A')[0].toUpperCase()
                )}
              </div>
              <span className="text-xs font-medium hidden sm:inline">{adminUser.name}</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
