'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, BarChart3, Camera, CheckCircle2, Copy, Gauge, MousePointer2, RefreshCw, ScrollText, Users } from 'lucide-react';
import { AuthGuard } from '../../../../components/auth-guard';
import { LoadingState } from '../../../../components/loading-state';
import { useDashboard } from '../../../../components/dashboard-context';
import { ScreenshotClickOverlay } from '../../../../components/screenshot-click-overlay';
import {
  ApiError,
  getWebsiteBehavior,
  getPageScreenshotImage,
  getPageScreenshotInventory,
  getWebsitePageInventory,
  queuePageScreenshotCapture,
  refreshWebsitePageInventory,
  runPageScreenshotDiagnostic,
  type PageScreenshotInventory,
  type ScreenshotDiagnosticMode,
  type WebsiteBehaviorAnalytics,
  type WebsitePageDiscoveryInfo,
  type WebsitePageInventoryItem,
} from '../../../../lib/api';

const scrollThresholds = [25, 50, 75, 90, 100] as const;
const inventoryPageSize = 250;
const screenshotDiagnosticPrefix = '[TMTR20 Screenshot Diagnostics]';

type ScreenshotDiagnosticResult = {
  mode: ScreenshotDiagnosticMode;
  succeeded: boolean;
  startedAt: string;
  completedAt: string;
  durationMs: number;
  httpStatus?: number;
  captureMode?: ScreenshotDiagnosticMode;
  width?: number;
  height?: number;
  bytes?: number;
  serverElapsedMs?: number;
  errorName?: string;
  errorMessage?: string;
  errorCode?: string;
};

const asNumber = (value: unknown) => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};

const formatLabel = (value: string) => value
  .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
  .replace(/[_-]+/g, ' ')
  .replace(/\b\w/g, (char) => char.toUpperCase());

