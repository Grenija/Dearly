import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../services/api';
import { applyThemeAttributes } from '../utils/themes';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const applyTheme = useCallback((themeName, themeMode) => {
    applyThemeAttributes(themeName, themeMode);
  }, []);

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('dearly_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      setStats(data.stats);
      applyTheme(data.user?.preferences?.theme, data.user?.preferences?.themeMode);
      return data.user;
    } catch {
      // Try refresh token cookie before signing out
      try {
        const refreshed = await api.post('/auth/refresh');
        if (refreshed.data?.token) {
          localStorage.setItem('dearly_token', refreshed.data.token);
          setUser(refreshed.data.user);
          applyTheme(refreshed.data.user?.preferences?.theme, refreshed.data.user?.preferences?.themeMode);
          return refreshed.data.user;
        }
      } catch {
        // ignore
      }
      localStorage.removeItem('dearly_token');
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [applyTheme]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const setAuthenticatedSession = (data) => {
    if (data.token) {
      localStorage.setItem('dearly_token', data.token);
    }
    setUser(data.user);
    applyTheme(data.user?.preferences?.theme, data.user?.preferences?.themeMode);
    return data;
  };

  const login = async (credentials) => {
    const { data } = await api.post('/auth/login', credentials);
    if (data.requiresTwoFactor) return data;
    setAuthenticatedSession(data);
    return data;
  };

  const verifyTwoFactorLogin = async (payload) => {
    const { data } = await api.post('/auth/2fa/verify-login', payload);
    setAuthenticatedSession(data);
    return data;
  };

  const googleSignIn = async (credential) => {
    const { data } = await api.post('/auth/google', { credential });
    if (data.requiresTwoFactor) return data;
    setAuthenticatedSession(data);
    return data;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    if (!data.requiresVerification && data.token) {
      setAuthenticatedSession(data);
    }
    return data;
  };

  const verifyEmail = async (payload) => {
    const { data } = await api.post('/auth/verify-email', payload);
    if (data.token) {
      setAuthenticatedSession(data);
    }
    return data;
  };

  const completeEmailSignup = async (payload) => {
    const { data } = await api.post('/auth/email/complete', payload);
    setAuthenticatedSession(data);
    return data;
  };

  const logout = async () => {
    await api.post('/auth/logout').catch(() => null);
    localStorage.removeItem('dearly_token');
    setUser(null);
    setStats(null);
  };

  const updateUserState = (updatedUser) => {
    setUser(updatedUser);
    applyTheme(updatedUser?.preferences?.theme, updatedUser?.preferences?.themeMode);
  };

  const changeTheme = async (themeId, mode, persist = true) => {
    const applied = applyThemeAttributes(themeId, mode);
    if (persist && user) {
      const { data } = await api.put('/themes/preference', { theme: applied.theme, themeMode: applied.mode });
      setUser(data.user);
    }
    return applied;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        stats,
        loading,
        isAuthenticated: Boolean(user),
        login,
        verifyTwoFactorLogin,
        googleSignIn,
        register,
        verifyEmail,
        completeEmailSignup,
        logout,
        refreshUser,
        updateUserState,
        changeTheme,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
