'use client';

const LAST_ACTIVITY_KEY = 'tmtr20_last_activity';
export const SESSION_TIMEOUT_MS = 12 * 60 * 60 * 1000;
const AUTH_REQUEST_TIMEOUT_MS = 15_000;
const REFRESH_LOCK_NAME = 'tmtr20-auth-refresh';
export const REFRESH_LOCK_UNAVAILABLE_CODE = 'REFRESH_LOCK_UNAVAILABLE';
export const SESSION_UPDATED_EVENT = 'tmtr20:session-updated';
export const REFRESH_UNAVAILABLE_EVENT = 'tmtr20:refresh-unavailable';

export function markSessionActivity() {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
}

export function isSessionTimedOut() {
  if (typeof window === 'undefined') return false;

  const session = getStoredSession();
  if (!session.accessToken && !session.refreshToken) {
    return false;
  }

  const lastActivity = Number(window.localStorage.getItem(LAST_ACTIVITY_KEY) ?? '0');
  return Number.isFinite(lastActivity) && Date.now() - lastActivity > SESSION_TIMEOUT_MS;
}

export function isNetworkError(error: unknown) {
  if (error instanceof TypeError) return true;
  if (typeof DOMException !== 'undefined' && error instanceof DOMException) {
    return error.name === 'AbortError' || error.name === 'TimeoutError';
  }
  return error instanceof Error && /fetch|network|timeout/i.test(error.message);
}

export function notifySessionExpired() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('tmtr20:session-expired'));
}

export type ApiErrorDetails = {
  code?: string;
  message?: string;
  [key: string]: unknown;
};

export type ApiEnvelope<T> = {
  success?: boolean;
  data?: T;
  error?: ApiErrorDetails;
  message?: string;
};

export type BusinessWorkspaceRecord = {
  _id?: string;
  id?: string;
  name: string;
  slug: string;
  status: string;
  role: 'OWNER' | 'ADMIN' | 'MEMBER' | 'VIEWER';
  createdAt?: string;
  createdBy?: string;
};

export type SocialConnectionRecord = {
  _id: string;
  platform: 'instagram' | 'youtube' | 'facebook' | 'tiktok' | 'linkedin';
  platformAccountId: string;
  accountName?: string;
  username?: string;
  accountType?: string;
  accountCategory?: string;
  profileImageUrl?: string;
  platformAccountUnionId?: string;
  profileDeepLink?: string;
  bioDescription?: string;
  isVerified?: boolean;
  status: 'CONNECTED' | 'REAUTH_REQUIRED' | 'DISCONNECTED' | 'ERROR';
  grantedPermissions: string[];
  lastConnectedAt?: string;
  lastSyncedAt?: string;
  disconnectedAt?: string;
  lastSafeErrorCode?: string;
};

export type SocialMetricRecord = {
  _id: string;
  scope: 'account' | 'media';
  scopeId: string;
  metricName: string;
  metricValue: number;
  metricUnit?: string;
  periodStart?: string;
  periodEnd?: string;
  granularity?: string;
  capturedAt: string;
  providerMetricIdentifier: string;
};

export type SocialMediaItemRecord = {
  _id: string;
  platformMediaId: string;
  organizationUrn?: string;
  publishedAt?: string;
  title?: string;
  description?: string;
  shareUrl?: string;
  embedUrl?: string;
  coverImageUrl?: string;
  durationSeconds?: number;
  lastObservedAt: string;
};

export type LinkedInOrganizationRecord = {
  _id: string;
  organizationId: string;
  organizationUrn: string;
  name: string;
  vanityName?: string;
  isAccessible: boolean;
  lastDiscoveredAt: string;
  lastSyncedAt?: string;
};

export type WorkspaceMemberRecord = {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: 'OWNER' | 'ADMIN' | 'MEMBER' | 'VIEWER';
  status: 'ACTIVE' | 'INVITED' | 'SUSPENDED';
  joinedAt?: string;
};

export type WorkspaceInvitationRecord = {
  id: string;
  email: string;
  role: 'ADMIN' | 'MEMBER' | 'VIEWER';
  status: 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';
  expiresAt: string;
};

export type AuthSession = {
  accessToken: string | null;
  refreshToken: string | null;
  user: Record<string, unknown> | null;
};

export class ApiError extends Error {
  status: number;
  code?: string;
  payload?: unknown;

  constructor(status: number, message: string, payload?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;

    if (typeof payload === 'object' && payload && 'error' in payload) {
      const error = (payload as { error?: { code?: string } }).error;
      this.code = error?.code;
    }
  }
}

const DEFAULT_BASE_URL = 'https://tmtr20-web-tracker.onrender.com/api';
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? process.env.NEXT_PUBLIC_API_URL ?? DEFAULT_BASE_URL;

