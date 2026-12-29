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
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  apiRequest,
  listBusinessWorkspaces,
  type BusinessWorkspaceRecord,
} from '../lib/api';
import { useAuth } from './auth-provider';

export type WebsiteRecord = {
  _id: string;
  name: string;
  url?: string;
  domain?: string;
  status?: string;
  trackingId?: string;
  archived?: boolean;
  [key: string]: unknown;
};

export type DateRange = {
  from: string;
  to: string;
  label: string;
  requestTo: string;
};

type DashboardContextValue = {
  websites: WebsiteRecord[];
  workspaces: BusinessWorkspaceRecord[];
  selectedWorkspace: BusinessWorkspaceRecord | null;
  selectedWebsite: WebsiteRecord | null;
  websiteLoading: boolean;
  workspaceLoading: boolean;
  workspaceError: string | null;
  websiteError: string | null;
  dateRange: DateRange;
  setDateRange: (nextRange: DateRange) => void;
  setWebsiteId: (websiteId: string) => void;
  setWorkspaceId: (workspaceId: string) => void;
  refreshWebsites: () => Promise<void>;
  refreshWorkspaces: () => Promise<void>;
};

const DashboardContext = createContext<DashboardContextValue | undefined>(undefined);

const addDays = (date: Date, amount: number) => {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + amount);
  return next;
};

const isoDate = (date: Date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())).toISOString().slice(0, 10);

const normalizeDateValue = (value: string | null | undefined) => {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10) === value ? date : null;
};

const normalizeDateRange = (input: Partial<DateRange>): DateRange => {
  const fromDate = normalizeDateValue(input.from);
  const toDate = normalizeDateValue(input.to);

  if (!fromDate || !toDate) {
    return defaultRange();
  }

  const start = fromDate.getTime() <= toDate.getTime() ? input.from! : input.to!;
  const end = fromDate.getTime() <= toDate.getTime() ? input.to! : input.from!;
  const requestTo = start === end ? isoDate(addDays(toDate, 1)) : end;

  return {
    from: start,
    to: end,
    label: input.label ?? 'Custom range',
    requestTo,
  };
};

export function createCustomDateRange(from: string, to: string): DateRange | null {
  if (!normalizeDateValue(from) || !normalizeDateValue(to)) {
    return null;
  }

  return normalizeDateRange({ from, to, label: 'Custom range' });
}

const defaultRange = (): DateRange => {
  const end = new Date();
  const start = addDays(end, -29);
  return normalizeDateRange({ from: isoDate(start), to: isoDate(end), label: 'Last 30 days' });
};

const safeWebsiteStatus = (status?: string) => (status ?? '').toLowerCase();