const formatTiming = (milliseconds: number) => {
  const totalSeconds = Math.max(0, Math.round(milliseconds / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${seconds}s`;
};

function describeScreenshotDiagnosticError(cause: unknown): {
  errorName: string;
  errorMessage: string;
  httpStatus?: number;
  errorCode?: string;
} {
  if (cause instanceof ApiError) {
    return {
      errorName: 'ApiError',
      errorMessage: cause.message,
      ...(cause.status ? { httpStatus: cause.status } : {}),
      ...(cause.code ? { errorCode: cause.code } : {}),
    };
  }
  if (cause instanceof DOMException && cause.name === 'TimeoutError') {
    return { errorName: 'TimeoutError', errorMessage: 'The diagnostic request timed out.' };
  }
  if (cause instanceof TypeError) {
    return { errorName: 'NetworkError', errorMessage: 'The diagnostic request could not reach the backend.' };
  }
  return { errorName: 'UnexpectedError', errorMessage: 'An unexpected diagnostic error occurred.' };
}

function ErrorPanel({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="panel-state error-state">
      <AlertTriangle size={18} />
      <div>
        <h3>Unable to load behaviour data</h3>
        <p>{message}</p>
      </div>
      {onRetry && (
        <button type="button" className="primary-button compact" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

export default function BehaviorPage() {
  const { selectedWebsite, dateRange } = useDashboard();
  const [data, setData] = useState<WebsiteBehaviorAnalytics | null>(null);
  const [pages, setPages] = useState<WebsitePageInventoryItem[]>([]);
  const [discovery, setDiscovery] = useState<WebsitePageDiscoveryInfo | null>(null);
  const [inventoryTotal, setInventoryTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedPage, setSelectedPage] = useState<string>('all');
  const [retryVersion, setRetryVersion] = useState(0);
  const [refreshingInventory, setRefreshingInventory] = useState(false);
  const [loadingMorePages, setLoadingMorePages] = useState(false);
  const [inventoryError, setInventoryError] = useState<string | null>(null);
  const [screenshotInventory, setScreenshotInventory] = useState<PageScreenshotInventory | null>(null);
  const [screenshotImageUrl, setScreenshotImageUrl] = useState<string | null>(null);
  const [selectedScreenshotId, setSelectedScreenshotId] = useState<string | null>(null);
  const [screenshotLoading, setScreenshotLoading] = useState(false);
  const [screenshotImageLoading, setScreenshotImageLoading] = useState(false);
  const [screenshotError, setScreenshotError] = useState<string | null>(null);
  const [screenshotDimensions, setScreenshotDimensions] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [recapturingScreenshot, setRecapturingScreenshot] = useState(false);
  const [screenshotReloadVersion, setScreenshotReloadVersion] = useState(0);
  const [screenshotDiagnosticResults, setScreenshotDiagnosticResults] = useState<ScreenshotDiagnosticResult[] | null>(null);
  const [screenshotDiagnosticResultTarget, setScreenshotDiagnosticResultTarget] = useState<{
    websiteId: string;
    pageId: string;
  } | null>(null);
  const [screenshotDiagnosticsRunning, setScreenshotDiagnosticsRunning] = useState(false);
  const [screenshotDiagnosticCopyStatus, setScreenshotDiagnosticCopyStatus] = useState<string | null>(null);
  const refreshControllerRef = useRef<AbortController | null>(null);
  const morePagesControllerRef = useRef<AbortController | null>(null);
  const previousWebsiteIdRef = useRef<string | null>(null);
  const inventoryPageRef = useRef(1);
  const screenshotDiagnosticControllerRef = useRef<AbortController | null>(null);
  const screenshotDiagnosticRunIdRef = useRef(0);
  const screenshotDiagnosticTargetRef = useRef({
    websiteId: selectedWebsite?._id ?? null,
    pageId: selectedPage,
  });
  screenshotDiagnosticTargetRef.current = {
    websiteId: selectedWebsite?._id ?? null,
    pageId: selectedPage,
  };

  useEffect(() => {
    const controller = new AbortController();
    const websiteId = selectedWebsite?._id;
    const websiteChanged = previousWebsiteIdRef.current !== (websiteId ?? null);

    if (websiteChanged) {
      previousWebsiteIdRef.current = websiteId ?? null;
      inventoryPageRef.current = 1;
      setPages([]);
      setInventoryTotal(0);
      setDiscovery(null);
      setSelectedPage('all');
    }

    if (!websiteId) {
      setData(null);
      setPages([]);
      setDiscovery(null);
      setError(null);
      setLoading(false);
      setInventoryTotal(0);
      setSelectedPage('all');
      inventoryPageRef.current = 1;
      return () => {
        controller.abort();
        refreshControllerRef.current?.abort();
        morePagesControllerRef.current?.abort();
      };
    }

    setLoading(true);
    setError(null);
    setInventoryError(null);
    const range = { startDate: dateRange.from, endDate: dateRange.requestTo };
    const pageCount = websiteChanged ? 1 : inventoryPageRef.current;

    void Promise.all([
      getWebsiteBehavior(websiteId, range, controller.signal),
      Promise.all(Array.from({ length: pageCount }, (_, index) =>
        getWebsitePageInventory(websiteId, range, index + 1, inventoryPageSize, controller.signal))),
    ])
      .then(([behavior, inventoryPages]) => {
        if (controller.signal.aborted) return;
        setData(behavior);
        setPages(inventoryPages.flatMap((inventory) => inventory.pages));
        const latestInventory = inventoryPages[inventoryPages.length - 1];
        setDiscovery(latestInventory?.discovery ?? null);
        const loadedPage = latestInventory?.pagination.page ?? 1;
        inventoryPageRef.current = loadedPage;
        setInventoryTotal(latestInventory?.pagination.total ?? 0);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setError(cause instanceof ApiError ? cause.message : 'The behaviour data could not be loaded.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => {
      controller.abort();
      refreshControllerRef.current?.abort();
      morePagesControllerRef.current?.abort();
    };
  }, [selectedWebsite?._id, dateRange.from, dateRange.requestTo, retryVersion]);

  useEffect(() => {
    const websiteId = selectedWebsite?._id;
    if (!websiteId || (discovery?.status !== 'pending' && discovery?.status !== 'running')) return;

    const controller = new AbortController();
    let timer: number | undefined;
    const pollInventory = () => {
      timer = window.setTimeout(async () => {
        try {
          const latestInventory = await getWebsitePageInventory(
            websiteId,
            { startDate: dateRange.from, endDate: dateRange.requestTo },
            1,
            1,
            controller.signal,
          );
          if (controller.signal.aborted) return;
          setInventoryTotal(latestInventory.pagination.total);
          setDiscovery(latestInventory.discovery);
          setInventoryError(null);
          if (latestInventory.discovery.status === 'pending' || latestInventory.discovery.status === 'running') {
            pollInventory();
          } else {
            const pageCount = Math.max(1, inventoryPageRef.current);
            const inventoryPages = await Promise.all(Array.from({ length: pageCount }, (_, index) =>
              getWebsitePageInventory(
                websiteId,
                { startDate: dateRange.from, endDate: dateRange.requestTo },
                index + 1,
                inventoryPageSize,
                controller.signal,
              )));
            if (controller.signal.aborted) return;
            setPages(inventoryPages.flatMap((inventory) => inventory.pages));
          }
        } catch (cause: unknown) {
          if (controller.signal.aborted) return;
          setInventoryError(cause instanceof ApiError ? cause.message : 'Discovery status could not be refreshed.');
          pollInventory();
        }
      }, 5_000);
    };
    pollInventory();

    return () => {
      controller.abort();
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [selectedWebsite?._id, dateRange.from, dateRange.requestTo, discovery?.status]);

  const heatmapClicks = data?.clicks ?? [];

  const availablePages = useMemo(() => pages.map((page) => page.id), [pages]);
  const selectedPageRecord = pages.find((page) => page.id === selectedPage);

  useEffect(() => {
    if (selectedPage !== 'all' && !availablePages.includes(selectedPage)) setSelectedPage('all');
  }, [availablePages, selectedPage]);

  const filteredClicks = useMemo(() => {
    if (!heatmapClicks.length) return [];
    if (selectedPage === 'all') return heatmapClicks;
    return heatmapClicks.filter((point) => point.canonicalPageKey === selectedPageRecord?.canonicalPageKey);
  }, [heatmapClicks, selectedPage, selectedPageRecord?.canonicalPageKey]);

  useEffect(() => {
    const websiteId = selectedWebsite?._id;
    if (!websiteId || selectedPage === 'all') {
      setScreenshotInventory(null);
      setScreenshotImageUrl(null);
      setSelectedScreenshotId(null);
      setScreenshotError(null);
      setScreenshotDimensions(null);
      setScreenshotLoading(false);
      return;
    }

    const controller = new AbortController();
    setScreenshotInventory(null);
    setScreenshotImageUrl(null);
    setSelectedScreenshotId(null);
    setScreenshotDimensions(null);
    setScreenshotLoading(true);
    setScreenshotError(null);
    void getPageScreenshotInventory(websiteId, selectedPage, controller.signal)
      .then((inventory) => {
        if (controller.signal.aborted) return;
        setScreenshotInventory(inventory);
        setSelectedScreenshotId(inventory.latest?.id ?? null);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setScreenshotError(cause instanceof ApiError ? cause.message : 'Screenshot details could not be loaded.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setScreenshotLoading(false);
      });
    return () => controller.abort();
  }, [selectedWebsite?._id, selectedPage, screenshotReloadVersion]);

  useEffect(() => {
    screenshotDiagnosticRunIdRef.current += 1;
    screenshotDiagnosticControllerRef.current?.abort();
    screenshotDiagnosticControllerRef.current = null;
    setScreenshotDiagnosticResults(null);
    setScreenshotDiagnosticResultTarget(null);
    setScreenshotDiagnosticsRunning(false);
    setScreenshotDiagnosticCopyStatus(null);
    return () => {
      screenshotDiagnosticRunIdRef.current += 1;
      screenshotDiagnosticControllerRef.current?.abort();
      screenshotDiagnosticControllerRef.current = null;
    };
  }, [selectedWebsite?._id, selectedPage]);

  const selectedScreenshot = screenshotInventory?.versions.find(
    (version) => version.id === selectedScreenshotId,
  ) ?? screenshotInventory?.latest;
  const visibleScreenshotDiagnosticResults =
    screenshotDiagnosticResultTarget &&
    screenshotDiagnosticResultTarget.websiteId === selectedWebsite?._id &&
    screenshotDiagnosticResultTarget.pageId === selectedPage
      ? screenshotDiagnosticResults
      : null;

  useEffect(() => {
    const websiteId = selectedWebsite?._id;
    if (
      !websiteId ||
      selectedPage === 'all' ||
      !screenshotInventory?.storageConfigured ||
      !selectedScreenshot
    ) {
      setScreenshotImageUrl(null);
      setScreenshotImageLoading(false);
      return;
    }

    const controller = new AbortController();
    let imageUrl: string | null = null;
    setScreenshotImageUrl(null);
    setScreenshotImageLoading(true);
    setScreenshotDimensions(null);
    setScreenshotError(null);
    void getPageScreenshotImage(websiteId, selectedPage, selectedScreenshot.id, controller.signal)
      .then((image) => {
        if (controller.signal.aborted) return;
        imageUrl = URL.createObjectURL(image);
        setScreenshotImageUrl(imageUrl);
        setScreenshotImageLoading(false);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setScreenshotImageLoading(false);
          setScreenshotDimensions(null);
          setScreenshotError(cause instanceof ApiError ? cause.message : 'The screenshot image could not be loaded.');
        }
      });
    return () => {
      controller.abort();
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [selectedWebsite?._id, selectedPage, selectedScreenshot?.id, screenshotInventory?.storageConfigured]);

  useEffect(() => {
    const status = screenshotInventory?.activeCapture?.status;
    if (status !== 'pending' && status !== 'running') return;
    const timer = window.setTimeout(
      () => setScreenshotReloadVersion((version) => version + 1),
      5_000,
    );
    return () => window.clearTimeout(timer);
  }, [screenshotInventory?.activeCapture?.status, screenshotReloadVersion]);

  async function refreshInventory() {
    const websiteId = selectedWebsite?._id;
    if (!websiteId) return;

    refreshControllerRef.current?.abort();
    morePagesControllerRef.current?.abort();
    const controller = new AbortController();
    refreshControllerRef.current = controller;
    setRefreshingInventory(true);
    setInventoryError(null);

    try {
      const result = await refreshWebsitePageInventory(websiteId, controller.signal);
      if (controller.signal.aborted) return;
      setDiscovery(result);
    } catch (cause: unknown) {
      if (controller.signal.aborted) return;
      setInventoryError(cause instanceof ApiError ? cause.message : 'The page inventory could not be refreshed.');
    } finally {
      if (refreshControllerRef.current === controller) {
        refreshControllerRef.current = null;
        setRefreshingInventory(false);
      }
    }
  }

  async function loadMorePages() {
    const websiteId = selectedWebsite?._id;
    if (!websiteId || pages.length >= inventoryTotal || loadingMorePages) return;

    morePagesControllerRef.current?.abort();
    const controller = new AbortController();
    morePagesControllerRef.current = controller;
    setLoadingMorePages(true);
    setInventoryError(null);
    try {
      const inventory = await getWebsitePageInventory(
        websiteId,
        { startDate: dateRange.from, endDate: dateRange.requestTo },
        inventoryPageRef.current + 1,
        inventoryPageSize,
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setPages((current) => {
        const existingIds = new Set(current.map((page) => page.id));
        return [...current, ...inventory.pages.filter((page) => !existingIds.has(page.id))];
      });
      inventoryPageRef.current = inventory.pagination.page;
      setInventoryTotal(inventory.pagination.total);
    } catch (cause: unknown) {
      if (!controller.signal.aborted) {
        setInventoryError(cause instanceof ApiError ? cause.message : 'More pages could not be loaded.');
      }
    } finally {
      if (morePagesControllerRef.current === controller) {
        morePagesControllerRef.current = null;
        setLoadingMorePages(false);
      }
    }
  }

  async function recaptureSelectedPage() {
    const websiteId = selectedWebsite?._id;
    if (!websiteId || selectedPage === 'all') return;
    setRecapturingScreenshot(true);
    setScreenshotError(null);
    try {
      await queuePageScreenshotCapture(websiteId, selectedPage);
      setScreenshotReloadVersion((version) => version + 1);
    } catch (cause: unknown) {
      setScreenshotError(cause instanceof ApiError ? cause.message : 'Screenshot capture could not be queued.');
    } finally {
      setRecapturingScreenshot(false);
    }
  }

  async function runScreenshotDiagnostics() {
    const websiteId = selectedWebsite?._id;
    const pageId = selectedPage;
    if (
      !websiteId ||
      pageId === 'all' ||
      !selectedPageRecord ||
      screenshotDiagnosticControllerRef.current
    ) return;

    const controller = new AbortController();
    const runId = ++screenshotDiagnosticRunIdRef.current;
    screenshotDiagnosticControllerRef.current = controller;
    const isCurrentRun = () =>
      screenshotDiagnosticRunIdRef.current === runId &&
      screenshotDiagnosticTargetRef.current.websiteId === websiteId &&
      screenshotDiagnosticTargetRef.current.pageId === pageId &&
      !controller.signal.aborted;
    const results: ScreenshotDiagnosticResult[] = [];
    const runStartedAt = new Date().toISOString();
    setScreenshotDiagnosticsRunning(true);
    setScreenshotDiagnosticResults([]);
    setScreenshotDiagnosticResultTarget({ websiteId, pageId });
    setScreenshotDiagnosticCopyStatus(null);

    console.groupCollapsed(`${screenshotDiagnosticPrefix} run`);
    console.info({
      event: 'run_started',
      websiteId,
      pageId,
      startedAt: runStartedAt,
      modes: ['viewport', 'full_page'],
    });

    try {
      for (const mode of ['viewport', 'full_page'] as const) {
        if (!isCurrentRun()) return;
        const startedAt = new Date().toISOString();
        const startClock = performance.now();
        console.groupCollapsed(`${screenshotDiagnosticPrefix} ${mode}`);
        try {
          console.info({ event: 'attempt_started', websiteId, pageId, mode, startedAt });
          let result: ScreenshotDiagnosticResult;
          try {
            const diagnostic = await runPageScreenshotDiagnostic(
              websiteId,
              pageId,
              mode,
              controller.signal,
            );
            const completedAt = new Date().toISOString();
            result = {
              mode,
              succeeded: true,
              startedAt,
              completedAt,
              durationMs: Math.round(performance.now() - startClock),
              httpStatus: diagnostic.httpStatus,
              ...(diagnostic.captureMode ? { captureMode: diagnostic.captureMode } : {}),
              ...(diagnostic.width !== undefined ? { width: diagnostic.width } : {}),
              ...(diagnostic.height !== undefined ? { height: diagnostic.height } : {}),
              bytes: diagnostic.bytes ?? diagnostic.image.size,
              ...(diagnostic.elapsedMs !== undefined
                ? { serverElapsedMs: diagnostic.elapsedMs }
                : {}),
            };
          } catch (cause: unknown) {
            const error = describeScreenshotDiagnosticError(cause);
            if (controller.signal.aborted || !isCurrentRun()) {
              console.warn({
                event: 'attempt_cancelled',
                websiteId,
                pageId,
                mode,
                startedAt,
                completedAt: new Date().toISOString(),
                durationMs: Math.round(performance.now() - startClock),
                errorName: 'AbortError',
                errorMessage: 'The selected website or page changed during this diagnostic.',
              });
              return;
            }
            result = {
              mode,
              succeeded: false,
              startedAt,
              completedAt: new Date().toISOString(),
              durationMs: Math.round(performance.now() - startClock),
              ...(error.httpStatus !== undefined ? { httpStatus: error.httpStatus } : {}),
              errorName: error.errorName,
              errorMessage: error.errorMessage,
              ...(error.errorCode ? { errorCode: error.errorCode } : {}),
            };
          }

          if (!isCurrentRun()) {
            console.warn({
              event: 'attempt_cancelled',
              websiteId,
              pageId,
              mode,
              startedAt,
              completedAt: new Date().toISOString(),
              durationMs: Math.round(performance.now() - startClock),
              errorName: 'AbortError',
              errorMessage: 'The selected website or page changed during this diagnostic.',
            });
            return;
          }

          results.push(result);
          setScreenshotDiagnosticResults([...results]);
          const logResult = {
            event: result.succeeded ? 'attempt_succeeded' : 'attempt_failed',
            websiteId,
            pageId,
            ...result,
          };
          if (result.succeeded) console.info(logResult);
          else console.warn(logResult);
        } finally {
          console.groupEnd();
        }
      }

      if (isCurrentRun()) {
        console.info({
          event: 'run_summary',
          websiteId,
          pageId,
          startedAt: runStartedAt,
          completedAt: new Date().toISOString(),
          results,
        });
      }
    } finally {
      console.groupEnd();
      if (screenshotDiagnosticRunIdRef.current === runId) {
        if (screenshotDiagnosticControllerRef.current === controller) {
          screenshotDiagnosticControllerRef.current = null;
        }
        setScreenshotDiagnosticsRunning(false);
      }
    }
  }

  async function copyScreenshotDiagnosticReport() {
    const websiteId = selectedWebsite?._id;
    const pageId = selectedPage;
    const results = visibleScreenshotDiagnosticResults;
    if (!websiteId || !results?.length) return;
    if (!navigator.clipboard?.writeText) {
      setScreenshotDiagnosticCopyStatus('Clipboard access is unavailable in this browser.');
      return;
    }

    try {
      await navigator.clipboard.writeText(JSON.stringify({
        prefix: screenshotDiagnosticPrefix,
        websiteId,
        pageId,
        generatedAt: new Date().toISOString(),
        results,
      }, null, 2));
      if (
        screenshotDiagnosticTargetRef.current.websiteId === websiteId &&
        screenshotDiagnosticTargetRef.current.pageId === pageId
      ) {
        setScreenshotDiagnosticCopyStatus('Diagnostic report copied.');
      }
    } catch {
      if (
        screenshotDiagnosticTargetRef.current.websiteId === websiteId &&
        screenshotDiagnosticTargetRef.current.pageId === pageId
      ) {
        setScreenshotDiagnosticCopyStatus('The diagnostic report could not be copied.');
      }
    }
  }

  const engagement = data?.engagement;

  const engagementCards = [
    {
      label: 'Sessions',
      value: asNumber(engagement?.sessions).toLocaleString(),
      detail: 'Recorded sessions',
      icon: <Users size={15} />,
      accent: 'green',
    },
    {
      label: 'Engagement time',
      value: formatTiming(asNumber(engagement?.averageActiveMs)),
      detail: 'Typical engagement window',
      icon: <Gauge size={15} />,
      accent: 'blue',
    },
    {
      label: 'Scroll depth',
      value: `${asNumber(engagement?.averageMaxScrollDepthPercent).toFixed(1)}%`,
      detail: 'Site-wide average session maximum',
      icon: <ScrollText size={15} />,
      accent: 'orange',
    },
    {
      label: 'Recorded clicks',
      value: filteredClicks.reduce((sum, point) => sum + asNumber(point.clicks), 0).toLocaleString(),
      detail: 'Normalized click activity',
      icon: <MousePointer2 size={15} />,
      accent: 'violet',
    },
  ];

  const hasBehaviourData = Boolean(
    data && (
      pages.length > 0 ||
      data.engagement.sessions > 0 ||
      data.scrollDepth.length > 0 ||
      data.clicks.length > 0 ||
      data.outboundClicks.length > 0 ||
      data.forms.length > 0 ||
      data.interactionProblems.length > 0
    ),
  );

  const selectedScrollRows = data?.scrollDepth.filter(
    (row) => selectedPage === 'all' || row.canonicalPageKey === selectedPageRecord?.canonicalPageKey,
  ) ?? [];
  const scrollEntries = selectedScrollRows.length
    ? scrollThresholds.map((depthPercent) => ({
      key: `${selectedPage}:${depthPercent}`,
      label: `${depthPercent}% threshold reached`,
      value: selectedPage === 'all'
        ? selectedScrollRows
          .filter((row) => row.depthPercent === depthPercent)
          .reduce((total, row) => total + row.reached, 0)
        : selectedScrollRows.find((row) => row.depthPercent === depthPercent)?.reached ?? 0,
    }))
    : [];
  const outboundEntries = data?.outboundClicks.slice(0, 8).map((row) => ({
    key: `${row.destinationOrigin ?? ''}${row.destinationPath ?? ''}`,
    label: `${row.destinationOrigin ?? ''}${row.destinationPath ?? ''}` || 'Unknown destination',
    value: row.clicks,
  })) ?? [];
  const formEntries = data?.forms.slice(0, 6).map((row) => ({
    key: `${row.eventName}:${row.formId}`,
    label: `${formatLabel(row.eventName)} · ${row.formId}`,
    value: row.count,
  })) ?? [];
  const frictionEntries = data?.interactionProblems.slice(0, 8).map((row) => ({
    key: `${row.eventName}:${row.pagePath}`,
    label: `${formatLabel(row.eventName)} · ${row.pagePath}`,
    value: row.count,
  })) ?? [];

  const discoveryInProgress = discovery?.status === 'pending' || discovery?.status === 'running';
  const discoveryMessage = discovery?.message ?? (
    discovery?.status === 'not_started'
      ? 'Initial page discovery has not started.'
      : discoveryInProgress
        ? 'Sitemap and public-page discovery are running.'
        : discovery?.status === 'failed'
          ? 'Page discovery failed. You can try refreshing the inventory.'
          : undefined
  );

  if (!selectedWebsite) {
    return (
      <AuthGuard>
        <section className="analytics-empty-state">
          <p className="eyebrow">Behaviour</p>
          <h2>No website selected</h2>
          <p>Choose a website to view behavioural signals.</p>
        </section>
      </AuthGuard>
    );
  }

  return (
    <AuthGuard>
      <section className="analytics-page">
        <header className="analytics-header">
          <div>
            <p className="eyebrow">Behaviour</p>
            <h2>Visitor actions</h2>
          </div>
          <div className="analytics-range">
            <span>{dateRange.from}</span>
            <span>→</span>
            <span>{dateRange.to}</span>
          </div>
        </header>

        <section className="panel-block page-inventory-panel">
          <div className="panel-heading-row">
            <div>
              <p className="eyebrow">Page inventory</p>
              <h3>{inventoryTotal.toLocaleString()} discovered pages</h3>
              <p className="muted-copy">Page views follow the selected date range; inventory persists independently.</p>
            </div>
            <button
              type="button"
              className="primary-button compact"
              onClick={() => void refreshInventory()}
              disabled={refreshingInventory || loading || discoveryInProgress}
            >
              <RefreshCw size={14} className={refreshingInventory || discoveryInProgress ? 'spin' : undefined} />
              {refreshingInventory || discoveryInProgress ? 'Discovery in progress…' : 'Refresh inventory'}
            </button>
          </div>

          <div className="inventory-controls">
            <select
              className="toolbar-select compact-select"
              value={selectedPage}
              onChange={(event) => setSelectedPage(event.target.value)}
              aria-label="Select a website page"
              disabled={loading || pages.length === 0}
            >
              <option value="all">All pages</option>
              {pages.map((page) => {
                const pageName = page.title?.trim()
                  ? `${page.title.trim()} · ${page.displayUrl}`
                  : page.displayUrl;
                const variant = page.hasQueryParameters ? ' · query variant' : '';
                const sources = page.discoverySources.join(', ');
                return (
                  <option key={page.id} value={page.id}>
                    {pageName} · {page.pageViews.toLocaleString()} views · {page.status}{variant} · {sources}
                  </option>
                );
              })}
            </select>
            {pages.length < inventoryTotal && (
              <button
                type="button"
                className="secondary-button compact"
                onClick={() => void loadMorePages()}
                disabled={loadingMorePages || refreshingInventory}
              >
                {loadingMorePages ? 'Loading pages…' : `Load more (${pages.length.toLocaleString()} of ${inventoryTotal.toLocaleString()})`}
              </button>
            )}
          </div>

          {selectedPageRecord && (
            <p className="muted-copy inventory-page-detail">
              {selectedPageRecord.title ? `${selectedPageRecord.title} · ` : ''}
              {selectedPageRecord.displayUrl} · {selectedPageRecord.pageViews.toLocaleString()} page views ·
              {' '}{selectedPageRecord.status} · discovered via {selectedPageRecord.discoverySources.join(', ')}
            </p>
          )}
          {selectedPageRecord && (
            <div className="page-screenshot-viewer">
              <div className="page-screenshot-heading">
                <p className="muted-copy">
                  <Camera size={14} aria-hidden="true" />
                  Screenshot · {formatLabel(screenshotInventory?.activeCapture?.status ?? screenshotInventory?.captureStatus ?? 'not_captured')}
                </p>
                <div className="page-screenshot-actions">
                  {Boolean(screenshotInventory && screenshotInventory.versions.length > 1) && (
                    <select
                      className="toolbar-select compact-select"
                      aria-label="Select screenshot version"
                      value={selectedScreenshot?.id ?? ''}
                      onChange={(event) => setSelectedScreenshotId(event.target.value)}
                    >
                      {screenshotInventory?.versions.map((version) => (
                        <option key={version.id} value={version.id}>
                          Version {version.captureVersion} · {version.capturedAt ? new Date(version.capturedAt).toLocaleString() : 'Unknown date'}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    className="secondary-button compact"
                    onClick={() => void recaptureSelectedPage()}
                    disabled={
                      screenshotLoading ||
                      recapturingScreenshot ||
                      !screenshotInventory?.storageConfigured ||
                      screenshotInventory?.activeCapture?.status === 'pending' ||
                      screenshotInventory?.activeCapture?.status === 'running'
                    }
                  >
                    <RefreshCw size={13} className={recapturingScreenshot ? 'spin' : undefined} />
                    {recapturingScreenshot
                      ? 'Queueing…'
                      : screenshotInventory?.latest
                        ? 'Capture again'
                        : 'Capture screenshot'}
                  </button>
                </div>
              </div>
              {screenshotInventory?.captureStatus === 'failed' && screenshotInventory.latestAttempt && (
                <p className="inventory-error" role="status">
                  {formatLabel(screenshotInventory.latestAttempt.failureCode)} ·{' '}
                  {screenshotInventory.latestAttempt.failureMessage}
                </p>
              )}
              {screenshotLoading ? (
                <p className="muted-copy">Loading screenshot status…</p>
              ) : !screenshotInventory?.storageConfigured ? (
                <p className="muted-copy">Private screenshot storage is not configured yet.</p>
              ) : screenshotError ? (
                <p className="inventory-error" role="alert">{screenshotError}</p>
              ) : screenshotImageLoading ? (
                <p className="muted-copy">Loading saved screenshot…</p>
              ) : screenshotImageUrl ? (
                <img
                  className="page-screenshot-image"
                  src={screenshotImageUrl}
                  alt={`Screenshot of ${selectedPageRecord.title || selectedPageRecord.displayPath}`}
                />
              ) : screenshotInventory?.activeCapture ? (
                <p className="muted-copy">
                  {screenshotInventory.activeCapture.status === 'pending'
                    ? 'Screenshot capture is queued.'
                    : 'Screenshot capture is in progress.'}
                </p>
              ) : selectedScreenshot ? (
                <p className="muted-copy">The saved screenshot is not available right now.</p>
              ) : screenshotInventory?.captureStatus === 'failed' ? (
                <p className="muted-copy">No successful screenshot is available yet.</p>
              ) : (
                <p className="muted-copy">No screenshot has been captured for this page yet.</p>
              )}
              {selectedScreenshot?.capturedAt && (
                <p className="muted-copy">
                  Selected snapshot: {new Date(selectedScreenshot.capturedAt).toLocaleString()} ·
                  {' '}{selectedScreenshot.dimensions?.width ?? selectedScreenshot.viewport.width} ×
                  {' '}{selectedScreenshot.dimensions?.height ?? selectedScreenshot.viewport.height} ·
                  {' '}not matched to the selected analytics period
                </p>
              )}
              {selectedScreenshot?.captureMode === 'viewport_fallback' && (
                <p className="muted-copy">
                  Full-page capture timed out or exceeded the image-size limit; this snapshot shows the desktop viewport only.
                </p>
              )}
              {selectedScreenshot?.captureMode === 'viewport_limited' && (
                <p className="muted-copy">
                  The page exceeded full-page capture dimensions; this snapshot shows the desktop viewport only.
                </p>
              )}
              <div className="page-screenshot-diagnostics">
                <div className="page-screenshot-actions">
                  <button
                    type="button"
                    className="secondary-button compact"
                    onClick={() => void runScreenshotDiagnostics()}
                    disabled={
                      screenshotDiagnosticsRunning ||
                      selectedPage === 'all' ||
                      !selectedWebsite?._id ||
                      !selectedPageRecord
                    }
                  >
                    <RefreshCw size={13} className={screenshotDiagnosticsRunning ? 'spin' : undefined} />
                    Run screenshot diagnostics
                  </button>
                  {visibleScreenshotDiagnosticResults?.length === 2 && !screenshotDiagnosticsRunning && (
                    <button
                      type="button"
                      className="secondary-button compact"
                      onClick={() => void copyScreenshotDiagnosticReport()}
                    >
                      <Copy size={13} />
                      Copy diagnostic report
                    </button>
                  )}
                </div>
                {screenshotDiagnosticsRunning && (
                  <p className="muted-copy" role="status">
                    Running viewport capture, then full-page capture sequentially…
                  </p>
                )}
                {visibleScreenshotDiagnosticResults && (
                  <div className="page-screenshot-diagnostic-results" aria-live="polite">
                    {visibleScreenshotDiagnosticResults.map((result) => (
                      <div className="page-screenshot-diagnostic-result" key={result.mode}>
                        <span className={`audit-status ${result.succeeded ? 'pass' : 'attention'}`}>
                          {result.succeeded
                            ? <CheckCircle2 size={12} aria-hidden="true" />
                            : <AlertTriangle size={12} aria-hidden="true" />}
                          {formatLabel(result.mode)} · {result.succeeded ? 'Succeeded' : 'Failed'}
                        </span>
                        <div>
                          <p className="muted-copy">
                            {result.durationMs.toLocaleString()} ms
                            {result.httpStatus !== undefined ? ` · HTTP ${result.httpStatus}` : ''}
                            {result.captureMode ? ` · ${formatLabel(result.captureMode)}` : ''}
                            {result.width !== undefined && result.height !== undefined
                              ? ` · ${result.width} × ${result.height}`
                              : ''}
                            {result.bytes !== undefined ? ` · ${result.bytes.toLocaleString()} bytes` : ''}
                            {result.serverElapsedMs !== undefined
                              ? ` · server ${result.serverElapsedMs.toLocaleString()} ms`
                              : ''}
                          </p>
                          {result.errorMessage && (
                            <p className="inventory-error" role="alert">
                              {result.errorCode ? `${formatLabel(result.errorCode)} · ` : ''}
                              {result.errorMessage}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {screenshotDiagnosticCopyStatus && (
                  <p className="muted-copy" role="status">{screenshotDiagnosticCopyStatus}</p>
                )}
              </div>
            </div>
          )}
          {discoveryMessage && (
            <div className="muted-copy" role="status">
              <p><strong>Discovery status: {formatLabel(discovery?.status ?? 'not_started')}</strong></p>
              <p>{discoveryMessage}</p>
              <p>
                Sitemap: {discovery?.sitemapPagesFound.toLocaleString() ?? '0'} ·
                {' '}Crawler: {discovery?.crawlerPagesFound.toLocaleString() ?? '0'}
              </p>
              {discovery?.warnings.slice(0, 2).map((warning, index) => (
                <p key={`${index}:${warning}`}>{warning}</p>
              ))}
            </div>
          )}
          {!loading && inventoryTotal === 0 && (
            <p className="muted-copy">
              {discovery?.status === 'failed'
                ? 'No pages were found. Check that the site is publicly accessible, then refresh the inventory.'
                : discoveryInProgress
                  ? 'No pages are listed yet; they will appear here as discovery completes.'
                  : discovery?.status === 'completed' || discovery?.status === 'partially_completed'
                    ? 'No public pages were found during discovery.'
                    : 'Page discovery has not completed yet.'}
            </p>
          )}
          {inventoryError && <p className="inventory-error" role="alert">{inventoryError}</p>}
        </section>

        {loading ? (
          <LoadingState message="Loading behaviour signals..." />
        ) : error ? (
          <ErrorPanel message={error} onRetry={() => setRetryVersion((version) => version + 1)} />
        ) : !hasBehaviourData ? (
          <div className="panel-state empty-state-panel">
            <BarChart3 size={18} />
            <div>
              <h3>No behaviour data yet</h3>
              <p>Behaviour data will appear here after visitors begin interacting with the website.</p>
            </div>
          </div>
        ) : (
          <>
            <section className="summary-grid">
              {engagementCards.map((card) => (
                <article key={card.label} className="summary-chip">
                  <div className={`stat-icon ${card.accent}`}>{card.icon}</div>
                  <span>{card.label}</span>
                  <strong>{card.value}</strong>
                  <small>{card.detail}</small>
                </article>
              ))}
            </section>

            <div className="analytics-grid">
              <div className="panel-block">
                <div className="panel-heading-row">
                  <div>
                    <p className="eyebrow">Scroll</p>
                    <h3>Scroll depth</h3>
                    <p className="muted-copy">Threshold reach events, not continuous scroll tracking.</p>
                  </div>
                </div>

                <div className="distribution-list">
                  {scrollEntries.length ? (
                    scrollEntries.map((entry) => (
                      <div key={entry.key} className="distribution-row">
                        <div className="distribution-header">
                          <span>{entry.label}</span>
                          <strong>{entry.value.toLocaleString()}</strong>
                        </div>
                        <div className="distribution-track">
                          <i style={{ width: `${Math.min(100, (entry.value / Math.max(...scrollEntries.map((item) => item.value), 1)) * 100)}%` }} />
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="muted-copy">
                      No scroll threshold events were recorded
                      {selectedPage === 'all' ? ' for these pages.' : ' for this page.'}
                    </p>
                  )}
                </div>
              </div>

              <div className="panel-block">
                <div className="panel-heading-row">
                  <div>
                    <p className="eyebrow">Forms</p>
                    <h3>Form behaviour</h3>
                  </div>
                  <CheckCircle2 size={16} />
                </div>

                <div className="distribution-list">
                  {formEntries.length ? (
                    formEntries.map((entry) => (
                      <div key={entry.key} className="distribution-row">
                        <div className="distribution-header">
                          <span>{entry.label}</span>
                          <strong>{entry.value.toLocaleString()}</strong>
                        </div>
                        <div className="distribution-track">
                          <i style={{ width: `${Math.min(100, (entry.value / Math.max(...formEntries.map((item) => item.value), 1)) * 100)}%` }} />
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="muted-copy">No form behaviour was recorded for the selected period.</p>
                  )}
                </div>
              </div>
            </div>

            <div className="analytics-grid">
              <div className="panel-block">
                <div className="panel-heading-row">
                  <div>
                    <p className="eyebrow">Outbound</p>
                    <h3>Outbound clicks</h3>
                  </div>
                </div>

                {outboundEntries.length ? (
                  <div className="mini-list">
                    {outboundEntries.map((entry) => (
                      <div key={entry.key} className="mini-row">
                        <div>
                          <strong>{entry.label}</strong>
                          <span>Recorded destinations</span>
                        </div>
                        <span>{entry.value.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="muted-copy">No outbound click data was returned for this range.</p>
                )}
              </div>

              <div className="panel-block">
                <div className="panel-heading-row">
                  <div>
                    <p className="eyebrow">Friction</p>
                    <h3>Interaction problems</h3>
                  </div>
                  <AlertTriangle size={16} />
                </div>

                {frictionEntries.length ? (
                  <div className="mini-list">
                    {frictionEntries.map((entry) => (
                      <div key={entry.key} className="mini-row">
                        <div>
                          <strong>{entry.label}</strong>
                          <span>Recorded interaction signal</span>
                        </div>
                        <span>{entry.value.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="muted-copy">No rage-click or dead-click activity was recorded for this period.</p>
                )}
              </div>
            </div>

            <div className="panel-block heatmap-panel">
              <div className="panel-heading-row">
                <div>
                  <p className="eyebrow">Click activity</p>
                  <h3>Recorded click activity</h3>
                </div>
              </div>

              {selectedPage === 'all' ? (
                <div className="panel-state empty-state-panel">
                  <MousePointer2 size={18} />
                  <div>
                    <h3>Select a page to view click activity</h3>
                    <p>Screenshot and click positions can be compared after selecting a page.</p>
                  </div>
                </div>
              ) : screenshotLoading || screenshotImageLoading || loading ? (
                <p className="muted-copy">Loading screenshot and click activity…</p>
              ) : screenshotError ? (
                <p className="inventory-error" role="alert">{screenshotError}</p>
              ) : !screenshotInventory?.storageConfigured ? (
                <p className="muted-copy">Private screenshot storage is not configured yet.</p>
              ) : !selectedScreenshot || !screenshotImageUrl ? (
                <div className="panel-state empty-state-panel">
                  <Camera size={18} />
                  <div>
                    <h3>No screenshot available</h3>
                    <p>Capture a screenshot for this page to view click activity over it.</p>
                  </div>
                </div>
              ) : !filteredClicks.length ? (
                <div className="click-overlay-with-summary">
                  {screenshotDimensions ? (
                    <ScreenshotClickOverlay
                      imageUrl={screenshotImageUrl}
                      screenshotWidth={screenshotDimensions.width}
                      screenshotHeight={screenshotDimensions.height}
                      pagePath={selectedPageRecord?.displayPath ?? ''}
                      clicks={[]}
                      onImageLoaded={(width, height) => setScreenshotDimensions({ width, height })}
                      onImageError={() => setScreenshotError('The screenshot image could not be loaded.')}
                    />
                  ) : (
                    <img
                      className="page-screenshot-image"
                      src={screenshotImageUrl}
                      alt={`Screenshot of ${selectedPageRecord?.title || selectedPageRecord?.displayPath}`}
                      onLoad={(event) => setScreenshotDimensions({
                        width: event.currentTarget.naturalWidth,
                        height: event.currentTarget.naturalHeight,
                      })}
                      onError={() => setScreenshotError('The screenshot image could not be loaded.')}
                    />
                  )}
                  <div className="panel-state empty-state-panel">
                    <MousePointer2 size={18} />
                    <div>
                      <h3>No recorded click activity</h3>
                      <p>No click cells were returned for this page and date range.</p>
                    </div>
                  </div>
                </div>
              ) : screenshotDimensions ? (
                <>
                  <p className="heatmap-caption">Click activity · {filteredClicks.reduce((sum, point) => sum + asNumber(point.clicks), 0).toLocaleString()} recorded clicks</p>
                  <ScreenshotClickOverlay
                    imageUrl={screenshotImageUrl}
                    screenshotWidth={screenshotDimensions.width}
                    screenshotHeight={screenshotDimensions.height}
                    pagePath={selectedPageRecord?.displayPath ?? ''}
                    clicks={filteredClicks}
                    onImageLoaded={(width, height) => setScreenshotDimensions({ width, height })}
                    onImageError={() => setScreenshotError('The screenshot image could not be loaded.')}
                  />
                </>
              ) : (
                <img
                  className="page-screenshot-image"
                  src={screenshotImageUrl}
                  alt={`Screenshot of ${selectedPageRecord?.title || selectedPageRecord?.displayPath}`}
                  onLoad={(event) => setScreenshotDimensions({
                    width: event.currentTarget.naturalWidth,
                    height: event.currentTarget.naturalHeight,
                  })}
                  onError={() => setScreenshotError('The screenshot image could not be loaded.')}
                />
              )}
            </div>
          </>
        )}
      </section>
    </AuthGuard>
  );
}
