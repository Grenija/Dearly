import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AdminAuthProvider } from './context/AdminAuthContext';
import { ToastProvider } from './context/ToastContext';
import { ProtectedRoute } from './components/UI';
import AppLayout from './layouts/AppLayout';
import AdminLayout from './layouts/AdminLayout';
import { LumiCompanion } from './components/lumi';
import OnboardingModal from './components/OnboardingModal';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import VerifyEmailPage from './pages/VerifyEmailPage';
import LegalPage from './pages/LegalPage';
import PublicTimelinePage from './pages/PublicTimelinePage';
import PublicLetterPage from './pages/PublicLetterPage';
import PublicProfilePage from './pages/PublicProfilePage';
import CustomiseProfilePage from './pages/CustomiseProfilePage';

import DashboardPage from './pages/DashboardPage';
import MyMemoriesPage from './pages/MyMemoriesPage';
import MyLifePage from './pages/MyLifePage';
import MyCollectionsPage from './pages/MyCollectionsPage';
import LettersHubPage from './pages/LettersHubPage';
import RecapsPage from './pages/RecapsPage';
import YearbooksPage from './pages/YearbooksPage';
import CalendarPage from './pages/CalendarPage';
import NotificationsPage from './pages/NotificationsPage';
import ProfileSettingsPage from './pages/ProfileSettingsPage';
import SearchPage from './pages/SearchPage';

import WrappedPage from './pages/WrappedPage';
import HabitsPage from './pages/HabitsPage';
import TimeMachinePage from './pages/TimeMachinePage';
import StorageRecyclePage from './pages/StorageRecyclePage';
import ThemeSettingsPage from './pages/ThemeSettingsPage';
import DiscoverPeoplePage from './pages/DiscoverPeoplePage';
import ConnectionsPage from './pages/ConnectionsPage';
import PrivacySettingsPage from './pages/PrivacySettingsPage';
import HelpCentrePage from './pages/HelpCentrePage';

import AdminLoginPage from './pages/admin/AdminLoginPage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminAnalyticsPage from './pages/admin/AdminAnalyticsPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import AdminUserDetailPage from './pages/admin/AdminUserDetailPage';
import AdminAdminsPage from './pages/admin/AdminAdminsPage';
import AdminReportsPage from './pages/admin/AdminReportsPage';
import AdminContentPage from './pages/admin/AdminContentPage';
import AdminCommunityPage from './pages/admin/AdminCommunityPage';
import { AdminWebsiteSettingsPage, AdminThemesPage } from './pages/admin/AdminWebsiteSettingsPage';
import { AdminAnnouncementsPage, AdminNotificationsPage, AdminEmailsPage } from './pages/admin/AdminCommsPage';
import { AdminAiPage, AdminFaqsPage } from './pages/admin/AdminAiFaqPage';
import {
  AdminStorageBackupsPage,
  AdminSystemHealthPage,
  AdminAuditLogsPage,
  AdminProfilePage,
} from './pages/admin/AdminSystemPage';

function AdminPortalProviderWrapper() {
  return (
    <AdminAuthProvider>
      <Outlet />
    </AdminAuthProvider>
  );
}