const STORAGE_KEYS = {
  accessToken: 'tmtr20_access_token',
  refreshToken: 'tmtr20_refresh_token',
  user: 'tmtr20_user',
};
export const AUTH_SESSION_STORAGE_KEYS = Object.values(STORAGE_KEYS);

let sessionRevision = 0;

export function getStoredSession(): AuthSession {
  if (typeof window === 'undefined') {
    return { accessToken: null, refreshToken: null, user: null };
  }

  try {
    const accessToken = window.localStorage.getItem(STORAGE_KEYS.accessToken);
    const refreshToken = window.localStorage.getItem(STORAGE_KEYS.refreshToken);
    const userValue = window.localStorage.getItem(STORAGE_KEYS.user);

    return {
      accessToken,
      refreshToken,
      user: userValue ? (JSON.parse(userValue) as Record<string, unknown>) : null,
    };
  } catch {
    return { accessToken: null, refreshToken: null, user: null };
  }
}

export function setStoredSession(tokens: Partial<AuthSession>) {
  if (typeof window === 'undefined') return;

  sessionRevision += 1;
  markSessionActivity();

  if (tokens.accessToken !== undefined) {
    if (tokens.accessToken) {
      window.localStorage.setItem(STORAGE_KEYS.accessToken, tokens.accessToken);
    } else {
      window.localStorage.removeItem(STORAGE_KEYS.accessToken);
    }
  }

  if (tokens.refreshToken !== undefined) {
    if (tokens.refreshToken) {
      window.localStorage.setItem(STORAGE_KEYS.refreshToken, tokens.refreshToken);
    } else {
      window.localStorage.removeItem(STORAGE_KEYS.refreshToken);
    }
  }

  if (tokens.user !== undefined) {
    if (tokens.user) {
      window.localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(tokens.user));
    } else {
      window.localStorage.removeItem(STORAGE_KEYS.user);
    }
  }

  window.dispatchEvent(new CustomEvent(SESSION_UPDATED_EVENT));
}

async function setStoredSessionWithRefreshLock(tokens: AuthSession) {
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    await navigator.locks.request(REFRESH_LOCK_NAME, { mode: 'exclusive' }, () => {
      setStoredSession(tokens);
    });
    return;
  }

  setStoredSession(tokens);
}

export function clearStoredSession() {
  if (typeof window === 'undefined') return;
  sessionRevision += 1;
  window.localStorage.removeItem(STORAGE_KEYS.accessToken);
  window.localStorage.removeItem(STORAGE_KEYS.refreshToken);
  window.localStorage.removeItem(STORAGE_KEYS.user);
  window.localStorage.removeItem(LAST_ACTIVITY_KEY);
  window.dispatchEvent(new CustomEvent(SESSION_UPDATED_EVENT));
}

async function parseJsonBody(response: Response) {
  const text = await response.text();
  if (!text) return null;

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isSameSession(expected: Pick<AuthSession, 'accessToken' | 'refreshToken'>) {
  const current = getStoredSession();
  return current.accessToken === expected.accessToken && current.refreshToken === expected.refreshToken;
}

export function clearStoredSessionIfMatches(expected: Pick<AuthSession, 'accessToken' | 'refreshToken'>) {
  if (!isSameSession(expected)) return false;
  clearStoredSession();
  return true;
}

function expireStoredSession(expected?: Pick<AuthSession, 'accessToken' | 'refreshToken'>) {
  if (expected && !clearStoredSessionIfMatches(expected)) return;
  if (!expected) clearStoredSession();
  if (sessionExpiryNotified) return;
  sessionExpiryNotified = true;
  notifySessionExpired();
}

function getReusableAccessToken(latest: AuthSession, previous: AuthSession) {
  const latestUserId = latest.user?.id;
  const previousUserId = previous.user?.id;
  if (
    !latest.accessToken ||
    !latest.refreshToken ||
    typeof latestUserId !== 'string' ||
    latestUserId !== previousUserId
  ) {
    return null;
  }
  return latest.accessToken;
}

class RefreshOperationFailure {
  constructor(readonly error: unknown) {}
}

function notifyRefreshUnavailable() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(REFRESH_UNAVAILABLE_EVENT));
  }
}

