'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  ApiError,
  clearStoredSessionIfMatches,
  AUTH_SESSION_STORAGE_KEYS,
  fetchCurrentUser,
  getStoredSession,
  isSessionTimedOut,
  loginWithEmail,
  logoutCurrentUser,
  markSessionActivity,
  refreshAccessToken,
  REFRESH_LOCK_UNAVAILABLE_CODE,
  REFRESH_UNAVAILABLE_EVENT,
  registerWithEmail,
  isNetworkError,
  SESSION_UPDATED_EVENT,
} from '../lib/api';

export type AuthStatus =
  | 'loading'
  | 'authenticated'
  | 'unauthenticated'
  | 'refreshing'
  | 'session-expired'
  | 'forbidden'
  | 'network-error'
  | 'refresh-unavailable';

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
  const lastStorageSession = useRef<{ accessToken: string | null; refreshToken: string | null } | null>(null);

  const syncFromStoredSession = useCallback((emptyStatus: AuthStatus = 'unauthenticated') => {
    const session = getStoredSession();
    setUser(session.user as AuthUser | null);
    setAccessToken(session.accessToken);

    if (session.accessToken && session.refreshToken && session.user) {
      setStatus('authenticated');
    } else if (!session.accessToken && !session.refreshToken) {
      setStatus(emptyStatus);
    } else {
      setStatus('refreshing');
    }

    return session;
  }, []);

  const syncIfSessionExists = useCallback(() => {
    const session = getStoredSession();
    if (!session.accessToken && !session.refreshToken) return session;
    setUser(session.user as AuthUser | null);
    setAccessToken(session.accessToken);
    return session;
  }, []);

  const refreshUser = useCallback(async () => {
    const session = getStoredSession();
    let sessionBeingVerified = session;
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
          const currentSession = getStoredSession();
          if (
            currentSession.accessToken !== session.accessToken ||
            currentSession.refreshToken !== session.refreshToken
          ) {
            syncIfSessionExists();
            return;
          }
          clearStoredSessionIfMatches(session);
          setUser(null);
          setAccessToken(null);
          setStatus('session-expired');
          return;
        }
        sessionBeingVerified = getStoredSession();
      }

      const nextUser = await fetchCurrentUser();
      const currentSession = getStoredSession();
      if (
        currentSession.accessToken !== sessionBeingVerified.accessToken ||
        currentSession.refreshToken !== sessionBeingVerified.refreshToken
      ) {
        syncIfSessionExists();
        return;
      }

      if (!nextUser || !currentSession.accessToken) {
        clearStoredSessionIfMatches(sessionBeingVerified);
        setUser(null);
        setAccessToken(null);
        setStatus('unauthenticated');
        return;
      }

      setUser(nextUser);
      setAccessToken(currentSession.accessToken);
      setStatus('authenticated');
    } catch (error) {
      if (error instanceof ApiError && error.code === REFRESH_LOCK_UNAVAILABLE_CODE) {
        syncFromStoredSession('refresh-unavailable');
        setStatus('refresh-unavailable');
        return;
      }

      if (error instanceof ApiError && error.status === 401) {
        const currentSession = getStoredSession();
        if (
          currentSession.accessToken !== sessionBeingVerified.accessToken ||
          currentSession.refreshToken !== sessionBeingVerified.refreshToken
        ) {
          syncIfSessionExists();
          return;
        }
        clearStoredSessionIfMatches(sessionBeingVerified);
        setUser(null);
        setAccessToken(null);
        setStatus(session.accessToken || session.refreshToken ? 'session-expired' : 'unauthenticated');
        return;
      }

      if (error instanceof ApiError && error.status === 403) {
        const currentSession = getStoredSession();
        if (
          currentSession.accessToken !== sessionBeingVerified.accessToken ||
          currentSession.refreshToken !== sessionBeingVerified.refreshToken
        ) {
          syncIfSessionExists();
          return;
        }
        setStatus('forbidden');
        return;
      }

      if (isTemporaryAuthFailure(error)) {
        const currentSession = getStoredSession();
        if (
          currentSession.accessToken !== sessionBeingVerified.accessToken ||
          currentSession.refreshToken !== sessionBeingVerified.refreshToken
        ) {
          syncIfSessionExists();
          return;
        }
        setUser(null);
        setAccessToken(currentSession.accessToken);
        setStatus('network-error');
        return;
      }

      const currentSession = getStoredSession();
      if (
        currentSession.accessToken !== sessionBeingVerified.accessToken ||
        currentSession.refreshToken !== sessionBeingVerified.refreshToken
      ) {
        syncIfSessionExists();
        return;
      }
      clearStoredSessionIfMatches(sessionBeingVerified);
      setUser(null);
      setAccessToken(null);
      setStatus('unauthenticated');
    }
  }, [syncFromStoredSession, syncIfSessionExists]);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const handleSessionExpired = () => {
      setUser(null);
      setAccessToken(null);
      setStatus('session-expired');
    };

    const handleSessionUpdated = () => {
      syncFromStoredSession();
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== null && !AUTH_SESSION_STORAGE_KEYS.includes(event.key)) return;
      const session = getStoredSession();
      if (
        lastStorageSession.current?.accessToken === session.accessToken &&
        lastStorageSession.current?.refreshToken === session.refreshToken
      ) {
        return;
      }
      lastStorageSession.current = {
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
      };

      if (session.accessToken || session.refreshToken) {
        setUser(session.user as AuthUser | null);
        setAccessToken(session.accessToken);
        setStatus('refreshing');
        void refreshUser();
      } else {
        setUser(null);
        setAccessToken(null);
        setStatus('unauthenticated');
      }
    };

    const handleRefreshUnavailable = () => {
      setStatus('refresh-unavailable');
    };

    const handleActivity = () => markSessionActivity();
    const activityEvents = ['pointerdown', 'keydown', 'scroll', 'touchstart', 'mousemove'];

    activityEvents.forEach((eventName) => window.addEventListener(eventName, handleActivity, { passive: true }));
    window.addEventListener('tmtr20:session-expired', handleSessionExpired);
    window.addEventListener(SESSION_UPDATED_EVENT, handleSessionUpdated);
    window.addEventListener(REFRESH_UNAVAILABLE_EVENT, handleRefreshUnavailable);
    window.addEventListener('storage', handleStorage);

    const checkInactivity = () => {
      const session = getStoredSession();
      if (isSessionTimedOut()) {
        if (clearStoredSessionIfMatches(session)) {
          handleSessionExpired();
        } else {
          syncIfSessionExists();
        }
      }
    };

    const intervalId = window.setInterval(checkInactivity, 60_000);
    checkInactivity();

    return () => {
      activityEvents.forEach((eventName) => window.removeEventListener(eventName, handleActivity));
      window.removeEventListener('tmtr20:session-expired', handleSessionExpired);
      window.removeEventListener(SESSION_UPDATED_EVENT, handleSessionUpdated);
      window.removeEventListener(REFRESH_UNAVAILABLE_EVENT, handleRefreshUnavailable);
      window.removeEventListener('storage', handleStorage);
      window.clearInterval(intervalId);
    };
  }, [refreshUser, syncFromStoredSession, syncIfSessionExists]);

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
    setUser(null);
    setAccessToken(null);
    setStatus('unauthenticated');
  }, []);

  const refreshSession = useCallback(async () => {
    const session = getStoredSession();
    let sessionBeingVerified = session;
    try {
      const refreshedToken = await refreshAccessToken();
      if (!refreshedToken) {
        const currentSession = getStoredSession();
        if (
          currentSession.accessToken !== session.accessToken ||
          currentSession.refreshToken !== session.refreshToken
        ) {
          syncIfSessionExists();
          return false;
        }
        clearStoredSessionIfMatches(session);
        setUser(null);
        setAccessToken(null);
        setStatus('session-expired');
        return false;
      }

      sessionBeingVerified = getStoredSession();
      const nextUser = await fetchCurrentUser();
      const currentSession = getStoredSession();
      if (
        currentSession.accessToken !== sessionBeingVerified.accessToken ||
        currentSession.refreshToken !== sessionBeingVerified.refreshToken
      ) {
        syncIfSessionExists();
        return false;
      }

      if (!nextUser) {
        clearStoredSessionIfMatches(sessionBeingVerified);
        setUser(null);
        setAccessToken(null);
        setStatus('unauthenticated');
        return false;
      }

      setUser(nextUser);
      setAccessToken(currentSession.accessToken ?? refreshedToken);
      setStatus('authenticated');
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.code === REFRESH_LOCK_UNAVAILABLE_CODE) {
        syncFromStoredSession('refresh-unavailable');
        setStatus('refresh-unavailable');
        return false;
      }

      const currentSession = getStoredSession();
      if (
        currentSession.accessToken !== sessionBeingVerified.accessToken ||
        currentSession.refreshToken !== sessionBeingVerified.refreshToken
      ) {
        syncIfSessionExists();
        return false;
      }

      if (isTemporaryAuthFailure(error)) {
        setStatus('network-error');
        return false;
      }

      clearStoredSessionIfMatches(sessionBeingVerified);
      setUser(null);
      setAccessToken(null);
      setStatus(error instanceof ApiError && error.status === 401 ? 'session-expired' : 'unauthenticated');
      return false;
    }
  }, [syncFromStoredSession, syncIfSessionExists]);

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