export function DashboardProvider({ children }: { children: ReactNode }) {
  const [websites, setWebsites] = useState<WebsiteRecord[]>([]);
  const [workspaces, setWorkspaces] = useState<BusinessWorkspaceRecord[]>([]);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem('tmtr20_selected_workspace');
  });
  const [websiteError, setWebsiteError] = useState<string | null>(null);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [websiteLoading, setWebsiteLoading] = useState(false);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [dateRange, setDateRangeState] = useState<DateRange>(defaultRange());
  const requestGenerationRef = useRef({ websites: 0, workspaces: 0 });

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const params = useParams<{ websiteId?: string }>();
  const { accessToken } = useAuth();

  const refreshWebsites = useCallback(async () => {
    if (!accessToken) return;
    const generation = ++requestGenerationRef.current.websites;
    setWebsiteLoading(true);
    setWebsiteError(null);

    try {
      const nextWebsites = await apiRequest<WebsiteRecord[]>('/websites');
      if (requestGenerationRef.current.websites !== generation) return;
      setWebsites(nextWebsites.filter((website) => safeWebsiteStatus(website.status) !== 'archived'));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to load websites';
      setWebsiteError(message);
    } finally {
      if (requestGenerationRef.current.websites === generation) setWebsiteLoading(false);
    }
  }, [accessToken]);

  const refreshWorkspaces = useCallback(async () => {
    if (!accessToken) return;
    const generation = ++requestGenerationRef.current.workspaces;
    setWorkspaceLoading(true);
    setWorkspaceError(null);
    try {
      const nextWorkspaces = await listBusinessWorkspaces();
      if (requestGenerationRef.current.workspaces !== generation) return;
      setWorkspaces(nextWorkspaces);
    } catch (error) {
      setWorkspaces([]);
      if (requestGenerationRef.current.workspaces === generation) {
        setWorkspaceError(error instanceof Error ? error.message : 'Unable to load business workspaces.');
      }
    } finally {
      if (requestGenerationRef.current.workspaces === generation) setWorkspaceLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void refreshWebsites();
    void refreshWorkspaces();
  }, [refreshWebsites, refreshWorkspaces]);

  useEffect(() => {
    const incomingFrom = searchParams.get('startDate') ?? searchParams.get('from');
    const incomingTo = searchParams.get('endDate') ?? searchParams.get('to');

    if (incomingFrom && incomingTo) {
      setDateRangeState(normalizeDateRange({ from: incomingFrom, to: incomingTo, label: 'Custom range' }));
      return;
    }

    setDateRangeState(defaultRange());
  }, [searchParams]);

  const setDateRange = useCallback(
    (nextRange: DateRange) => {
      const safeRange = normalizeDateRange(nextRange);
      setDateRangeState(safeRange);
      const params = new URLSearchParams(searchParams.toString());
      params.set('startDate', safeRange.from);
      params.set('endDate', safeRange.to);
      const nextUrl = `${pathname}?${params.toString()}`;
      router.replace(nextUrl);
    },
    [pathname, router, searchParams],
  );

  const setWebsiteId = useCallback(
    (websiteId: string) => {
      const params = new URLSearchParams(searchParams.toString());
      const nextUrl = `/websites/${websiteId}/overview?${params.toString() || ''}`;
      router.push(nextUrl.replace(/\?$/, ''));
    },
    [router, searchParams],
  );

  const selectedWorkspace = useMemo(() => {
    const currentId = selectedWorkspaceId ?? workspaces[0]?.id ?? workspaces[0]?._id ?? null;
    return workspaces.find((workspace) => (workspace.id ?? workspace._id) === currentId) ??
      workspaces[0] ?? null;
  }, [selectedWorkspaceId, workspaces]);

  useEffect(() => {
    if (!workspaces.length) return;
    const selectedId = selectedWorkspaceId ?? workspaces[0]?.id ?? workspaces[0]?._id;
    if (!selectedId) return;
    const exists = workspaces.some((workspace) => (workspace.id ?? workspace._id) === selectedId);
    if (!exists) {
      const fallbackId = workspaces[0]?.id ?? workspaces[0]?._id;
      if (fallbackId) setSelectedWorkspaceId(fallbackId);
    }
  }, [selectedWorkspaceId, workspaces]);

  const workspaceWebsites = useMemo(
    () => websites.filter((website) => {
      const workspaceId = typeof website.workspaceId === 'string' ? website.workspaceId : undefined;
      const selectedId = selectedWorkspace?.id ?? selectedWorkspace?._id;
      return Boolean(selectedId && workspaceId === selectedId);
    }),
    [selectedWorkspace, websites],
  );

  const setWorkspaceId = useCallback((workspaceId: string) => {
    const nextWorkspaceWebsites = websites.filter((website) =>
      typeof website.workspaceId === 'string' && website.workspaceId === workspaceId,
    );
    setSelectedWorkspaceId(workspaceId);
    try {
      window.localStorage.setItem('tmtr20_selected_workspace', workspaceId);
    } catch {
      // Workspace selection still applies for this visit.
    }
    if (pathname === '/marketing' || pathname === '/settings/marketing-integrations') return;
    const nextWebsite = nextWorkspaceWebsites[0];
    if (nextWebsite) {
      const params = new URLSearchParams(searchParams.toString());
      router.push(`/websites/${nextWebsite._id}/overview${params.toString() ? `?${params.toString()}` : ''}`);
    } else {
      router.push('/websites');
    }
  }, [pathname, router, searchParams, websites]);

  useEffect(() => {
    if (!workspaces.length || selectedWorkspaceId) return;
    const firstWorkspaceId = workspaces[0]?.id ?? workspaces[0]?._id;
    if (firstWorkspaceId) setSelectedWorkspaceId(firstWorkspaceId);
  }, [selectedWorkspaceId, workspaces]);

  const selectedWebsite = useMemo(() => {
    if (!params?.websiteId) return workspaceWebsites[0] ?? null;
    const requested = workspaceWebsites.find((website) => website._id === params.websiteId);
    if (requested) return requested;
    return null;
  }, [params?.websiteId, workspaceWebsites]);

  const value = useMemo<DashboardContextValue>(
    () => ({
      websites: workspaceWebsites,
      workspaces,
      selectedWorkspace,
      workspaceError,
      selectedWebsite,
      websiteLoading,
      workspaceLoading,
      websiteError,
      dateRange,
      setDateRange,
      setWebsiteId,
      setWorkspaceId,
      refreshWebsites,
      refreshWorkspaces,
    }),
    [dateRange, refreshWebsites, refreshWorkspaces, selectedWebsite, selectedWorkspace, setDateRange, websiteError, workspaceError, websiteLoading, workspaceLoading, websites, workspaceWebsites, workspaces, setWebsiteId, setWorkspaceId],
  );

  return <DashboardContext.Provider value={value}>{children}</DashboardContext.Provider>;
}