async function requestRefreshLock<T>(operation: () => Promise<T>): Promise<T> {
  if (typeof navigator === 'undefined' || !navigator.locks?.request) {
    notifyRefreshUnavailable();
    return Promise.reject(new ApiError(
      503,
      'This browser cannot safely coordinate session refresh across tabs.',
      { error: { code: REFRESH_LOCK_UNAVAILABLE_CODE } },
    ));
  }

  try {
    return await navigator.locks.request<Promise<T>>(
      REFRESH_LOCK_NAME,
      { mode: 'exclusive' },
      async () => {
        try {
          return await operation();
        } catch (error) {
          throw new RefreshOperationFailure(error);
        }
      },
    );
  } catch (error: unknown) {
    if (error instanceof RefreshOperationFailure) {
      throw error.error;
    }
    notifyRefreshUnavailable();
    throw new ApiError(
      503,
      'Secure session coordination is unavailable in this browser.',
      { error: { code: REFRESH_LOCK_UNAVAILABLE_CODE } },
    );
  }
}

async function refreshUnderLock(requestedSession: AuthSession): Promise<string | null> {
  const currentSession = getStoredSession();
  if (!currentSession.refreshToken) return null;

  if (currentSession.refreshToken !== requestedSession.refreshToken) {
    return getReusableAccessToken(currentSession, requestedSession);
  }

  if (isSessionTimedOut()) {
    expireStoredSession(currentSession);
    return null;
  }

  const refreshRevision = sessionRevision;
  const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: currentSession.refreshToken }),
    signal: AbortSignal.timeout(AUTH_REQUEST_TIMEOUT_MS),
  });

  const payload = await parseJsonBody(response);
  if (!response.ok) {
    const error = new ApiError(
      response.status,
      payload?.error?.message ?? payload?.message ?? 'Session refresh failed',
      payload,
    );

    if (response.status === 401) {
      const latestSession = getStoredSession();
      if (latestSession.refreshToken !== currentSession.refreshToken) {
        return getReusableAccessToken(latestSession, currentSession);
      }
      expireStoredSession(currentSession);
    }

    throw error;
  }

  const data = payload?.data ?? payload;
  const nextAccessToken = data?.accessToken;
  const nextRefreshToken = data?.refreshToken;
  if (typeof nextAccessToken !== 'string' || typeof nextRefreshToken !== 'string') {
    throw new ApiError(502, 'Session refresh response was invalid', payload);
  }

  const latestSession = getStoredSession();
  if (
    sessionRevision !== refreshRevision ||
    latestSession.refreshToken !== currentSession.refreshToken
  ) {
    return getReusableAccessToken(latestSession, currentSession);
  }

  setStoredSession({
    accessToken: nextAccessToken,
    refreshToken: nextRefreshToken,
    user: data?.user ?? currentSession.user,
  });
  return nextAccessToken;
}

let refreshPromise: Promise<string | null> | null = null;
let refreshPromiseToken: string | null = null;
let sessionExpiryNotified = false;

export function refreshAccessToken(): Promise<string | null> {
  const requestedSession = getStoredSession();
  if (!requestedSession.refreshToken) return Promise.resolve(null);

  if (isSessionTimedOut()) {
    expireStoredSession(requestedSession);
    return Promise.resolve(null);
  }

  if (refreshPromise) {
    if (refreshPromiseToken === requestedSession.refreshToken) return refreshPromise;
    return refreshPromise.catch(() => null).then(() => {
      const latestSession = getStoredSession();
      if (latestSession.refreshToken !== requestedSession.refreshToken) {
        return getReusableAccessToken(latestSession, requestedSession);
      }
      return refreshAccessToken();
    });
  }

  const promiseToken = requestedSession.refreshToken;
  let pendingRefresh: Promise<string | null>;
  pendingRefresh = requestRefreshLock(() => refreshUnderLock(requestedSession)).finally(() => {
    if (refreshPromise === pendingRefresh) {
      refreshPromise = null;
      refreshPromiseToken = null;
    }
  });
  refreshPromise = pendingRefresh;
  refreshPromiseToken = promiseToken;
  return pendingRefresh;
}

export async function apiRequest<T>(path: string, options: RequestInit = {}, retry = false): Promise<T> {
  const response = await authenticatedApiRequest(path, options, retry);
  const payload = await parseJsonBody(response);
  return (payload && 'data' in payload ? payload.data : payload) as T;
}

export async function apiRequestBlob(
  path: string,
  options: RequestInit = {},
  retry = false,
): Promise<Blob> {
  const response = await authenticatedApiRequest(path, options, retry);
  return response.blob();
}

