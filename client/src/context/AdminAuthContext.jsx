import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../services/api';

const AdminAuthContext = createContext(null);

export const ADMIN_ROLE_LABELS = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  moderator: 'Moderator',
  support_admin: 'Support Admin',
};

export function isAdminRoleClient(role = '') {
  return ['super_admin', 'admin', 'moderator', 'support_admin'].includes(role);
}

export function AdminAuthProvider({ children }) {
  const [adminUser, setAdminUser] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [recentLoginLogs, setRecentLoginLogs] = useState([]);
  const [activeSessions, setActiveSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [dashboardTheme, setDashboardTheme] = useState(
    () => localStorage.getItem('dearly_admin_theme') || 'light'
  );

  const refreshAdmin = useCallback(async () => {
    const token = localStorage.getItem('dearly_token');
    if (!token) {
      setAdminUser(null);
      setPermissions([]);
      setAccessDenied(false);
      setLoading(false);
      return null;
    }
    try {
      const { data } = await api.get('/admin/auth/me');
      setAdminUser(data.user);
      setPermissions(data.permissions || []);
      setRecentLoginLogs(data.recentLoginLogs || []);
      setActiveSessions(data.activeSessions || []);
      setAccessDenied(false);
      if (data.user?.adminDashboardTheme) {
        setDashboardTheme(data.user.adminDashboardTheme);
        localStorage.setItem('dearly_admin_theme', data.user.adminDashboardTheme);
      }
      return data.user;
    } catch (err) {
      if (err.response?.status === 403) {
        setAccessDenied(true);
        setAdminUser(null);
        setPermissions([]);
      } else {
        setAccessDenied(false);
        setAdminUser(null);
        setPermissions([]);
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAdmin();
  }, [refreshAdmin]);

  const adminLogin = async (credentials) => {
    const { data } = await api.post('/admin/auth/login', credentials);
    if (data.requiresTwoFactor) return data;
    if (data.token) localStorage.setItem('dearly_token', data.token);
    setAdminUser(data.user);
    setPermissions(data.permissions || []);
    setAccessDenied(false);
    if (data.user?.adminDashboardTheme) {
      setDashboardTheme(data.user.adminDashboardTheme);
      localStorage.setItem('dearly_admin_theme', data.user.adminDashboardTheme);
    }
    return data;
  };

  const verifyAdmin2FA = async (payload) => {
    const { data } = await api.post('/admin/auth/2fa/verify', payload);
    if (data.token) localStorage.setItem('dearly_token', data.token);
    setAdminUser(data.user);
    setPermissions(data.permissions || []);
    setAccessDenied(false);
    return data;
  };

  const adminLogout = async () => {
    await api.post('/admin/auth/logout').catch(() => null);
    localStorage.removeItem('dearly_token');
    setAdminUser(null);
    setPermissions([]);
  };

  const toggleDashboardTheme = async () => {
    const next = dashboardTheme === 'dark' ? 'light' : 'dark';
    setDashboardTheme(next);
    localStorage.setItem('dearly_admin_theme', next);
    if (adminUser) {
      try {
        const { data } = await api.put('/admin/auth/profile', { adminDashboardTheme: next });
        if (data.user) setAdminUser(data.user);
      } catch {
        // local preference kept
      }
    }
  };

  const hasPerm = useCallback(
    (...required) => {
      if (!adminUser) return false;
      if (adminUser.role === 'super_admin' || permissions.includes('*')) return true;
      return required.some((p) => permissions.includes(p));
    },
    [adminUser, permissions]
  );

  return (
    <AdminAuthContext.Provider
      value={{
        adminUser,
        permissions,
        recentLoginLogs,
        activeSessions,
        loading,
        accessDenied,
        dashboardTheme,
        toggleDashboardTheme,
        hasPerm,
        adminLogin,
        verifyAdmin2FA,
        adminLogout,
        refreshAdmin,
        setAdminUser,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  return ctx;
}
