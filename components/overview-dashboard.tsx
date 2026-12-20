'use client';

import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import {
  getWebsiteIntelligence,
  getWebsiteOverview,
  getWebsiteSources,
  getWebsiteTraffic,
  type WebsiteAnalyticsFinding,
  type WebsiteIntelligenceAnalytics,
  type WebsiteOverviewAnalytics,
  type WebsiteSourceAnalytics,
  type WebsiteSourcesAnalytics,
  type WebsiteAnalyticsPeriod,
  type WebsiteTrafficAnalytics,
  type WebsiteTrafficPoint,
} from '../lib/api';
import { useDashboard } from './dashboard-context';

type PanelStatus = 'loading' | 'ready' | 'error';

type PanelState<T> = {
  requestKey: string;
  status: PanelStatus;
  data: T | null;
  error: string | null;
};

type ChartPoint = {
  date: string;
  timestamp: number;
  x: number;
  visitors: number;
  sessions: number;
  visitorsY: number;
  sessionsY: number;
};

type TimedTrafficPoint = {
  date: string;
  timestamp: number;
  visitors: number;
  sessions: number;
};

type TrafficChartModel = {
  points: ChartPoint[];
  startDate: string;
  endDate: string;
};

type AcquisitionRow = {
  category: string;
  sessions: number;
  leadingSource: string;
};

type FindingRow = {
  kind: string;
  finding: WebsiteAnalyticsFinding;
};

const chartSize = { width: 720, height: 260, left: 54, right: 16, top: 16, bottom: 42 };
const dayMilliseconds = 24 * 60 * 60 * 1000;

const loadingPanel = <T,>(requestKey: string): PanelState<T> => ({
  requestKey,
  status: 'loading',
  data: null,
  error: null,
});

const readyPanel = <T,>(requestKey: string, data: T | null): PanelState<T> => ({
  requestKey,
  status: 'ready',
  data,
  error: null,
});

const getPanelForRequest = <T,>(panel: PanelState<T>, requestKey: string) =>
  panel.requestKey === requestKey ? panel : loadingPanel<T>(requestKey);

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message.trim() ? error.message : fallback;
}

async function loadPanel<T>(
  request: Promise<T>,
  requestKey: string,
  signal: AbortSignal,
  setPanel: Dispatch<SetStateAction<PanelState<T>>>,
  fallback: string,
) {
  try {
    const data = await request;
    if (!signal.aborted) {
      setPanel({ requestKey, status: 'ready', data, error: null });
    }
  } catch (error) {
    if (!signal.aborted) {
      setPanel({
        requestKey,
        status: 'error',
        data: null,
        error: getErrorMessage(error, fallback),
      });
    }
  }
}

function formatCount(value: number) {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat().format(Math.max(0, value));
}

function formatPercent(value: number) {
  return Number.isFinite(value) ? `${value.toFixed(1)}%` : '—';
}

function formatLabel(value: string) {
  return value
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function dateTimestamp(value: string) {
  const timestamp = Date.parse(value.includes('T') ? value : `${value}T00:00:00Z`);
  return Number.isFinite(timestamp) ? timestamp : null;
}

function formatDate(value: string) {
  const timestamp = dateTimestamp(value);
  if (timestamp === null) return value;

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(timestamp);
}

function PanelHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="overview-section-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h3>{title}</h3>
        {description && <p className="overview-section-description">{description}</p>}
      </div>
    </div>
  );
}