async function authenticatedApiRequest(
  path: string,
  options: RequestInit,
  retry: boolean,
): Promise<Response> {
  const session = getStoredSession();
  const accessToken = session.accessToken;

  if (isSessionTimedOut()) {
    expireStoredSession(session);
    throw new ApiError(401, 'Your session has expired due to inactivity. Please sign in again.', { code: 'SESSION_EXPIRED' });
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    ...(path.startsWith('/auth/') && !options.signal
      ? { signal: AbortSignal.timeout(AUTH_REQUEST_TIMEOUT_MS) }
      : {}),
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(options.headers ?? {}),
    },
  });

  if (!response.ok) {
    const payload = await parseJsonBody(response);
    const message = payload?.error?.message ?? payload?.message ?? 'Request failed';

    const refreshablePath = !['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'].includes(path);
    if (response.status === 401 && !retry && session.refreshToken && refreshablePath) {
      const latestSession = getStoredSession();
      if (
        latestSession.accessToken &&
        (latestSession.accessToken !== session.accessToken || latestSession.refreshToken !== session.refreshToken)
      ) {
        return authenticatedApiRequest(path, options, true);
      }

      try {
        const refreshedToken = await refreshAccessToken();
        if (refreshedToken) {
          return authenticatedApiRequest(path, options, true);
        }
      } catch (refreshError) {
        if (!(refreshError instanceof ApiError && refreshError.status === 401)) {
          throw refreshError;
        }
      }
    }

    const sessionBoundPath = !['/auth/login', '/auth/register', '/auth/logout'].includes(path);
    if (response.status === 401 && sessionBoundPath) {
      expireStoredSession(session);
    }

    throw new ApiError(response.status, message, payload);
  }

  return response;
}

export type AnalyticsDateRange = {
  startDate: string;
  endDate: string;
};

export type WebsiteAnalyticsPeriod = AnalyticsDateRange;

export type WebsiteOverviewAnalytics = {
  period: WebsiteAnalyticsPeriod;
  visitors: number;
  sessions: number;
  pageViews: number;
  pagesPerSession: number;
  averageSessionDurationSeconds: number;
  conversions: number;
  conversionRate: number;
  conversionBreakdown: Record<string, number>;
};

export type WebsiteTrafficPoint = {
  date: string;
  visitors: number;
  sessions: number;
  pageViews: number;
};

export type WebsiteTrafficAnalytics = {
  period: WebsiteAnalyticsPeriod;
  summary: Pick<WebsiteOverviewAnalytics, 'visitors' | 'sessions' | 'pageViews'>;
  trend: WebsiteTrafficPoint[];
};

export type WebsiteSourceAnalytics = {
  source: string;
  medium: string;
  campaign: string;
  content: string;
  term: string;
  referralDomain: string;
  sourceCategory: string;
  sessions: number;
  visitors: number;
};

export type WebsiteSourcesAnalytics = {
  period: WebsiteAnalyticsPeriod;
  sources: WebsiteSourceAnalytics[];
};

export type WebsiteBehaviorScrollRow = {
  pagePath: string;
  canonicalPageKey?: string;
  depthPercent: number;
  reached: number;
};

export type WebsiteBehaviorClickCell = {
  pagePath: string;
  canonicalPageKey?: string;
  x: number;
  y: number;
  clicks: number;
};

export type WebsiteBehaviorAnalytics = {
  period: WebsiteAnalyticsPeriod;
  scrollDepth: WebsiteBehaviorScrollRow[];
  engagement: {
    averageActiveMs: number;
    sessions: number;
    averageMaxScrollDepthPercent: number;
  };
  outboundClicks: Array<{
    destinationOrigin?: string;
    destinationPath?: string;
    clicks: number;
  }>;
  forms: Array<{
    eventName: 'form_start' | 'form_submission' | 'form_abandonment';
    formId: string;
    count: number;
  }>;
  interactionProblems: Array<{
    eventName: 'rage_click' | 'dead_click';
    pagePath: string;
    count: number;
  }>;
  clicks: WebsiteBehaviorClickCell[];
};

export type WebsiteTopPage = {
  pagePath: string;
  pageViews: number;
  visitors: number;
};

export type WebsiteTopPagesAnalytics = {
  period: WebsiteAnalyticsPeriod;
  pages: WebsiteTopPage[];
};

export type WebsitePageInventoryItem = {
  id: string;
  canonicalPageKey: string;
  canonicalPath: string;
  displayPath: string;
  displayUrl: string;
  hasQueryParameters: boolean;
  title?: string;
  firstDiscoveredAt: string;
  lastDiscoveredAt: string;
  lastTrackedAt?: string;
  lastSitemapLastModAt?: string;
  lastCheckedAt?: string;
  discoverySources: Array<'tracking' | 'sitemap' | 'crawler'>;
  status: 'active' | 'unverified' | 'temporarily_unavailable' | 'missing' | 'redirected' | 'removed';
  lastVerifiedAt?: string;
  lastHttpStatus?: number;
  pageViews: number;
};

export type WebsitePageInventory = {
  pages: WebsitePageInventoryItem[];
  pagination: { page: number; pageSize: number; total: number };
  period: WebsiteAnalyticsPeriod;
  discovery: WebsitePageDiscoveryInfo;
};

