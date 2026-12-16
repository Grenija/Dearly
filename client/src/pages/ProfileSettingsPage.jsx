import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { Camera, Download, HardDrive, Loader2, Lock, LogOut, Save, Shield, ShieldCheck, Trash2, User as UserIcon } from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Modal } from '../components/UI';
import { DEARLY_THEMES, applyThemeAttributes, resolveThemeAndMode } from '../utils/themes';
import GoogleAuthButton from '../components/GoogleAuthButton';

export default function ProfileSettingsPage() {
  const { user, updateUserState, refreshUser, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    username: user?.username || '',
    bio: user?.bio || '',
    birthday: user?.birthday ? user.birthday.slice(0, 10) : '',
    accountPrivacy: user?.accountPrivacy || 'public',
    birthdayVisibility: user?.birthdayVisibility || 'only_me',
  });
  const [avatarFile, setAvatarFile] = useState(null);

  const [prefs, setPrefs] = useState({
    emailNotifications: user?.preferences?.emailNotifications ?? true,
    milestoneReminders: user?.preferences?.milestoneReminders ?? true,
    birthdayReminders: user?.preferences?.birthdayReminders ?? true,
    anniversaryReminders: user?.preferences?.anniversaryReminders ?? true,
    letterUnlockAlerts: user?.preferences?.letterUnlockAlerts ?? true,
    monthlyRecapAlerts: user?.preferences?.monthlyRecapAlerts ?? true,
    yearlyRecapAlerts: user?.preferences?.yearlyRecapAlerts ?? true,
    readingGoalReminders: user?.preferences?.readingGoalReminders ?? true,
    habitReminders: user?.preferences?.habitReminders ?? true,
    defaultVisibility: user?.preferences?.defaultVisibility || 'private',
    ...(() => {
      const resolved = resolveThemeAndMode(user?.preferences?.theme, user?.preferences?.themeMode);
      return { theme: resolved.theme, themeMode: resolved.mode };
    })(),
    yearlyReadingGoal: user?.preferences?.yearlyReadingGoal || 12,
    monthlyReadingGoal: user?.preferences?.monthlyReadingGoal || 2,
    recycleBinRetentionDays: user?.preferences?.recycleBinRetentionDays || 30,
  });

  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [linkPwForm, setLinkPwForm] = useState({ password: '', confirmPassword: '' });
  const [linkGooglePw, setLinkGooglePw] = useState('');
  const [unlinkProofPw, setUnlinkProofPw] = useState('');

  // 2FA State
  const [twoFaSetup, setTwoFaSetup] = useState(null);
  const [twoFaCode, setTwoFaCode] = useState('');

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('name', profileForm.name);
      fd.append('username', profileForm.username);
      fd.append('bio', profileForm.bio);
      fd.append('birthday', profileForm.birthday);
      fd.append('accountPrivacy', profileForm.accountPrivacy);
      fd.append('birthdayVisibility', profileForm.birthdayVisibility);
      fd.append('preferences', JSON.stringify(prefs));
      if (avatarFile) fd.append('avatar', avatarFile);

      const { data } = await api.put('/auth/profile', fd);
      updateUserState(data.user);
      setAvatarFile(null);
      showToast('Profile & preferences saved ♡');
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/auth/change-password', pwForm);
      setPwForm({ currentPassword: '', newPassword: '' });
      showToast('Password updated safely.');
    } catch (err) {
      showToast(err.response?.data?.message || 'Password change failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLinkPassword = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.post('/auth/link-password', linkPwForm);
      updateUserState(data.user);
      setLinkPwForm({ password: '', confirmPassword: '' });
      showToast(data.message);
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not link password.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUnlinkPassword = async () => {
    if (!unlinkProofPw) {
      showToast('Enter your current password to confirm unlinking.', 'error');
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.post('/auth/unlink-password', { currentPassword: unlinkProofPw });
      updateUserState(data.user);
      setUnlinkProofPw('');
      showToast(data.message);
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not unlink password.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUnlinkGoogle = async () => {
    if (!unlinkProofPw) {
      showToast('Enter your current password to disconnect Google.', 'error');
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.post('/auth/unlink-google', { currentPassword: unlinkProofPw });
      updateUserState(data.user);
      setUnlinkProofPw('');
      showToast(data.message);
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not disconnect Google.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSetup2FA = async () => {
    try {
      const { data } = await api.post('/auth/2fa/setup');
      setTwoFaSetup(data);
    } catch {
      showToast('Could not initiate 2FA setup.', 'error');
    }
  };

  const handleEnable2FA = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/auth/2fa/enable', { code: twoFaCode });
      updateUserState(data.user);
      setTwoFaSetup(null);
      setTwoFaCode('');
      showToast('Two-factor authentication enabled ♡');
    } catch (err) {
      showToast(err.response?.data?.message || 'Invalid 2FA code.', 'error');
    }
  };

  const handleDisable2FA = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/auth/2fa/disable', { code: twoFaCode });
      updateUserState(data.user);
      setTwoFaCode('');
      showToast('Two-factor authentication disabled.');
    } catch (err) {
      showToast(err.response?.data?.message || 'Invalid 2FA code.', 'error');
    }
  };

  const handleExportData = async () => {
    try {
      const res = await api.get('/auth/export-data', { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dearly-archive-${user?.username || 'me'}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Personal archive exported ♡');
    } catch {
      showToast('Export failed.', 'error');
    }
  };

  const handleDeleteAccount = async () => {
    try {
      await api.delete('/auth/account');
      await logout();
      showToast('Your account has been deleted.');
      navigate('/');
    } catch {
      showToast('Could not delete account.', 'error');
    }
  };

  return (
    <div className="space-y-8 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl text-cocoa">Account Setting</h1>
          <p className="text-sm text-muted">
            Manage your personal information, login &amp; security, account discoverability, appearance, and notifications.
          </p>
        </div>
        <Link to={`/profile/${user?.username}`} className="dearly-btn-soft text-xs">
          View My Profile
        </Link>
      </div>

      {/* Personal Information Header Card */}
      <section className="dearly-card p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-6">
        <div className="relative">
          {user?.avatarUrl ? (
            <img
              src={resolveMediaUrl(user.avatarUrl)}
              alt={user.name}
              className="w-24 h-24 rounded-full object-cover border-4 border-blush shadow-sm"
            />
          ) : (
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-blush to-lavender flex items-center justify-center border-4 border-white shadow-sm">
              <UserIcon className="w-10 h-10 text-dusty" />
            </div>
          )}
          <label className="absolute bottom-0 right-0 p-2 rounded-full bg-dusty text-cream cursor-pointer shadow hover:brightness-105">
            <Camera className="w-3.5 h-3.5" />
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
              className="hidden"
            />
          </label>
        </div>

        <div className="flex-1 text-center sm:text-left space-y-1">
          <h2 className="font-serif text-2xl text-cocoa">{user?.name}</h2>
          <p className="text-sm text-dusty">@{user?.username}</p>
          <p className="text-xs text-muted">
            {user?.email}{' '}
            <span
              className={`ml-1 px-2 py-0.5 rounded-full text-[10px] ${
                user?.isEmailVerified ? 'bg-sage/60 text-cocoa' : 'bg-rose-100 text-rose-700'
              }`}
            >
              {user?.isEmailVerified ? 'Verified' : 'Unverified'}
            </span>
          </p>
          {user?.bio ? (
            <p className="text-sm text-cocoa/80 max-w-xl pt-1">{user.bio}</p>
          ) : (
            <p className="text-xs italic text-muted pt-1">No biography added yet — entirely optional.</p>
          )}
          <div className="flex flex-wrap justify-center sm:justify-start gap-2 pt-1 text-xs text-muted">
            <span>Joined {user?.createdAt ? format(new Date(user.createdAt), 'MMMM yyyy') : ''}</span>
            {user?.authProviders?.google?.id && (
              <span className="px-2 py-0.5 rounded-full bg-blush/60 text-cocoa">Google Linked</span>
            )}
            {user?.hasPassword && (
              <span className="px-2 py-0.5 rounded-full bg-sage/60 text-cocoa">Password Enabled</span>
            )}
          </div>
          {avatarFile && (
            <p className="text-xs text-dusty font-medium pt-1">
              New avatar selected ({avatarFile.name}) — click Save Changes below to apply.
            </p>
          )}
        </div>
      </section>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Personal Info, Appearance & Notifications */}
        <form onSubmit={handleSaveProfile} className="lg:col-span-7 dearly-card p-6 space-y-5">
          <h2 className="font-serif text-2xl text-cocoa">1. Personal Info, Appearance &amp; Notifications</h2>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted block mb-1">Display Name</label>
              <input
                type="text"
                required
                value={profileForm.name}
                onChange={(e) => setProfileForm((f) => ({ ...f, name: e.target.value }))}
                className="dearly-input"
              />
            </div>
            <div>
              <label className="text-xs text-muted block mb-1">Username</label>
              <input
                type="text"
                required
                value={profileForm.username}
                onChange={(e) => setProfileForm((f) => ({ ...f, username: e.target.value }))}
                className="dearly-input"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs text-muted">Short Biography (optional)</label>
              <div className="flex items-center gap-2 text-[11px] text-muted">
                <span>{profileForm.bio.length}/300</span>
                {profileForm.bio && (
                  <button
                    type="button"
                    onClick={() => setProfileForm((f) => ({ ...f, bio: '' }))}
                    className="text-dusty hover:underline"
                  >
                    Clear Bio
                  </button>
                )}
              </div>
            </div>
            <textarea
              rows={2}
              maxLength={300}
              value={profileForm.bio}
              onChange={(e) => setProfileForm((f) => ({ ...f, bio: e.target.value }))}
              placeholder="Write a little something about yourself..."
              className="dearly-input"
            />
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-muted block mb-1">Account Discoverability</label>
              <select
                value={profileForm.accountPrivacy}
                onChange={(e) => setProfileForm((f) => ({ ...f, accountPrivacy: e.target.value }))}
                className="dearly-input"
              >
                <option value="public">Public Account</option>
                <option value="private">Private Account</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-muted block mb-1">Birthday Visibility</label>
              <select
                value={profileForm.birthdayVisibility}
                onChange={(e) => setProfileForm((f) => ({ ...f, birthdayVisibility: e.target.value }))}
                className="dearly-input"
              >
                <option value="only_me">Only Me</option>
                <option value="followers">Followers</option>
                <option value="public">Public</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-muted block mb-1">Default New Memory Visibility</label>
              <select
                value={prefs.defaultVisibility}
                onChange={(e) => setPrefs((p) => ({ ...p, defaultVisibility: e.target.value }))}
                className="dearly-input"
              >
                <option value="private">Only Me</option>
                <option value="public">Public</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted block mb-1">Birthday (optional)</label>
              <input
                type="date"
                value={profileForm.birthday}
                onChange={(e) => setProfileForm((f) => ({ ...f, birthday: e.target.value }))}
                className="dearly-input"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-muted block mb-1">Yearly Reading Goal</label>
              <input
                type="number"
                min="1"
                value={prefs.yearlyReadingGoal}
                onChange={(e) => setPrefs((p) => ({ ...p, yearlyReadingGoal: Number(e.target.value) }))}
                className="dearly-input"
              />
            </div>
            <div>
              <label className="text-xs text-muted block mb-1">Monthly Reading Goal</label>
              <input
                type="number"
                min="1"
                value={prefs.monthlyReadingGoal}
                onChange={(e) => setPrefs((p) => ({ ...p, monthlyReadingGoal: Number(e.target.value) }))}
                className="dearly-input"
              />
            </div>
            <div>
              <label className="text-xs text-muted block mb-1">Recycle Bin Days</label>
              <input
                type="number"
                min="1"
                max="365"
                value={prefs.recycleBinRetentionDays}
                onChange={(e) => setPrefs((p) => ({ ...p, recycleBinRetentionDays: Number(e.target.value) }))}
                className="dearly-input"
              />
            </div>
          </div>

          {/* 12 Themes (Light & Dark Mode) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs text-muted">Sanctuary Theme ({prefs.themeMode === 'dark' ? 'Dark' : 'Light'} Mode)</label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const nextMode = prefs.themeMode === 'dark' ? 'light' : 'dark';
                    const fallbackTheme = nextMode === 'dark' ? 'midnight-rose' : 'blush';
                    setPrefs((p) => ({ ...p, themeMode: nextMode, theme: fallbackTheme }));
                    applyThemeAttributes(fallbackTheme, nextMode);
                  }}
                  className="text-xs text-dusty hover:underline"
                >
                  Switch to {prefs.themeMode === 'dark' ? 'Light' : 'Dark'} Mode
                </button>
                <Link to="/app/themes" className="text-xs text-muted hover:text-cocoa underline">
                  Full Theme Studio
                </Link>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {DEARLY_THEMES.filter((t) => t.mode === prefs.themeMode).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setPrefs((p) => ({ ...p, theme: t.id, themeMode: t.mode }));
                    applyThemeAttributes(t.id, t.mode);
                  }}
                  className={`p-2.5 rounded-2xl border text-xs flex items-center gap-2 transition ${
                    prefs.theme === t.id ? 'border-dusty bg-white ring-1 ring-dusty' : 'border-roseSoft/40 bg-cream'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full border border-cocoa/20 shrink-0"
                    style={{ backgroundColor: t.accent }}
                  />
                  <span className="truncate">{t.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Notification Checkboxes */}
          <div className="grid sm:grid-cols-2 gap-2 pt-1 text-xs text-cocoa">
            {[
              ['emailNotifications', 'Email notifications'],
              ['milestoneReminders', 'Milestone reminders'],
              ['birthdayReminders', 'Birthday reminders'],
              ['anniversaryReminders', 'Anniversary reminders'],
              ['letterUnlockAlerts', 'Future letter unlock alerts'],
              ['monthlyRecapAlerts', 'Monthly recap alerts'],
              ['yearlyRecapAlerts', 'Yearly recap alerts'],
              ['readingGoalReminders', 'Reading goal reminders'],
              ['habitReminders', 'Self-care habit reminders'],
            ].map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs[key]}
                  onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.checked }))}
                />
                {label}
              </label>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button type="submit" disabled={saving} className="dearly-btn-primary">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Save className="w-4 h-4" /> Save Account Setting</>}
            </button>
          </div>
        </form>

        {/* Security, 2FA & Data Column */}
        <div className="lg:col-span-5 space-y-6">
          {user?.hasPassword ? (
            <form onSubmit={handleChangePassword} className="dearly-card p-6 space-y-3">
              <h2 className="font-serif text-xl text-cocoa flex items-center gap-2">
                <Lock className="w-4 h-4 text-dusty" /> Change Password
              </h2>
              <input
                type="password"
                required
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm((p) => ({ ...p, currentPassword: e.target.value }))}
                placeholder="Current password"
                className="dearly-input"
              />
              <input
                type="password"
                required
                minLength={8}
                value={pwForm.newPassword}
                onChange={(e) => setPwForm((p) => ({ ...p, newPassword: e.target.value }))}
                placeholder="New password (8+ chars, letters & numbers)"
                className="dearly-input"
              />
              <button type="submit" disabled={saving} className="dearly-btn-soft w-full">
                Update Password
              </button>
            </form>
          ) : (
            <form onSubmit={handleLinkPassword} className="dearly-card p-6 space-y-3">
              <h2 className="font-serif text-xl text-cocoa flex items-center gap-2">
                <Lock className="w-4 h-4 text-dusty" /> Link Email & Password Sign-In
              </h2>
              <p className="text-xs text-muted">
                You signed up with Google. Add a password so you can also sign in with email or username.
              </p>
              <input
                type="password"
                required
                minLength={8}
                value={linkPwForm.password}
                onChange={(e) => setLinkPwForm((p) => ({ ...p, password: e.target.value }))}
                placeholder="Create password"
                className="dearly-input"
              />
              <input
                type="password"
                required
                value={linkPwForm.confirmPassword}
                onChange={(e) => setLinkPwForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                placeholder="Confirm password"
                className="dearly-input"
              />
              <button type="submit" disabled={saving} className="dearly-btn-soft w-full">
                Link Password Login
              </button>
            </form>
          )}

          {/* Connected Sign-In Methods */}
          <div className="dearly-card p-6 space-y-3">
            <h2 className="font-serif text-xl text-cocoa">Connected Sign-In Methods</h2>
            <p className="text-xs text-muted">
              All methods share one unified Dearly sanctuary. Keep at least one active sign-in method.
            </p>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between rounded-xl bg-cream px-3 py-2 border border-roseSoft/40">
                <span>Dearly Email & Password</span>
                <span className="font-medium text-cocoa">{user?.hasPassword ? 'Connected' : 'Not set'}</span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-cream px-3 py-2 border border-roseSoft/40">
                <span>Google Account</span>
                <span className="font-medium text-cocoa">
                  {user?.authProviders?.google?.id ? user.authProviders.google.email || 'Connected' : 'Not linked'}
                </span>
              </div>
            </div>
            {!user?.authProviders?.google?.id && (
              <div className="space-y-2.5 pt-2 border-t border-roseSoft/30">
                <p className="text-xs text-cocoa font-medium">Connect your Google Account safely</p>
                {user?.hasPassword && (
                  <input
                    type="password"
                    value={linkGooglePw}
                    onChange={(e) => setLinkGooglePw(e.target.value)}
                    placeholder="Enter current password to verify ownership first"
                    className="dearly-input text-xs"
                  />
                )}
                <GoogleAuthButton
                  mode="link"
                  label="Connect Google Account"
                  currentPassword={linkGooglePw}
                  disabled={Boolean(user?.hasPassword && !linkGooglePw.trim())}
                  onLinked={() => setLinkGooglePw('')}
                />
              </div>
            )}
            {(user?.hasPassword && user?.authProviders?.google?.id) && (
              <div className="space-y-2 pt-2 border-t border-roseSoft/30">
                <input
                  type="password"
                  value={unlinkProofPw}
                  onChange={(e) => setUnlinkProofPw(e.target.value)}
                  placeholder="Confirm current password to unlink a method"
                  className="dearly-input text-xs"
                />
                <div className="flex gap-2">
                  <button type="button" onClick={handleUnlinkGoogle} className="dearly-btn-soft flex-1 text-xs">
                    Disconnect Google
                  </button>
                  <button type="button" onClick={handleUnlinkPassword} className="dearly-btn-soft flex-1 text-xs">
                    Remove Password
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Two-Factor Authentication */}
          <div className="dearly-card p-6 space-y-3">
            <h2 className="font-serif text-xl text-cocoa flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-dusty" /> Two-Factor Authentication
            </h2>
            {user?.twoFactor?.enabled ? (
              <form onSubmit={handleDisable2FA} className="space-y-3">
                <p className="text-xs text-emerald-700 bg-sage/50 rounded-xl px-3 py-2">
                  2FA is active on your sanctuary account.
                </p>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={twoFaCode}
                  onChange={(e) => setTwoFaCode(e.target.value)}
                  placeholder="Enter 6-digit code to disable"
                  className="dearly-input text-center"
                />
                <button type="submit" className="dearly-btn-soft w-full text-xs text-rose-600">
                  Disable 2FA
                </button>
              </form>
            ) : twoFaSetup ? (
              <form onSubmit={handleEnable2FA} className="space-y-3">
                <p className="text-xs text-muted">
                  Add this secret key to Google Authenticator, 1Password, or Authy, then enter the 6-digit code:
                </p>
                <div className="rounded-xl bg-cream border border-roseSoft/50 p-3 text-xs font-mono break-all select-all text-cocoa">
                  {twoFaSetup.secret}
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={twoFaCode}
                  onChange={(e) => setTwoFaCode(e.target.value)}
                  placeholder="6-digit authenticator code"
                  className="dearly-input text-center tracking-widest"
                />
                <button type="submit" className="dearly-btn-primary w-full text-xs">
                  Verify & Enable 2FA
                </button>
              </form>
            ) : (
              <>
                <p className="text-xs text-muted">Add an extra TOTP authenticator step when signing in.</p>
                <button type="button" onClick={handleSetup2FA} className="dearly-btn-soft w-full text-xs">
                  Enable Two-Factor Authentication
                </button>
              </>
            )}
          </div>

          <div className="dearly-card p-6 space-y-3">
            <h2 className="font-serif text-xl text-cocoa">Privacy, Backups &amp; Account Management</h2>
            <Link to="/app/privacy-settings" className="dearly-btn-soft w-full text-xs">
              <Shield className="w-4 h-4 text-dusty" /> Privacy Settings &amp; Blocked Accounts
            </Link>
            <Link to="/app/storage" className="dearly-btn-soft w-full text-xs">
              <HardDrive className="w-4 h-4 text-dusty" /> Manage Storage &amp; Recycle Bin
            </Link>
            <button type="button" onClick={handleExportData} className="dearly-btn-soft w-full text-xs">
              <Download className="w-4 h-4 text-dusty" /> Export Personal Data (JSON)
            </button>
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/');
              }}
              className="dearly-btn-soft w-full text-xs"
            >
              <LogOut className="w-4 h-4 text-dusty" /> Sign Out
            </button>
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="w-full rounded-full border border-rose-200 px-4 py-2 text-xs text-rose-600 hover:bg-rose-50 transition flex items-center justify-center gap-2"
            >
              <Trash2 className="w-4 h-4" /> Delete Account
            </button>
          </div>
        </div>
      </div>

      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete Your Sanctuary?">
        <div className="space-y-4">
          <p className="text-sm text-cocoa/85">
            This permanently removes your profile, diary entries, photographs, voice notes, trackers, and time capsules.
            This action cannot be undone.
          </p>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setDeleteOpen(false)} className="dearly-btn-soft">
              Keep My Sanctuary
            </button>
            <button
              type="button"
              onClick={handleDeleteAccount}
              className="rounded-full bg-rose-500 text-white px-5 py-2.5 text-sm font-medium hover:bg-rose-600"
            >
              Permanently Delete
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