function PanelMessage({
  message,
  status,
  onRetry,
}: {
  message: string;
  status: 'loading' | 'empty' | 'error';
  onRetry?: () => void;
}) {
  return (
    <div className={`overview-panel-message overview-panel-message-${status}`} role={status === 'error' ? 'alert' : 'status'}>
      {status === 'loading' && <RefreshCw size={15} className="spin" aria-hidden="true" />}
      {status === 'error' && <AlertTriangle size={16} aria-hidden="true" />}
      <span>{message}</span>
      {onRetry && (
        <button type="button" className="secondary-button compact" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

function PerformanceSummary({
  panel,
  onRetry,
}: {
  panel: PanelState<WebsiteOverviewAnalytics>;
  onRetry: () => void;
}) {
  return (
    <section className="overview-performance-summary" aria-label="Performance summary">
      <div className="overview-section-heading overview-summary-heading">
        <div>
          <p className="eyebrow">Performance summary</p>
          <h3>At a glance</h3>
        </div>
      </div>

      {panel.status === 'loading' && <PanelMessage status="loading" message="Loading performance metrics..." />}
      {panel.status === 'error' && (
        <PanelMessage status="error" message={panel.error ?? 'Unable to load performance metrics.'} onRetry={onRetry} />
      )}
      {panel.status === 'ready' && panel.data && (
        <>
          <div className="overview-metrics">
            <article className="overview-metric">
              <span className="overview-metric-label">Unique visitors</span>
              <strong className="overview-metric-value">{formatCount(panel.data.visitors)}</strong>
              <span className="overview-metric-detail">Distinct tracked visitor IDs</span>
            </article>
            <article className="overview-metric">
              <span className="overview-metric-label">Sessions</span>
              <strong className="overview-metric-value">{formatCount(panel.data.sessions)}</strong>
              <span className="overview-metric-detail">Tracked website sessions</span>
            </article>
            <article className="overview-metric">
              <span className="overview-metric-label">Page views</span>
              <strong className="overview-metric-value">{formatCount(panel.data.pageViews)}</strong>
              <span className="overview-metric-detail">Recorded page-view events</span>
            </article>
            <article className="overview-metric">
              <span className="overview-metric-label">Conversion events</span>
              <strong className="overview-metric-value">{formatCount(panel.data.conversions)}</strong>
              <span className="overview-metric-detail">Tracked calls, forms and CTA actions</span>
            </article>
            <article className="overview-metric">
              <span className="overview-metric-label">Session conversion rate</span>
              <strong className="overview-metric-value">{formatPercent(panel.data.conversionRate)}</strong>
              <span className="overview-metric-detail">Sessions with at least one conversion event</span>
            </article>
          </div>

          {panel.data.visitors === 0 &&
            panel.data.sessions === 0 &&
            panel.data.pageViews === 0 &&
            panel.data.conversions === 0 && (
              <p className="overview-no-activity" role="status">
                No tracked activity was recorded for this period. Check tracking setup or choose a wider date range.
              </p>
            )}
        </>
      )}
    </section>
  );
}

function chartPoints(points: WebsiteTrafficPoint[], period: WebsiteAnalyticsPeriod): TrafficChartModel | null {
  const validPoints = points
    .map((point) => ({
      date: point.date,
      timestamp: dateTimestamp(point.date),
      visitors: point.visitors,
      sessions: point.sessions,
    }))
    .filter((point): point is TimedTrafficPoint =>
      point.timestamp !== null &&
      Number.isFinite(point.visitors) &&
      point.visitors >= 0 &&
      Number.isFinite(point.sessions) &&
      point.sessions >= 0,
    )
    .sort((left, right) => left.timestamp - right.timestamp);

  if (!validPoints.length) return null;

  const observedMax = Math.max(...validPoints.flatMap((point) => [point.visitors, point.sessions]));
  const scaleMax = Math.max(1, Math.ceil(observedMax * 1.1));
  const plotWidth = chartSize.width - chartSize.left - chartSize.right;
  const plotHeight = chartSize.height - chartSize.top - chartSize.bottom;
  const periodStart = dateTimestamp(period.startDate) ?? validPoints[0].timestamp;
  const periodEndExclusive = dateTimestamp(period.endDate);
  const periodEnd = periodEndExclusive === null
    ? validPoints[validPoints.length - 1].timestamp
    : Math.max(periodStart, periodEndExclusive - dayMilliseconds);
  const startTimestamp = Math.min(periodStart, validPoints[0].timestamp);
  const endTimestamp = Math.max(periodEnd, validPoints[validPoints.length - 1].timestamp);
  const span = endTimestamp - startTimestamp;

  const plottedPoints = validPoints.map((point) => {
    const x = span === 0
      ? chartSize.left + plotWidth / 2
      : chartSize.left + ((point.timestamp - startTimestamp) / span) * plotWidth;
    return {
      ...point,
      x,
      visitorsY: chartSize.top + (1 - point.visitors / scaleMax) * plotHeight,
      sessionsY: chartSize.top + (1 - point.sessions / scaleMax) * plotHeight,
    };
  });

  return {
    points: plottedPoints,
    startDate: new Date(startTimestamp).toISOString(),
    endDate: new Date(endTimestamp).toISOString(),
  };
}

function chartSegments(points: ChartPoint[], metric: 'visitors' | 'sessions') {
  const segments: ChartPoint[][] = [];

  points.forEach((point) => {
    const lastSegment = segments[segments.length - 1];
    const previousPoint = lastSegment?.[lastSegment.length - 1];
    if (previousPoint && point.timestamp - previousPoint.timestamp > dayMilliseconds * 1.5) {
      segments.push([point]);
    } else if (lastSegment) {
      lastSegment.push(point);
    } else {
      segments.push([point]);
    }
  });

  return segments.map((segment) => ({
    points: segment,
    coordinates: segment.map((point) => `${point.x},${point[metric === 'visitors' ? 'visitorsY' : 'sessionsY']}`).join(' '),
  }));
}

function PerformanceChart({
  panel,
  onRetry,
}: {
  panel: PanelState<WebsiteTrafficAnalytics>;
  onRetry: () => void;
}) {
  if (panel.status === 'loading') {
    return <PanelMessage status="loading" message="Loading daily traffic..." />;
  }
  if (panel.status === 'error') {
    return <PanelMessage status="error" message={panel.error ?? 'Unable to load daily traffic.'} onRetry={onRetry} />;
  }

  if (!panel.data) {
    return <PanelMessage status="empty" message="Traffic data is not available." />;
  }

  const model = chartPoints(panel.data.trend, panel.data.period);
  if (!model) {
    return <PanelMessage status="empty" message="No daily traffic points were returned for this date range." />;
  }

  const { points } = model;
  const visitorSegments = chartSegments(points, 'visitors');
  const sessionSegments = chartSegments(points, 'sessions');
  const maxValue = Math.max(...points.flatMap((point) => [point.visitors, point.sessions]));
  const scaleMax = Math.max(1, Math.ceil(maxValue * 1.1));
  const plotHeight = chartSize.height - chartSize.top - chartSize.bottom;
  const ticks = [scaleMax, scaleMax / 2, 0];
  const firstDate = model.startDate;
  const lastDate = model.endDate;

  return (
    <div className="overview-chart">
      <ul className="overview-chart-legend" aria-label="Chart series">
        <li><span className="overview-chart-key overview-chart-key-visitors" />Daily unique visitors</li>
        <li><span className="overview-chart-key overview-chart-key-sessions" />Sessions</li>
      </ul>

      <div className="overview-chart-scroll" role="region" aria-label="Scrollable daily traffic chart" tabIndex={0}>
        <svg
          className="overview-chart-svg"
          viewBox={`0 0 ${chartSize.width} ${chartSize.height}`}
          role="img"
          aria-labelledby="overview-chart-title overview-chart-description"
        >
          <title id="overview-chart-title">Daily unique visitors and sessions</title>
          <desc id="overview-chart-description">
            Daily counts for dates returned by the traffic analytics endpoint. Dates without returned points are not plotted.
          </desc>

          {ticks.map((tick, index) => {
            const y = chartSize.top + (index / (ticks.length - 1)) * plotHeight;
            return (
              <g key={`${tick}-${index}`}>
                <line
                  x1={chartSize.left}
                  x2={chartSize.width - chartSize.right}
                  y1={y}
                  y2={y}
                  className="overview-chart-gridline"
                />
                <text x={chartSize.left - 10} y={y + 4} textAnchor="end" className="overview-chart-axis-label">
                  {formatCount(tick)}
                </text>
              </g>
            );
          })}

          {visitorSegments.map((segment, index) => segment.points.length === 1 ? (
            <circle
              key={`visitors-${index}`}
              cx={segment.points[0].x}
              cy={segment.points[0].visitorsY}
              r="3"
              className="overview-chart-point overview-chart-point-visitors"
            />
          ) : (
            <polyline
              key={`visitors-${index}`}
              points={segment.coordinates}
              className="overview-chart-line overview-chart-line-visitors"
            />
          ))}

          {sessionSegments.map((segment, index) => segment.points.length === 1 ? (
            <circle
              key={`sessions-${index}`}
              cx={segment.points[0].x}
              cy={segment.points[0].sessionsY}
              r="3"
              className="overview-chart-point overview-chart-point-sessions"
            />
          ) : (
            <polyline
              key={`sessions-${index}`}
              points={segment.coordinates}
              className="overview-chart-line overview-chart-line-sessions"
            />
          ))}

          {firstDate === lastDate ? (
            <text
              x={chartSize.left + (chartSize.width - chartSize.left - chartSize.right) / 2}
              y={chartSize.height - 10}
              textAnchor="middle"
              className="overview-chart-axis-label"
            >
              {formatDate(firstDate)}
            </text>
          ) : (
            <>
              <text x={chartSize.left} y={chartSize.height - 10} textAnchor="start" className="overview-chart-axis-label">
                {formatDate(firstDate)}
              </text>
              <text x={chartSize.width - chartSize.right} y={chartSize.height - 10} textAnchor="end" className="overview-chart-axis-label">
                {formatDate(lastDate)}
              </text>
            </>
          )}
        </svg>
      </div>
      <p className="overview-chart-note">Only dates returned by the analytics service are plotted; gaps are not filled with estimated values.</p>
    </div>
  );
}

function summarizeSources(sources: WebsiteSourceAnalytics[]): AcquisitionRow[] {
  const grouped = new Map<string, {
    category: string;
    sessions: number;
    sourceSessions: Map<string, number>;
  }>();

  sources.forEach((source) => {
    const categoryValue = source.sourceCategory?.trim() || 'Other';
    const categoryKey = categoryValue.toLowerCase();
    if (!Number.isFinite(source.sessions) || source.sessions < 0) return;
    const sessions = source.sessions;
    const sourceName = source.source === '(direct)' ? 'Direct' : formatLabel(source.source || 'Unknown source');
    const mediumName = source.medium && source.medium !== '(none)' ? formatLabel(source.medium) : '';
    const sourceLabel = mediumName ? `${sourceName} · ${mediumName}` : sourceName;
    const existing = grouped.get(categoryKey) ?? {
      category: formatLabel(categoryValue),
      sessions: 0,
      sourceSessions: new Map<string, number>(),
    };

    existing.sessions += sessions;
    existing.sourceSessions.set(sourceLabel, (existing.sourceSessions.get(sourceLabel) ?? 0) + sessions);
    grouped.set(categoryKey, existing);
  });

  return Array.from(grouped.values())
    .map((row) => ({
      category: row.category,
      sessions: row.sessions,
      leadingSource: Array.from(row.sourceSessions.entries()).sort((left, right) => right[1] - left[1])[0]?.[0] ?? 'Source not specified',
    }))
    .sort((left, right) => right.sessions - left.sessions);
}

function AcquisitionSnapshot({
  panel,
  onRetry,
}: {
  panel: PanelState<WebsiteSourcesAnalytics>;
  onRetry: () => void;
}) {
  if (panel.status === 'loading') {
    return <PanelMessage status="loading" message="Loading traffic sources..." />;
  }
  if (panel.status === 'error') {
    return <PanelMessage status="error" message={panel.error ?? 'Unable to load traffic sources.'} onRetry={onRetry} />;
  }

  const rows = summarizeSources(panel.data?.sources ?? []);
  const totalSessions = rows.reduce((total, row) => total + row.sessions, 0);
  if (!rows.length || totalSessions === 0) {
    return <PanelMessage status="empty" message="No source-attributed sessions were returned for this date range." />;
  }

  return (
    <>
      <p className="overview-table-caption">Sessions grouped by attributed source category.</p>
      <div className="overview-table-wrap">
        <table className="overview-table">
          <thead>
            <tr>
              <th scope="col">Channel</th>
              <th scope="col" className="overview-number-cell">Sessions</th>
              <th scope="col" className="overview-number-cell">Share</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 6).map((row) => {
              const share = (row.sessions / totalSessions) * 100;
              return (
                <tr key={row.category}>
                  <td>
                    <strong>{row.category}</strong>
                    <span className="overview-source-detail">{row.leadingSource}</span>
                    <span className="overview-share-track" aria-hidden="true">
                      <span style={{ width: `${share}%` }} />
                    </span>
                  </td>
                  <td className="overview-number-cell">{formatCount(row.sessions)}</td>
                  <td className="overview-number-cell">{formatPercent(share)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="overview-section-footnote">Share is calculated from all source-attributed sessions in this period.</p>
    </>
  );
}

const conversionLabels: Record<string, string> = {
  whatsapp_click: 'WhatsApp clicks',
  phone_click: 'Phone clicks',
  email_click: 'Email clicks',
  form_submission: 'Form submissions',
  cta_click: 'CTA clicks',
};

function ConversionSnapshot({
  panel,
  onRetry,
}: {
  panel: PanelState<WebsiteOverviewAnalytics>;
  onRetry: () => void;
}) {
  if (panel.status === 'loading') {
    return <PanelMessage status="loading" message="Loading conversion activity..." />;
  }
  if (panel.status === 'error') {
    return <PanelMessage status="error" message={panel.error ?? 'Unable to load conversion activity.'} onRetry={onRetry} />;
  }
  if (!panel.data) {
    return <PanelMessage status="empty" message="Conversion data is not available." />;
  }

  const data = panel.data;
  const events = Object.entries(data.conversionBreakdown ?? {})
    .filter((entry): entry is [string, number] => Number.isFinite(entry[1]) && entry[1] > 0)
    .map(([key, count]) => ({ key, count }))
    .sort((left, right) => right.count - left.count);

  return (
    <>
      <div className="overview-conversion-metrics">
        <div>
          <span>Conversion events</span>
          <strong>{formatCount(data.conversions)}</strong>
        </div>
        <div>
          <span>Session conversion rate</span>
          <strong>{formatPercent(data.conversionRate)}</strong>
        </div>
      </div>
      <p className="overview-section-footnote">
        Rate is the share of sessions with at least one tracked conversion event; event totals can include multiple actions in a session.
      </p>

      {events.length ? (
        <ul className="overview-event-list">
          {events.map((event) => {
            const share = data.conversions > 0 ? (event.count / data.conversions) * 100 : 0;
            return (
              <li key={event.key}>
                <div className="overview-event-row">
                  <span>{conversionLabels[event.key] ?? formatLabel(event.key)}</span>
                  <strong>{formatCount(event.count)}</strong>
                </div>
                <span className="overview-share-track" aria-hidden="true">
                  <span style={{ width: `${Math.min(100, share)}%` }} />
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <PanelMessage
          status="empty"
          message={data.conversions > 0
            ? 'Conversion events were recorded, but no event breakdown was returned.'
            : data.sessions > 0
              ? 'Sessions were recorded, but no tracked conversion events were returned.'
              : 'No sessions or tracked conversion events were recorded.'}
        />
      )}
    </>
  );
}

function getFindings(data: WebsiteIntelligenceAnalytics): FindingRow[] {
  const groups: Array<{ kind: string; findings: WebsiteAnalyticsFinding[] }> = [
    { kind: 'Issue', findings: data.insights.problems ?? [] },
    { kind: 'Opportunity', findings: data.insights.opportunities ?? [] },
    { kind: 'Trend', findings: data.insights.trends ?? [] },
    { kind: 'Anomaly', findings: data.insights.anomalies ?? [] },
  ];
  const severityOrder = { high: 0, medium: 1, low: 2 };

  return groups
    .flatMap((group) => group.findings
      .filter((finding) => Boolean(finding.title && finding.message))
      .map((finding) => ({ kind: group.kind, finding })))
    .sort((left, right) => severityOrder[left.finding.severity] - severityOrder[right.finding.severity])
    .slice(0, 4);
}

function formatScope(scope: Record<string, string>) {
  return Object.entries(scope)
    .slice(0, 2)
    .map(([key, value]) => `${formatLabel(key)}: ${value}`)
    .join(' · ');
}

function AttentionSnapshot({
  panel,
  onRetry,
}: {
  panel: PanelState<WebsiteIntelligenceAnalytics>;
  onRetry: () => void;
}) {
  if (panel.status === 'loading') {
    return <PanelMessage status="loading" message="Reviewing evidence-based findings..." />;
  }
  if (panel.status === 'error') {
    return <PanelMessage status="error" message={panel.error ?? 'Unable to load evidence-based findings.'} onRetry={onRetry} />;
  }
  if (!panel.data) {
    return <PanelMessage status="empty" message="No findings were returned for this date range." />;
  }

  const findings = getFindings(panel.data);
  if (!findings.length) {
    return (
      <PanelMessage
        status="empty"
        message={panel.data.comparison.available
          ? 'No threshold-qualified findings were returned for this period.'
          : 'No threshold-qualified findings were returned. The previous period has fewer than 30 sessions, so comparisons are limited.'}
      />
    );
  }

  return (
    <ul className="overview-finding-list">
      {findings.map(({ kind, finding }) => {
        const scope = formatScope(finding.scope ?? {});
        return (
          <li key={`${finding.id}-${scope}`} className="overview-finding" data-severity={finding.severity}>
            <div className="overview-finding-heading">
              <span className="overview-finding-kind">{kind}</span>
              <span className="overview-finding-severity">{formatLabel(finding.severity)} priority</span>
            </div>
            <h4>{finding.title}</h4>
            <p>{finding.message}</p>
            {scope && <span className="overview-finding-scope">{scope}</span>}
          </li>
        );
      })}
    </ul>
  );
}

export function OverviewDashboard() {
  const {
    selectedWebsite,
    websiteLoading,
    websiteError,
    refreshWebsites,
    dateRange,
  } = useDashboard();

  const [retryVersion, setRetryVersion] = useState(0);
  const [overviewPanel, setOverviewPanel] = useState<PanelState<WebsiteOverviewAnalytics>>(loadingPanel<WebsiteOverviewAnalytics>(''));
  const [trafficPanel, setTrafficPanel] = useState<PanelState<WebsiteTrafficAnalytics>>(loadingPanel<WebsiteTrafficAnalytics>(''));
  const [sourcesPanel, setSourcesPanel] = useState<PanelState<WebsiteSourcesAnalytics>>(loadingPanel<WebsiteSourcesAnalytics>(''));
  const [intelligencePanel, setIntelligencePanel] = useState<PanelState<WebsiteIntelligenceAnalytics>>(loadingPanel<WebsiteIntelligenceAnalytics>(''));

  const websiteId = selectedWebsite?._id;
  const requestKey = JSON.stringify([websiteId ?? '', dateRange.from, dateRange.requestTo, retryVersion]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    setOverviewPanel(loadingPanel(requestKey));
    setTrafficPanel(loadingPanel(requestKey));
    setSourcesPanel(loadingPanel(requestKey));
    setIntelligencePanel(loadingPanel(requestKey));

    if (!websiteId) {
      setOverviewPanel(readyPanel<WebsiteOverviewAnalytics>(requestKey, null));
      setTrafficPanel(readyPanel<WebsiteTrafficAnalytics>(requestKey, null));
      setSourcesPanel(readyPanel<WebsiteSourcesAnalytics>(requestKey, null));
      setIntelligencePanel(readyPanel<WebsiteIntelligenceAnalytics>(requestKey, null));
      return () => controller.abort();
    }

    const range = { startDate: dateRange.from, endDate: dateRange.requestTo };
    void Promise.all([
      loadPanel(
        getWebsiteOverview(websiteId, range, signal),
        requestKey,
        signal,
        setOverviewPanel,
        'Unable to load overview metrics.',
      ),
      loadPanel(
        getWebsiteTraffic(websiteId, range, signal),
        requestKey,
        signal,
        setTrafficPanel,
        'Unable to load traffic trend data.',
      ),
      loadPanel(
        getWebsiteSources(websiteId, range, signal),
        requestKey,
        signal,
        setSourcesPanel,
        'Unable to load traffic source data.',
      ),
      loadPanel(
        getWebsiteIntelligence(websiteId, range, signal),
        requestKey,
        signal,
        setIntelligencePanel,
        'Unable to load evidence-based findings.',
      ),
    ]);

    return () => controller.abort();
  }, [websiteId, dateRange.from, dateRange.requestTo, retryVersion, requestKey]);

  const currentOverview = getPanelForRequest(overviewPanel, requestKey);
  const currentTraffic = getPanelForRequest(trafficPanel, requestKey);
  const currentSources = getPanelForRequest(sourcesPanel, requestKey);
  const currentIntelligence = getPanelForRequest(intelligencePanel, requestKey);

  if (!selectedWebsite) {
    return (
      <div className="overview-page">
        {websiteLoading ? (
          <PanelMessage status="loading" message="Loading website workspace..." />
        ) : websiteError ? (
          <PanelMessage status="error" message={websiteError} onRetry={() => void refreshWebsites()} />
        ) : (
          <div className="overview-page-empty">
            <p className="eyebrow">Website overview</p>
            <h2>No website selected</h2>
            <p>Choose an active website to view its performance.</p>
          </div>
        )}
      </div>
    );
  }

  const retry = () => setRetryVersion((version) => version + 1);

  return (
    <div className="overview-page">
      <header className="overview-page-header">
        <div>
          <p className="eyebrow">Website overview</p>
          <h2>{selectedWebsite.name}</h2>
          <p className="overview-page-subtitle">Performance and tracked outcomes for the selected period.</p>
        </div>
        <div className="overview-date-range" aria-label={`Selected date range ${dateRange.from} through ${dateRange.to}`}>
          <span>{dateRange.from}</span>
          <span aria-hidden="true">–</span>
          <span>{dateRange.to}</span>
        </div>
      </header>

      <PerformanceSummary panel={currentOverview} onRetry={retry} />

      <div className="overview-primary-grid">
        <section className="overview-section">
          <PanelHeading
            eyebrow="Performance over time"
            title="Daily visitors and sessions"
            description="Actual daily counts; dates without returned points are not interpolated."
          />
          <PerformanceChart panel={currentTraffic} onRetry={retry} />
        </section>

        <section className="overview-section">
          <PanelHeading
            eyebrow="Acquisition"
            title="Where sessions came from"
            description="Source categories and leading source / medium combinations."
          />
          <AcquisitionSnapshot panel={currentSources} onRetry={retry} />
        </section>
      </div>

      <div className="overview-secondary-grid">
        <section className="overview-section">
          <PanelHeading
            eyebrow="Conversion activity"
            title="Tracked conversion events"
            description="The current tracked event set, not a configurable business goal."
          />
          <ConversionSnapshot panel={currentOverview} onRetry={retry} />
        </section>

        <section className="overview-section">
          <PanelHeading
            eyebrow="Attention"
            title="Evidence-based observations"
            description="Threshold-based findings from the existing analytics service."
          />
          <AttentionSnapshot panel={currentIntelligence} onRetry={retry} />
        </section>
      </div>
    </div>
  );
}