export type WebsitePageDiscoveryInfo = {
  status: 'not_started' | 'pending' | 'running' | 'completed' | 'partially_completed' | 'failed';
  pageCount: number;
  sitemapPagesFound: number;
  crawlerPagesFound: number;
  startedAt?: string;
  completedAt?: string;
  message?: string;
  warnings: string[];
};

export type WebsitePageInventoryRefresh = WebsitePageDiscoveryInfo;

export type WebsitePageDetails = Omit<WebsitePageInventoryItem, 'pageViews'> & {
  canonicalUrl: string;
  redirectDestination?: string;
  pageViews?: number;
};

export type PageScreenshotMetadata = {
  id: string;
  canonicalPageKey: string;
  captureVersion: number;
  status: 'pending' | 'running' | 'completed' | 'failed';
  capturedAt?: string;
  viewport: { width: number; height: number };
  dimensions?: { width: number; height: number };
  captureMode?: 'full_page' | 'viewport_limited' | 'viewport_fallback';
  snapshotId?: string;
  failureCode?: string;
  failureMessage?: string;
};

export type PageScreenshotInventory = {
  storageConfigured: boolean;
  captureStatus: PageScreenshotMetadata['status'] | 'not_captured';
  activeCapture?: PageScreenshotMetadata;
  latest?: PageScreenshotMetadata;
  latestAttempt?: {
    status: 'failed';
    failureCode: string;
    failureMessage: string;
    createdAt: string;
  };
  versions: PageScreenshotMetadata[];
  versionCount: number;
};

export type PageScreenshotCaptureRequest = {
  queued: boolean;
  capture: PageScreenshotMetadata;
};

export type ScreenshotDiagnosticMode = 'viewport' | 'full_page';

export type PageScreenshotDiagnosticResponse = {
  image: Blob;
  httpStatus: number;
  captureMode?: ScreenshotDiagnosticMode;
  width?: number;
  height?: number;
  bytes?: number;
  elapsedMs?: number;
};

export type WebsiteAnalyticsFinding = {
  id: string;
  severity: 'low' | 'medium' | 'high';
  title: string;
  message: string;
  scope: Record<string, string>;
  evidence: Array<Record<string, number | string>>;
  recommendationId: string;
};

export type WebsiteIntelligenceAnalytics = {
  period: WebsiteAnalyticsPeriod;
  comparison: WebsiteAnalyticsPeriod & { available: boolean };
  totals: {
    sessions: number;
    visitors: number;
    conversions: number;
    convertingSessions: number;
    conversionRate: number;
    averageEngagementTimeMs: number;
    averageScrollDepthPercent: number;
  };
  rows: Array<Record<string, unknown>>;
  exitPages: Array<Record<string, unknown>>;
  insights: {
    problems: WebsiteAnalyticsFinding[];
    opportunities: WebsiteAnalyticsFinding[];
    trends: WebsiteAnalyticsFinding[];
    anomalies: WebsiteAnalyticsFinding[];
    recommendations: Array<{ id: string }>;
  };
};

type WebsiteAnalyticsEndpoint =
  | 'overview'
  | 'traffic'
  | 'sources'
  | 'intelligence'
  | 'behavior'
  | 'top-pages';

function websiteAnalyticsPath(
  websiteId: string,
  endpoint: WebsiteAnalyticsEndpoint,
  range: AnalyticsDateRange,
) {
  const query = new URLSearchParams({
    startDate: range.startDate,
    endDate: range.endDate,
  });
  return `/websites/${encodeURIComponent(websiteId)}/${endpoint}?${query.toString()}`;
}

function websiteAnalyticsRequest<T>(
  websiteId: string,
  endpoint: WebsiteAnalyticsEndpoint,
  range: AnalyticsDateRange,
  signal?: AbortSignal,
) {
  return apiRequest<T>(websiteAnalyticsPath(websiteId, endpoint, range), { signal });
}

export function getWebsiteOverview(
  websiteId: string,
  range: AnalyticsDateRange,
  signal?: AbortSignal,
) {
  return websiteAnalyticsRequest<WebsiteOverviewAnalytics>(websiteId, 'overview', range, signal);
}

export function getWebsiteTraffic(
  websiteId: string,
  range: AnalyticsDateRange,
  signal?: AbortSignal,
) {
  return websiteAnalyticsRequest<WebsiteTrafficAnalytics>(websiteId, 'traffic', range, signal);
}

export function getWebsiteSources(
  websiteId: string,
  range: AnalyticsDateRange,
  signal?: AbortSignal,
) {
  return websiteAnalyticsRequest<WebsiteSourcesAnalytics>(websiteId, 'sources', range, signal);
}

