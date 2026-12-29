'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, BarChart3, MousePointer2, ScrollText, Users, Gauge, CheckCircle2, RefreshCw } from 'lucide-react';
import { AuthGuard } from '../../../../components/auth-guard';
import { LoadingState } from '../../../../components/loading-state';
import { useDashboard } from '../../../../components/dashboard-context';
import {
  ApiError,
  getWebsiteBehavior,
  getWebsitePageInventory,
  refreshWebsitePageInventory,
  type WebsiteBehaviorAnalytics,
  type WebsitePageInventoryItem,
} from '../../../../lib/api';

const scrollThresholds = [25, 50, 75, 90, 100] as const;
const inventoryPageSize = 250;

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
  const [inventoryTotal, setInventoryTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedPage, setSelectedPage] = useState<string>('all');
  const [retryVersion, setRetryVersion] = useState(0);
  const [refreshingInventory, setRefreshingInventory] = useState(false);
  const [loadingMorePages, setLoadingMorePages] = useState(false);
  const [inventoryMessage, setInventoryMessage] = useState<string | null>(null);
  const [inventoryError, setInventoryError] = useState<string | null>(null);
  const refreshControllerRef = useRef<AbortController | null>(null);
  const morePagesControllerRef = useRef<AbortController | null>(null);
  const previousWebsiteIdRef = useRef<string | null>(null);
  const inventoryPageRef = useRef(1);

  useEffect(() => {
    const controller = new AbortController();
    const websiteId = selectedWebsite?._id;
    const websiteChanged = previousWebsiteIdRef.current !== (websiteId ?? null);

    if (websiteChanged) {
      previousWebsiteIdRef.current = websiteId ?? null;
      inventoryPageRef.current = 1;
      setPages([]);
      setInventoryTotal(0);
      setSelectedPage('all');
    }

    if (!websiteId) {
      setData(null);
      setPages([]);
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
    setInventoryMessage(null);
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

  async function refreshInventory() {
    const websiteId = selectedWebsite?._id;
    if (!websiteId) return;

    refreshControllerRef.current?.abort();
    morePagesControllerRef.current?.abort();
    const controller = new AbortController();
    refreshControllerRef.current = controller;
    setRefreshingInventory(true);
    setInventoryError(null);
    setInventoryMessage(null);

    try {
      const result = await refreshWebsitePageInventory(websiteId, controller.signal);
      const pageCount = inventoryPageRef.current;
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
      const latestInventory = inventoryPages[inventoryPages.length - 1];
      const loadedPage = latestInventory?.pagination.page ?? 1;
      inventoryPageRef.current = loadedPage;
      setInventoryTotal(latestInventory?.pagination.total ?? 0);
      setInventoryMessage(
        result.warnings.length
          ? `Refresh completed with warnings: ${result.warnings.slice(0, 2).join(' ')}`
          : `Refresh complete: ${result.discoveredUrls.toLocaleString()} sitemap URLs found; ${result.createdPages.toLocaleString()} new pages added.`,
      );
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
              disabled={refreshingInventory || loading}
            >
              <RefreshCw size={14} className={refreshingInventory ? 'spin' : undefined} />
              {refreshingInventory ? 'Refreshing…' : 'Refresh inventory'}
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
          {!loading && inventoryTotal === 0 && (
            <p className="muted-copy">No pages discovered yet. Tracking and sitemap refresh can add pages to this inventory.</p>
          )}
          {inventoryError && <p className="inventory-error" role="alert">{inventoryError}</p>}
          {inventoryMessage && <p className="muted-copy" role="status">{inventoryMessage}</p>}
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
                  <p className="eyebrow">Heatmap</p>
                  <h3>Recorded click activity</h3>
                </div>
              </div>

              {filteredClicks.length ? (
                <>
                  <p className="heatmap-caption">Click activity uses normalized page coordinates. This is not a screenshot or session recording.</p>
                  <div className="heatmap-wrap">
                    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="heatmap-svg">
                      {filteredClicks.map((point, index) => {
                        const x = asNumber(point.x) / 10000 * 100;
                        const y = asNumber(point.y) / 10000 * 100;
                        const radius = Math.max(2, Math.min(12, asNumber(point.clicks) * 0.8 + 2));
                        return (
                          <circle key={`${point.pagePath ?? 'page'}-${x}-${y}-${index}`} cx={x} cy={y} r={radius} fill="rgba(var(--color-accent-rgb),0.72)" opacity={Math.min(1, 0.25 + asNumber(point.clicks) / 25)} />
                        );
                      })}
                    </svg>
                  </div>
                </>
              ) : (
                <div className="panel-state empty-state-panel">
                  <MousePointer2 size={18} />
                  <div>
                    <h3>No recorded click activity</h3>
                    <p>No click cells were returned for this page and date range.</p>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </AuthGuard>
  );
}