export function useDashboard() {
  const context = useContext(DashboardContext);
  if (!context) {
    throw new Error('useDashboard must be used inside a DashboardProvider');
  }
  return context;
}

export const datePresets = [
  { label: 'Today', value: 'today' },
  { label: 'Yesterday', value: 'yesterday' },
  { label: 'This week', value: 'this_week' },
  { label: 'Last 7 days', value: 'last_7_days' },
  { label: 'Last 30 days', value: 'last_30_days' },
  { label: 'This month', value: 'this_month' },
  { label: 'Previous month', value: 'previous_month' },
] as const;

export function createRangeForPreset(preset: (typeof datePresets)[number]['value']): DateRange {
  const end = new Date();
  const start = new Date();

  switch (preset) {
    case 'today':
      return normalizeDateRange({ from: isoDate(end), to: isoDate(end), label: 'Today' });
    case 'yesterday': {
      const yesterday = addDays(end, -1);
      return normalizeDateRange({ from: isoDate(yesterday), to: isoDate(yesterday), label: 'Yesterday' });
    }
    case 'this_week': {
      const dayOfWeek = end.getUTCDay();
      const startOfWeek = addDays(end, dayOfWeek === 0 ? -6 : 1 - dayOfWeek);
      return normalizeDateRange({ from: isoDate(startOfWeek), to: isoDate(end), label: 'This week' });
    }
    case 'last_7_days': {
      const from = addDays(end, -6);
      return normalizeDateRange({ from: isoDate(from), to: isoDate(end), label: 'Last 7 days' });
    }
    case 'last_30_days': {
      const from = addDays(end, -29);
      return normalizeDateRange({ from: isoDate(from), to: isoDate(end), label: 'Last 30 days' });
    }
    case 'this_month': {
      const from = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1));
      return normalizeDateRange({ from: isoDate(from), to: isoDate(end), label: 'This month' });
    }
    case 'previous_month': {
      const firstOfCurrentMonth = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1));
      const previousMonthStart = new Date(Date.UTC(firstOfCurrentMonth.getUTCFullYear(), firstOfCurrentMonth.getUTCMonth() - 1, 1));
      const previousMonthEnd = new Date(Date.UTC(firstOfCurrentMonth.getUTCFullYear(), firstOfCurrentMonth.getUTCMonth(), 0));
      return normalizeDateRange({ from: isoDate(previousMonthStart), to: isoDate(previousMonthEnd), label: 'Previous month' });
    }
    default:
      return defaultRange();
  }
}