function GlobalGuideHost() {
  const { user } = useAuth();
  const location = useLocation();
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [guideOpenSignal, setGuideOpenSignal] = useState(0);

  useEffect(() => {
    if (
      user &&
      !location.pathname.startsWith('/admin') &&
      user.hasSeenOnboarding === false &&
      !user.onboardingProgress?.dismissedPermanent
    ) {
      setOnboardingOpen(true);
    }
  }, [user, location.pathname]);

  if (!user || location.pathname.startsWith('/admin')) return null;

  return (
    <>
      <OnboardingModal
        open={onboardingOpen}
        onClose={() => setOnboardingOpen(false)}
        onOpenGuide={() => setGuideOpenSignal((n) => n + 1)}
      />
      <LumiCompanion
        openSignal={guideOpenSignal}
        onOpenOnboarding={() => setOnboardingOpen(true)}
      />
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/timeline/:slug" element={<PublicTimelinePage />} />
            <Route path="/letter/:slug" element={<PublicLetterPage />} />
            <Route path="/profile/:username" element={<PublicProfilePage />} />
            <Route path="/discover" element={<DiscoverPeoplePage />} />
            <Route path="/about" element={<LegalPage pageKey="about" />} />
            <Route path="/privacy" element={<LegalPage pageKey="privacy" />} />
            <Route path="/terms" element={<LegalPage pageKey="terms" />} />
            <Route path="/contact" element={<LegalPage pageKey="contact" />} />

            {/* Protected Sanctuary Routes */}
            <Route
              path="/app"
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<DashboardPage />} />

              {/* Consolidated Navigation Hubs */}
              <Route path="memories" element={<MyMemoriesPage />} />
              <Route path="life" element={<MyLifePage />} />
              <Route path="collections" element={<MyCollectionsPage />} />
              <Route path="letters" element={<LettersHubPage />} />

              {/* Legacy Sub-Feature Routes Preserved via Tab Deep-Link Redirects */}
              <Route path="diary" element={<Navigate to="/app/memories?tab=journal" replace />} />
              <Route path="gallery" element={<Navigate to="/app/memories?tab=gallery" replace />} />
              <Route path="voice-notes" element={<Navigate to="/app/memories?tab=voice" replace />} />
              <Route path="memory-jar" element={<Navigate to="/app/memories?tab=jar" replace />} />
              <Route path="on-this-day" element={<Navigate to="/app/memories?tab=on-this-day" replace />} />
              <Route path="timelines" element={<Navigate to="/app/memories?tab=timeline" replace />} />

              <Route path="books" element={<Navigate to="/app/life?tab=reading" replace />} />
              <Route path="media" element={<Navigate to="/app/life?tab=media" replace />} />
              <Route path="chapters" element={<Navigate to="/app/life?tab=chapters" replace />} />
              <Route path="milestones" element={<Navigate to="/app/life?tab=milestones" replace />} />
              <Route path="bucket-list" element={<Navigate to="/app/life?tab=bucket" replace />} />
              <Route path="vision-board" element={<Navigate to="/app/life?tab=vision-board" replace />} />

              <Route path="favorites" element={<Navigate to="/app/collections?tab=little-things" replace />} />
              <Route path="soundtrack" element={<Navigate to="/app/collections?tab=soundtrack" replace />} />

              <Route path="inbox" element={<Navigate to="/app/letters?tab=received" replace />} />
              <Route path="time-capsule" element={<Navigate to="/app/letters?tab=future-me" replace />} />
              <Route path="birthday" element={<Navigate to="/app/letters?tab=birthday" replace />} />
              <Route path="capsules" element={<Navigate to="/app/letters?tab=capsules" replace />} />

              {/* Companion Utilities & Profile */}
              <Route path="recaps" element={<RecapsPage />} />
              <Route path="yearbooks" element={<YearbooksPage />} />
              <Route path="calendar" element={<CalendarPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="settings" element={<ProfileSettingsPage />} />
              <Route path="profile" element={<Navigate to="/app/settings" replace />} />
              <Route path="profile/customise" element={<CustomiseProfilePage />} />
              <Route path="my-profile" element={<PublicProfilePage />} />
              <Route path="discover" element={<DiscoverPeoplePage />} />
              <Route path="followers" element={<ConnectionsPage />} />
              <Route path="following" element={<ConnectionsPage />} />
              <Route path="privacy-settings" element={<PrivacySettingsPage />} />
              <Route path="search" element={<SearchPage />} />
              <Route path="wrapped" element={<WrappedPage />} />
              <Route path="habits" element={<HabitsPage />} />
              <Route path="time-machine" element={<TimeMachinePage />} />
              <Route path="storage" element={<StorageRecyclePage />} />
              <Route path="themes" element={<ThemeSettingsPage />} />
              <Route path="help" element={<HelpCentrePage />} />
            </Route>

            {/* Separate Protected Admin Studio Routes */}
            <Route path="/admin" element={<AdminPortalProviderWrapper />}>
              <Route path="login" element={<AdminLoginPage />} />
              <Route element={<AdminLayout />}>
                <Route index element={<Navigate to="/admin/dashboard" replace />} />
                <Route path="dashboard" element={<AdminDashboardPage />} />
                <Route path="analytics" element={<AdminAnalyticsPage />} />
                <Route path="users" element={<AdminUsersPage />} />
                <Route path="users/:id" element={<AdminUserDetailPage />} />
                <Route path="admins" element={<AdminAdminsPage />} />
                <Route path="reports" element={<AdminReportsPage />} />
                <Route path="content" element={<AdminContentPage />} />
                <Route path="community" element={<AdminCommunityPage />} />
                <Route path="announcements" element={<AdminAnnouncementsPage />} />
                <Route path="notifications" element={<AdminNotificationsPage />} />
                <Route path="emails" element={<AdminEmailsPage />} />
                <Route path="ai-assistant" element={<AdminAiPage />} />
                <Route path="faqs" element={<AdminFaqsPage />} />
                <Route path="storage" element={<AdminStorageBackupsPage />} />
                <Route path="system-health" element={<AdminSystemHealthPage />} />
                <Route path="audit-logs" element={<AdminAuditLogsPage />} />
                <Route path="settings" element={<AdminWebsiteSettingsPage />} />
                <Route path="themes" element={<AdminThemesPage />} />
                <Route path="profile" element={<AdminProfilePage />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <GlobalGuideHost />
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