export function getWebsiteIntelligence(
  websiteId: string,
  range: AnalyticsDateRange,
  signal?: AbortSignal,
) {
  return websiteAnalyticsRequest<WebsiteIntelligenceAnalytics>(websiteId, 'intelligence', range, signal);
}

export function getWebsiteBehavior(
  websiteId: string,
  range: AnalyticsDateRange,
  signal?: AbortSignal,
) {
  return websiteAnalyticsRequest<WebsiteBehaviorAnalytics>(websiteId, 'behavior', range, signal);
}

export function getWebsiteTopPages(
  websiteId: string,
  range: AnalyticsDateRange,
  signal?: AbortSignal,
) {
  return websiteAnalyticsRequest<WebsiteTopPagesAnalytics>(websiteId, 'top-pages', range, signal);
}

export function getWebsitePageInventory(
  websiteId: string,
  range: AnalyticsDateRange,
  page = 1,
  pageSize = 100,
  signal?: AbortSignal,
) {
  const query = new URLSearchParams({
    startDate: range.startDate,
    endDate: range.endDate,
    page: String(page),
    pageSize: String(pageSize),
  });
  const path = `/websites/${encodeURIComponent(websiteId)}/pages?${query.toString()}`;
  return apiRequest<WebsitePageInventory>(path, { signal });
}

export function listBusinessWorkspaces(signal?: AbortSignal) {
  return apiRequest<BusinessWorkspaceRecord[]>('/workspaces', { signal });
}

