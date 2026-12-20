'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  ApiError,
  clearStoredSession,
  fetchCurrentUser,
  getStoredSession,
  isSessionTimedOut,
  loginWithEmail,
  logoutCurrentUser,
  markSessionActivity,
  refreshAccessToken,
  registerWithEmail,
  isNetworkError,
} from '../lib/api';

export type AuthStatus =
  | 'loading'
  | 'authenticated'
  | 'unauthenticated'
  | 'refreshing'
  | 'session-expired'
  | 'forbidden'
  | 'network-error';

export type AuthUser = {
  id?: string;
  name?: string;
  email?: string;
  role?: string;
};

type AuthContextValue = {
  status: AuthStatus;
  user: AuthUser | null;
  accessToken: string | null;
  login: (credentials: { email: string; password: string }) => Promise<void>;
  register: (credentials: { name: string; email: string; password: string }) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<boolean>;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function isTemporaryAuthFailure(error: unknown) {
  return isNetworkError(error) || error instanceof ApiError && (error.status === 429 || error.status >= 500);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);

  const refreshUser = useCallback(async () => {
    const session = getStoredSession();
    if (!session.accessToken && !session.refreshToken) {
      setUser(null);
      setAccessToken(null);
      setStatus('unauthenticated');
      return;
    }

    setStatus('refreshing');
    try {
      if (!session.accessToken) {
        const refreshedToken = await refreshAccessToken();
        if (!refreshedToken) {
          clearStoredSession();
          setUser(null);
          setAccessToken(null);
          setStatus('session-expired');
          return;
        }
      }

      const nextUser = await fetchCurrentUser();
      const currentSession = getStoredSession();
      if (!nextUser || !currentSession.accessToken) {
        clearStoredSession();
        setUser(null);
        setAccessToken(null);
        setStatus('unauthenticated');
        return;
      }

      setUser(nextUser);
      setAccessToken(currentSession.accessToken);
      setStatus('authenticated');
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        clearStoredSession();
        setUser(null);
        setAccessToken(null);
        setStatus(session.accessToken || session.refreshToken ? 'session-expired' : 'unauthenticated');
        return;
      }

      if (error instanceof ApiError && error.status === 403) {
        setStatus('forbidden');
        return;
      }

      if (isTemporaryAuthFailure(error)) {
        setUser(null);
        setAccessToken(getStoredSession().accessToken);
        setStatus('network-error');
        return;
      }

      clearStoredSession();
      setUser(null);
      setAccessToken(null);
      setStatus('unauthenticated');
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const handleSessionExpired = () => {
      clearStoredSession();
      setUser(null);
      setAccessToken(null);
      setStatus('session-expired');
    };

    const handleActivity = () => markSessionActivity();
    const activityEvents = ['pointerdown', 'keydown', 'scroll', 'touchstart', 'mousemove'];

    activityEvents.forEach((eventName) => window.addEventListener(eventName, handleActivity, { passive: true }));
    window.addEventListener('tmtr20:session-expired', handleSessionExpired);

    const checkInactivity = () => {
      if (isSessionTimedOut()) {
        handleSessionExpired();
      }
    };

    const intervalId = window.setInterval(checkInactivity, 60_000);
    checkInactivity();

    return () => {
      activityEvents.forEach((eventName) => window.removeEventListener(eventName, handleActivity));
      window.removeEventListener('tmtr20:session-expired', handleSessionExpired);
      window.clearInterval(intervalId);
    };
  }, []);

  const login = useCallback(async (credentials: { email: string; password: string }) => {
    const payload = await loginWithEmail(credentials);
    markSessionActivity();
    setUser(payload.user as AuthUser);
    setAccessToken(payload.accessToken);
    setStatus('authenticated');
  }, []);

  const register = useCallback(async (credentials: { name: string; email: string; password: string }) => {
    const payload = await registerWithEmail(credentials);
    markSessionActivity();
    setUser(payload.user as AuthUser);
    setAccessToken(payload.accessToken);
    setStatus('authenticated');
  }, []);

  const logout = useCallback(async () => {
    setUser(null);
    setAccessToken(null);
    setStatus('unauthenticated');
    await logoutCurrentUser().catch(() => undefined);
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const refreshedToken = await refreshAccessToken();
      if (!refreshedToken) {
        clearStoredSession();
        setUser(null);
        setAccessToken(null);
        setStatus('session-expired');
        return false;
      }

      const nextUser = await fetchCurrentUser();
      if (!nextUser) {
        clearStoredSession();
        setUser(null);
        setAccessToken(null);
        setStatus('unauthenticated');
        return false;
      }

      setUser(nextUser);
      setAccessToken(getStoredSession().accessToken ?? refreshedToken);
      setStatus('authenticated');
      return true;
    } catch (error) {
      if (isTemporaryAuthFailure(error)) {
        setStatus('network-error');
        return false;
      }

      clearStoredSession();
      setUser(null);
      setAccessToken(null);
      setStatus(error instanceof ApiError && error.status === 401 ? 'session-expired' : 'unauthenticated');
      return false;
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, accessToken, login, register, logout, refreshSession, refreshUser }),
    [status, user, accessToken, login, register, logout, refreshSession, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