export function createBusinessWorkspace(name: string) {
  return apiRequest<BusinessWorkspaceRecord>('/workspaces', {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
}

export function getBusinessWorkspace(workspaceId: string) {
  return apiRequest<BusinessWorkspaceRecord>(`/workspaces/${encodeURIComponent(workspaceId)}`);
}

export function updateBusinessWorkspace(workspaceId: string, name: string) {
  return apiRequest<BusinessWorkspaceRecord>(`/workspaces/${encodeURIComponent(workspaceId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ name }),
  });
}

export function getWorkspaceMembers(workspaceId: string) {
  return apiRequest<{ members: WorkspaceMemberRecord[]; invitations: WorkspaceInvitationRecord[] }>(
    `/workspaces/${encodeURIComponent(workspaceId)}/members`,
  );
}

export function inviteWorkspaceMember(workspaceId: string, email: string, role: 'ADMIN' | 'MEMBER' | 'VIEWER') {
  return apiRequest<WorkspaceInvitationRecord & { emailDelivered: boolean }>(
    `/workspaces/${encodeURIComponent(workspaceId)}/members/invitations`,
    { method: 'POST', body: JSON.stringify({ email, role }) },
  );
}

export function revokeWorkspaceInvitation(workspaceId: string, invitationId: string) {
  return apiRequest(`/workspaces/${encodeURIComponent(workspaceId)}/members/invitations/${encodeURIComponent(invitationId)}`, {
    method: 'DELETE',
  });
}

export function reissueWorkspaceInvitation(workspaceId: string, invitationId: string) {
  return apiRequest<WorkspaceInvitationRecord & { emailDelivered: boolean }>(
    `/workspaces/${encodeURIComponent(workspaceId)}/members/invitations/${encodeURIComponent(invitationId)}/reissue`,
    { method: 'POST' },
  );
}

export function changeWorkspaceMemberRole(
  workspaceId: string,
  memberId: string,
  role: 'ADMIN' | 'MEMBER' | 'VIEWER',
) {
  return apiRequest<WorkspaceMemberRecord>(
    `/workspaces/${encodeURIComponent(workspaceId)}/members/${encodeURIComponent(memberId)}`,
    { method: 'PATCH', body: JSON.stringify({ role }) },
  );
}

export function removeWorkspaceMember(workspaceId: string, memberId: string) {
  return apiRequest(
    `/workspaces/${encodeURIComponent(workspaceId)}/members/${encodeURIComponent(memberId)}`,
    { method: 'DELETE' },
  );
}

export function acceptWorkspaceInvitation(token: string) {
  return apiRequest('/workspaces/invitations/accept', {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
}

export function getWorkspaceSocialConnections(workspaceId: string) {
  return apiRequest<SocialConnectionRecord[]>(
    `/social/workspaces/${encodeURIComponent(workspaceId)}/social/connections`,
  );
}

export function initiateInstagramConnection(workspaceId: string) {
  return apiRequest<{ authorizationUrl: string }>(
    `/social/workspaces/${encodeURIComponent(workspaceId)}/social/instagram/authorize`,
    { method: 'POST' },
  );
}

export function initiateYouTubeConnection(workspaceId: string) {
  return apiRequest<{ authorizationUrl: string }>(
    `/social/workspaces/${encodeURIComponent(workspaceId)}/social/youtube/authorize`,
    { method: 'POST' },
  );
}

export function initiateFacebookConnection(workspaceId: string) {
  return apiRequest<{ authorizationUrl: string }>(
    `/social/workspaces/${encodeURIComponent(workspaceId)}/social/facebook/authorize`,
    { method: 'POST' },
  );
}

export function initiateTikTokConnection(workspaceId: string) {
  return apiRequest<{ authorizationUrl: string }>(
    `/social/workspaces/${encodeURIComponent(workspaceId)}/social/tiktok/authorize`,
    { method: 'POST' },
  );
}

export function initiateLinkedInConnection(workspaceId: string) {
  return apiRequest<{ authorizationUrl: string }>(
    `/social/workspaces/${encodeURIComponent(workspaceId)}/social/linkedin/authorize`,
    { method: 'POST' },
  );
}

export function syncInstagramConnection(workspaceId: string, connectionId: string) {
  return syncSocialConnection(workspaceId, connectionId);
}

export function syncSocialConnection(workspaceId: string, connectionId: string) {
  return apiRequest<{ queued: boolean }>(
    `/social/workspaces/${encodeURIComponent(workspaceId)}/social/connections/${encodeURIComponent(connectionId)}/sync`,
    { method: 'POST' },
  );
}

export function getInstagramConnectionMetrics(workspaceId: string, connectionId: string) {
  return getSocialConnectionMetrics(workspaceId, connectionId);
}

export function getSocialConnectionMetrics(workspaceId: string, connectionId: string) {
  return apiRequest<SocialMetricRecord[]>(
    `/social/workspaces/${encodeURIComponent(workspaceId)}/social/connections/${encodeURIComponent(connectionId)}/metrics`,
  );
}

export function getSocialConnectionMediaItems(workspaceId: string, connectionId: string) {
  return apiRequest<SocialMediaItemRecord[]>(
    `/social/workspaces/${encodeURIComponent(workspaceId)}/social/connections/${encodeURIComponent(connectionId)}/media`,
  );
}

export function getLinkedInConnectionOrganizations(workspaceId: string, connectionId: string) {
  return apiRequest<LinkedInOrganizationRecord[]>(
    `/social/workspaces/${encodeURIComponent(workspaceId)}/social/connections/${encodeURIComponent(connectionId)}/linkedin-organizations`,
  );
}

export function disconnectInstagramConnection(workspaceId: string, connectionId: string) {
  return disconnectSocialConnection(workspaceId, connectionId);
}

export function disconnectSocialConnection(workspaceId: string, connectionId: string) {
  return apiRequest<null>(
    `/social/workspaces/${encodeURIComponent(workspaceId)}/social/connections/${encodeURIComponent(connectionId)}`,
    { method: 'DELETE' },
  );
}

export function getWebsitePageDetails(
  websiteId: string,
  pageId: string,
  signal?: AbortSignal,
) {
  return apiRequest<WebsitePageDetails>(
    `/websites/${encodeURIComponent(websiteId)}/pages/${encodeURIComponent(pageId)}`,
    { signal },
  );
}

export function refreshWebsitePageInventory(websiteId: string, signal?: AbortSignal) {
  return apiRequest<WebsitePageInventoryRefresh>(
    `/websites/${encodeURIComponent(websiteId)}/pages/refresh`,
    { method: 'POST', signal },
  );
}

export function getPageScreenshotInventory(
  websiteId: string,
  pageId: string,
  signal?: AbortSignal,
) {
  return apiRequest<PageScreenshotInventory>(
    `/websites/${encodeURIComponent(websiteId)}/pages/${encodeURIComponent(pageId)}/screenshots`,
    { signal },
  );
}

export function queuePageScreenshotCapture(websiteId: string, pageId: string, signal?: AbortSignal) {
  return apiRequest<PageScreenshotCaptureRequest>(
    `/websites/${encodeURIComponent(websiteId)}/pages/${encodeURIComponent(pageId)}/screenshots`,
    { method: 'POST', signal },
  );
}

export function getPageScreenshotImage(
  websiteId: string,
  pageId: string,
  screenshotId: string,
  signal?: AbortSignal,
) {
  return apiRequestBlob(
    `/websites/${encodeURIComponent(websiteId)}/pages/${encodeURIComponent(pageId)}/screenshots/${encodeURIComponent(screenshotId)}/content`,
    { signal },
  );
}

export async function runPageScreenshotDiagnostic(
  websiteId: string,
  pageId: string,
  mode: ScreenshotDiagnosticMode,
  signal?: AbortSignal,
): Promise<PageScreenshotDiagnosticResponse> {
  const path = `/websites/${encodeURIComponent(websiteId)}/pages/${encodeURIComponent(pageId)}/screenshots/diagnostic`;
  const response = await authenticatedApiRequest(
    path,
    { method: 'POST', body: JSON.stringify({ mode }), signal },
    false,
  );
  const image = await response.blob();
  const responseMode = response.headers.get('X-Screenshot-Diagnostic-Mode');
  const width = parseDiagnosticHeaderNumber(response.headers.get('X-Screenshot-Width'));
  const height = parseDiagnosticHeaderNumber(response.headers.get('X-Screenshot-Height'));
  const bytes = parseDiagnosticHeaderNumber(response.headers.get('X-Screenshot-Bytes'));
  const elapsedMs = parseDiagnosticHeaderNumber(response.headers.get('X-Screenshot-Elapsed-Ms'));
  return {
    image,
    httpStatus: response.status,
    ...(responseMode === 'viewport' || responseMode === 'full_page'
      ? { captureMode: responseMode }
      : {}),
    ...(width !== undefined ? { width } : {}),
    ...(height !== undefined ? { height } : {}),
    ...(bytes !== undefined ? { bytes } : {}),
    ...(elapsedMs !== undefined ? { elapsedMs } : {}),
  };
}

function parseDiagnosticHeaderNumber(value: string | null): number | undefined {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : undefined;
}

type PasswordRecoveryResponse = {
  success: true;
  data: null;
  message: string;
};

async function passwordRecoveryRequest(
  path: '/auth/forgot-password' | '/auth/reset-password',
  body: { email: string } | { token: string; password: string },
): Promise<PasswordRecoveryResponse> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(AUTH_REQUEST_TIMEOUT_MS),
  });
  const payload = await parseJsonBody(response);

  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload?.error?.message ?? payload?.message ?? 'Password recovery request failed',
      payload,
    );
  }

  if (payload?.success !== true || payload.data !== null || typeof payload.message !== 'string') {
    throw new ApiError(502, 'Password recovery response was invalid', payload);
  }

  return {
    success: true,
    data: null,
    message: payload.message,
  };
}

export function requestPasswordReset(email: string): Promise<PasswordRecoveryResponse> {
  return passwordRecoveryRequest('/auth/forgot-password', { email });
}

export function resetPassword(token: string, password: string): Promise<PasswordRecoveryResponse> {
  return passwordRecoveryRequest('/auth/reset-password', { token, password });
}

export async function loginWithEmail(credentials: { email: string; password: string }) {
  const payload = await apiRequest<{ accessToken: string; refreshToken: string; user: Record<string, unknown> }>(`/auth/login`, {
    method: 'POST',
    body: JSON.stringify(credentials),
  });

  await setStoredSessionWithRefreshLock({
    accessToken: payload.accessToken,
    refreshToken: payload.refreshToken,
    user: payload.user,
  });
  sessionExpiryNotified = false;
  return payload;
}

export async function registerWithEmail(credentials: { name: string; email: string; password: string }) {
  const payload = await apiRequest<{ accessToken: string; refreshToken: string; user: Record<string, unknown> }>(`/auth/register`, {
    method: 'POST',
    body: JSON.stringify(credentials),
  });

  await setStoredSessionWithRefreshLock({
    accessToken: payload.accessToken,
    refreshToken: payload.refreshToken,
    user: payload.user,
  });
  sessionExpiryNotified = false;
  return payload;
}

async function revokeRefreshToken(refreshToken: string) {
  const response = await fetch(`${API_BASE_URL}/auth/logout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
    signal: AbortSignal.timeout(AUTH_REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    const payload = await parseJsonBody(response);
    throw new ApiError(
      response.status,
      payload?.error?.message ?? payload?.message ?? 'Logout request failed',
      payload,
    );
  }
}

export async function logoutCurrentUser() {
  let refreshTokenToRevoke: string | null = null;
  const clearAndRevoke = async () => {
    const session = getStoredSession();
    refreshTokenToRevoke = session.refreshToken;
    clearStoredSession();
    if (refreshTokenToRevoke) await revokeRefreshToken(refreshTokenToRevoke);
  };

  try {
    if (typeof navigator !== 'undefined' && navigator.locks?.request) {
      await navigator.locks.request(REFRESH_LOCK_NAME, { mode: 'exclusive' }, clearAndRevoke);
    } else {
      await clearAndRevoke();
    }
  } catch {
    const token = refreshTokenToRevoke ?? getStoredSession().refreshToken;
    clearStoredSession();
    if (token && !refreshTokenToRevoke) {
      try {
        await revokeRefreshToken(token);
      } catch {
        // Local logout remains complete if server-side revocation is unavailable.
      }
    }
  }
}

export async function fetchCurrentUser() {
  return apiRequest<{ id?: string; name?: string; email?: string; role?: string }>(`/auth/me`);
}
