'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { LoadingState } from './loading-state';
import { useDashboard } from './dashboard-context';
import {
  getSocialConnectionMetrics,
  getSocialConnectionMediaItems,
  getLinkedInConnectionOrganizations,
  getWorkspaceSocialConnections,
  syncSocialConnection,
  type SocialConnectionRecord,
  type SocialMediaItemRecord,
  type SocialMetricRecord,
  type LinkedInOrganizationRecord,
} from '../lib/api';
import {
  describeMetric,
  filterMetricsByDate,
  formatDate,
  formatMarketingValue,
  getMetricCoverage,
  getMetricPoints,
  latestMetricsByKey,
  type MarketingPlatform,
} from '../lib/marketing-metrics';

type WorkspaceMarketingData = {
  workspaceId: string | null;
  status: 'loading' | 'ready' | 'error';
  connections: SocialConnectionRecord[];
  metricsByConnection: Record<string, SocialMetricRecord[]>;
  mediaByConnection: Record<string, SocialMediaItemRecord[]>;
  linkedinOrganizationsByConnection: Record<string, LinkedInOrganizationRecord[]>;
  metricErrors: Record<string, string>;
  mediaErrors: Record<string, string>;
  linkedinOrganizationErrors: Record<string, string>;
  error: string | null;
};

const emptyWorkspaceData = (workspaceId: string | null, status: WorkspaceMarketingData['status']): WorkspaceMarketingData => ({
  workspaceId,
  status,
  connections: [],
  metricsByConnection: {},
  mediaByConnection: {},
  linkedinOrganizationsByConnection: {},
  metricErrors: {},
  mediaErrors: {},
  linkedinOrganizationErrors: {},
  error: null,
});

async function fetchWorkspaceMarketingData(workspaceId: string) {
  const connections = await getWorkspaceSocialConnections(workspaceId);
  const results = await Promise.all(connections.map(async (connection) => {
    const [metricResult, mediaResult, organizationResult] = await Promise.all([
      getSocialConnectionMetrics(workspaceId, connection._id)
        .then((metrics) => ({ metrics, error: null }))
        .catch((cause) => ({
          metrics: [] as SocialMetricRecord[],
          error: cause instanceof Error ? cause.message : 'Metrics could not be retrieved.',
        })),
      connection.platform === 'tiktok' || connection.platform === 'linkedin'
        ? getSocialConnectionMediaItems(workspaceId, connection._id)
          .then((items) => ({ items, error: null }))
          .catch((cause) => ({
            items: [] as SocialMediaItemRecord[],
            error: cause instanceof Error ? cause.message : 'TikTok videos could not be retrieved.',
          }))
        : Promise.resolve({ items: [] as SocialMediaItemRecord[], error: null }),
      connection.platform === 'linkedin'
        ? getLinkedInConnectionOrganizations(workspaceId, connection._id)
          .then((organizations) => ({ organizations, error: null }))
          .catch((cause) => ({
            organizations: [] as LinkedInOrganizationRecord[],
            error: cause instanceof Error ? cause.message : 'LinkedIn organization pages could not be retrieved.',
          }))
        : Promise.resolve({ organizations: [] as LinkedInOrganizationRecord[], error: null }),
    ]);
    return {
      connectionId: connection._id,
      metrics: metricResult.metrics,
      metricError: metricResult.error,
      mediaItems: mediaResult.items,
      mediaError: mediaResult.error,
      linkedinOrganizations: organizationResult.organizations,
      linkedinOrganizationError: organizationResult.error,
    };
  }));
  return {
    connections,
    metricsByConnection: Object.fromEntries(results.map((result) => [result.connectionId, result.metrics])),
    mediaByConnection: Object.fromEntries(results.map((result) => [result.connectionId, result.mediaItems])),
    linkedinOrganizationsByConnection: Object.fromEntries(
      results.map((result) => [result.connectionId, result.linkedinOrganizations]),
    ),
    metricErrors: Object.fromEntries(
      results.filter((result) => result.metricError).map((result) => [result.connectionId, result.metricError!]),
    ),
    mediaErrors: Object.fromEntries(
      results.filter((result) => result.mediaError).map((result) => [result.connectionId, result.mediaError!]),
    ),
    linkedinOrganizationErrors: Object.fromEntries(
      results.filter((result) => result.linkedinOrganizationError)
        .map((result) => [result.connectionId, result.linkedinOrganizationError!]),
    ),
  };
}

function connectionStatusLabel(connection: SocialConnectionRecord) {
  switch (connection.status) {
    case 'CONNECTED':
      return 'Connected';
    case 'REAUTH_REQUIRED':
      return 'Reauthorization required';
    case 'DISCONNECTED':
      return connection.platform === 'linkedin' ? 'Disconnected' : 'Disconnected · historical data';
    default:
      return 'Connection error';
  }
}

function MetricCard({
  metric,
  label,
  note,
}: {
  metric: SocialMetricRecord;
  label: string;
  note?: string | null;
}) {
  return (
    <div className="marketing-metric-card">
      <span>{label}</span>
      <strong>{formatMarketingValue(metric.metricValue, metric.metricUnit)}</strong>
      {note && <small>{note}</small>}
    </div>
  );
}

type TrendPoint = { date: string; value: number };

function TrendChart({ title, unit, points }: { title: string; unit?: string; points: TrendPoint[] }) {
  if (!points.length) {
    return <p className="marketing-unavailable">No dated snapshots are available for this metric in the selected range.</p>;
  }

  const width = 760;
  const height = 220;
  const left = 42;
  const right = 16;
  const top = 16;
  const bottom = 34;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const timestamps = points.map((point) => Date.parse(`${point.date}T00:00:00Z`));
  const start = Math.min(...timestamps);
  const end = Math.max(...timestamps);
  const maxValue = Math.max(0, ...points.map((point) => point.value));
  const x = (date: string) => {
    const timestamp = Date.parse(`${date}T00:00:00Z`);
    return left + (end === start ? plotWidth / 2 : ((timestamp - start) / (end - start)) * plotWidth);
  };
  const y = (value: number) => top + plotHeight - (maxValue === 0 ? 0 : (value / maxValue) * plotHeight);
  const sortedPoints = [...points].sort((a, b) => a.date.localeCompare(b.date));
  const segments: TrendPoint[][] = [];
  for (const point of sortedPoints) {
    const segment = segments[segments.length - 1];
    if (!segment) {
      segments.push([point]);
      continue;
    }
    const previousTime = Date.parse(`${segment[segment.length - 1].date}T00:00:00Z`);
    const pointTime = Date.parse(`${point.date}T00:00:00Z`);
    if (pointTime - previousTime === 86_400_000) segment.push(point);
    else segments.push([point]);
  }

  return (
    <figure className="marketing-chart">
      <figcaption>
        <strong>{title}</strong>
        <span>{points.length} returned day{points.length === 1 ? '' : 's'}{unit ? ` · ${unit}` : ''}</span>
      </figcaption>
      <div className="marketing-chart-scroll">
        <svg
          className="marketing-chart-svg"
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`${title} trend from ${formatDate(sortedPoints[0].date)} to ${formatDate(sortedPoints[sortedPoints.length - 1].date)}, showing ${points.length} returned daily values`}
        >
          {[0, 0.5, 1].map((ratio) => {
            const gridY = top + plotHeight * ratio;
            return <line key={ratio} x1={left} y1={gridY} x2={width - right} y2={gridY} className="marketing-chart-gridline" />;
          })}
          {segments.filter((segment) => segment.length > 1).map((segment, index) => (
            <polyline
              key={`line-${index}`}
              points={segment.map((point) => `${x(point.date)},${y(point.value)}`).join(' ')}
              className="marketing-chart-line"
            />
          ))}
          {sortedPoints.map((point) => (
            <circle
              key={point.date}
              cx={x(point.date)}
              cy={y(point.value)}
              r="3.5"
              className="marketing-chart-point"
            >
              <title>{`${formatDate(point.date)}: ${formatMarketingValue(point.value, unit)}`}</title>
            </circle>
          ))}
          <text x={left} y={height - 8} className="marketing-chart-axis-label">
            {formatDate(sortedPoints[0].date)}
          </text>
          <text x={width - right} y={height - 8} textAnchor="end" className="marketing-chart-axis-label">
            {formatDate(sortedPoints[sortedPoints.length - 1].date)}
          </text>
        </svg>
      </div>
      <p className="marketing-chart-note">Only provider-returned dates are plotted. Missing days are not filled with zeroes.</p>
    </figure>
  );
}

function ObservationTrendChart({
  title,
  unit,
  points,
}: {
  title: string;
  unit?: string;
  points: Array<{ capturedAt: string; value: number }>;
}) {
  const sortedPoints = points
    .filter((point) => Number.isFinite(Date.parse(point.capturedAt)) && Number.isFinite(point.value))
    .sort((left, right) => Date.parse(left.capturedAt) - Date.parse(right.capturedAt));
  if (sortedPoints.length < 2) {
    return <p className="marketing-unavailable">{title} trend needs another successful observation.</p>;
  }

  const width = 760;
  const height = 220;
  const left = 42;
  const right = 16;
  const top = 16;
  const bottom = 34;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const timestamps = sortedPoints.map((point) => Date.parse(point.capturedAt));
  const start = timestamps[0];
  const end = timestamps[timestamps.length - 1];
  const maxValue = Math.max(0, ...sortedPoints.map((point) => point.value));
  const x = (timestamp: number) =>
    left + (end === start ? plotWidth / 2 : ((timestamp - start) / (end - start)) * plotWidth);
  const y = (value: number) => top + plotHeight - (maxValue === 0 ? 0 : (value / maxValue) * plotHeight);

  return (
    <figure className="marketing-chart">
      <figcaption>
        <strong>{title}</strong>
        <span>{sortedPoints.length} recorded observations{unit ? ` · ${unit}` : ''}</span>
      </figcaption>
      <div className="marketing-chart-scroll">
        <svg
          className="marketing-chart-svg"
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`${title} over ${sortedPoints.length} recorded observations`}
        >
          {[0, 0.5, 1].map((ratio) => {
            const gridY = top + plotHeight * ratio;
            return <line key={ratio} x1={left} y1={gridY} x2={width - right} y2={gridY} className="marketing-chart-gridline" />;
          })}
          <polyline
            points={sortedPoints
              .map((point) => `${x(Date.parse(point.capturedAt))},${y(point.value)}`)
              .join(' ')}
            className="marketing-chart-line"
          />
          {sortedPoints.map((point, index) => (
            <circle
              key={`${point.capturedAt}-${index}`}
              cx={x(Date.parse(point.capturedAt))}
              cy={y(point.value)}
              r="3.5"
              className="marketing-chart-point"
            >
              <title>{`${new Date(point.capturedAt).toLocaleString()}: ${formatMarketingValue(point.value, unit)}`}</title>
            </circle>
          ))}
          <text x={left} y={height - 8} className="marketing-chart-axis-label">
            {new Date(sortedPoints[0].capturedAt).toLocaleDateString()}
          </text>
          <text x={width - right} y={height - 8} textAnchor="end" className="marketing-chart-axis-label">
            {new Date(sortedPoints[sortedPoints.length - 1].capturedAt).toLocaleDateString()}
          </text>
        </svg>
      </div>
      <p className="marketing-chart-note">Recorded counters only; lines connect observations, not daily values.</p>
    </figure>
  );
}

function YoutubeAnalytics({
  metrics,
  from,
  to,
}: {
  metrics: SocialMetricRecord[];
  from: string;
  to: string;
}) {
  const analytics = metrics.filter((metric) =>
    metric.scope === 'account' &&
    metric.providerMetricIdentifier.startsWith('youtube_analytics.'),
  );
  const inRange = filterMetricsByDate(analytics, from, to);
  const summaries = latestMetricsByKey(inRange, (metric) => metric.metricName)
    .map((latest) => {
      const series = getMetricPoints(inRange.filter((metric) => metric.metricName === latest.metricName), from, to);
      const presentation = describeMetric('youtube', latest);
      const isDuration = latest.metricName === 'averageViewDuration';
      const value = presentation.aggregation === 'sum'
        ? series.reduce((total, point) => total + point.value, 0)
        : series[series.length - 1]?.value ?? latest.metricValue;
      const current = { ...latest, metricValue: value };
      const coverage = getMetricCoverage(series);
      const note = isDuration
        ? `Latest reported day · ${series.length ? formatDate(series[series.length - 1].date) : 'not dated'}`
        : coverage ? `Total of returned daily values · ${coverage}` : null;
      return { metric: current, label: presentation.label, note, series, name: latest.metricName };
    })
    .sort((left, right) => {
      const order = ['views', 'estimatedMinutesWatched', 'averageViewDuration', 'subscribersGained', 'subscribersLost', 'likes', 'comments', 'shares'];
      return order.indexOf(left.name) - order.indexOf(right.name);
    });

  if (!analytics.length) {
    return <p className="marketing-unavailable">No YouTube Analytics snapshots have been returned yet.</p>;
  }
  if (!inRange.length) {
    return <p className="marketing-unavailable">No YouTube Analytics snapshots fall within the selected date range.</p>;
  }

  const views = summaries.find((summary) => summary.name === 'views');
  const watchTime = summaries.find((summary) => summary.name === 'estimatedMinutesWatched');

  return (
    <>
      <div className="marketing-metrics-grid">
        {summaries.map((summary) => (
          <MetricCard key={summary.name} metric={summary.metric} label={summary.label} note={summary.note} />
        ))}
      </div>
      <div className="marketing-trend-grid">
        {views && <TrendChart title="YouTube views" unit="views" points={views.series} />}
        {watchTime && <TrendChart title="Estimated watch time" unit="minutes" points={watchTime.series} />}
      </div>
    </>
  );
}

function FacebookInsights({
  metrics,
  from,
  to,
}: {
  metrics: SocialMetricRecord[];
  from: string;
  to: string;
}) {
  const insights = metrics.filter((metric) =>
    metric.scope === 'account' &&
    metric.providerMetricIdentifier.startsWith('facebook_page_insights.'),
  );
  const inRange = filterMetricsByDate(insights, from, to);
  const summaries = latestMetricsByKey(inRange, (metric) => metric.metricName)
    .map((latest) => {
      const series = getMetricPoints(inRange.filter((metric) => metric.metricName === latest.metricName), from, to);
      const presentation = describeMetric('facebook', latest);
      const value = presentation.aggregation === 'sum'
        ? series.reduce((total, point) => total + point.value, 0)
        : series[series.length - 1]?.value ?? latest.metricValue;
      const note = presentation.aggregation === 'sum'
        ? `Total of returned daily values · ${getMetricCoverage(series)}`
        : `Latest reported day · ${series.length ? formatDate(series[series.length - 1].date) : 'not dated'}`;
      return {
        metric: { ...latest, metricValue: value },
        label: presentation.label,
        note,
        series,
        name: latest.metricName,
      };
    })
    .sort((left, right) => {
      const order = [
        'page_media_view',
        'page_total_media_view_unique',
        'page_post_engagements',
        'page_follows',
        'page_total_actions',
      ];
      return order.indexOf(left.name) - order.indexOf(right.name);
    });

  if (!insights.length) {
    return (
      <p className="marketing-unavailable">
        No Facebook Page Insights were returned. Meta requires at least 100 Page likes and the ANALYZE task with
        read_insights and pages_read_engagement permissions. Insights may update about once every 24 hours.
      </p>
    );
  }
  if (!inRange.length) {
    return <p className="marketing-unavailable">No Facebook Page Insights fall within the selected date range.</p>;
  }

  return (
    <>
      <div className="marketing-metrics-grid">
        {summaries.map((summary) => (
          <MetricCard key={summary.name} metric={summary.metric} label={summary.label} note={summary.note} />
        ))}
      </div>
      <div className="marketing-trend-grid">
        {summaries.map((summary) => (
          <TrendChart
            key={summary.name}
            title={`Facebook · ${summary.label}`}
            unit={summary.metric.metricUnit}
            points={summary.series}
          />
        ))}
      </div>
    </>
  );
}

function observationChange(
  history: SocialMetricRecord[],
  latest: SocialMetricRecord,
): string {
  const observations = history
    .filter((metric) =>
      metric.scope === latest.scope &&
      metric.scopeId === latest.scopeId &&
      metric.metricName === latest.metricName &&
      metric.providerMetricIdentifier === latest.providerMetricIdentifier,
    )
    .sort((left, right) => Date.parse(right.capturedAt) - Date.parse(left.capturedAt));
  const previous = observations.find((metric) => Date.parse(metric.capturedAt) < Date.parse(latest.capturedAt));
  if (!previous) {
    return `Observed ${new Date(latest.capturedAt).toLocaleString()} · change unavailable until another observation`;
  }
  const delta = latest.metricValue - previous.metricValue;
  const sign = delta > 0 ? '+' : '';
  return `Calculated change since ${new Date(previous.capturedAt).toLocaleDateString()}: ${sign}${formatMarketingValue(delta, latest.metricUnit)} · not daily analytics`;
}

function TikTokInsights({
  metrics,
  mediaItems,
  grantedPermissions,
  metricError,
  mediaError,
}: {
  metrics: SocialMetricRecord[];
  mediaItems: SocialMediaItemRecord[];
  grantedPermissions: string[];
  metricError?: string;
  mediaError?: string;
}) {
  const profileMetrics = metrics.filter((metric) =>
    metric.scope === 'account' &&
    metric.providerMetricIdentifier.startsWith('tiktok_profile.'),
  );
  const latestProfileMetrics = latestMetricsByKey(profileMetrics, (metric) => metric.metricName);
  const videoMetrics = metrics.filter((metric) =>
    metric.scope === 'media' &&
    metric.providerMetricIdentifier.startsWith('tiktok_video.'),
  );

  return (
    <>
      <section className="marketing-data-section">
        <h4>TikTok profile statistics · authorized account data</h4>
        <p className="marketing-data-note">
          These are cumulative profile counters captured at sync time, not daily analytics.
          Changes compare consecutive stored observations only; the dashboard date range does not filter these counters.
        </p>
        {metricError && <p className="inventory-error" role="alert">Profile metrics could not be retrieved: {metricError}</p>}
        {!grantedPermissions.includes('user.info.stats') ? (
          <p className="marketing-unavailable">The user.info.stats permission was not granted; profile counts are unavailable.</p>
        ) : latestProfileMetrics.length ? (
          <div className="marketing-metrics-grid">
            {latestProfileMetrics.map((metric) => (
              <MetricCard
                key={metric._id}
                metric={metric}
                label={describeMetric('tiktok', metric).label}
                note={observationChange(profileMetrics, metric)}
              />
            ))}
          </div>
        ) : (
          <p className="marketing-unavailable">TikTok has not returned profile statistics for this account.</p>
        )}
        {latestProfileMetrics.length > 0 && (
          <div className="marketing-trend-grid">
            {latestProfileMetrics.map((metric) => (
              <ObservationTrendChart
                key={`trend-${metric.metricName}`}
                title={`${describeMetric('tiktok', metric).label} trend`}
                unit={metric.metricUnit}
                points={profileMetrics
                  .filter((item) => item.metricName === metric.metricName)
                  .map((item) => ({ capturedAt: item.capturedAt, value: item.metricValue }))}
              />
            ))}
          </div>
        )}
      </section>

      <section className="marketing-data-section">
        <h4>Recent public videos · cumulative engagement counters</h4>
        <p className="marketing-data-note">
          Each video's lifetime counters stay separate. Calculated changes are between stored observations,
          not official daily views, likes, comments, or shares, and are not filtered by the dashboard date range.
        </p>
        {mediaError && <p className="inventory-error" role="alert">Video data could not be retrieved: {mediaError}</p>}
        {!grantedPermissions.includes('video.list') ? (
          <p className="marketing-unavailable">The video.list permission was not granted; video counters are unavailable.</p>
        ) : mediaItems.length === 0 && !mediaError ? (
          <p className="marketing-unavailable">No recent public videos have been returned for this account.</p>
        ) : mediaItems.length > 0 ? (
          <div className="marketing-media-list">
            {mediaItems.slice(0, 20).map((item) => {
              const itemMetrics = videoMetrics.filter((metric) => metric.scopeId === item.platformMediaId);
              const latestItemMetrics = latestMetricsByKey(itemMetrics, (metric) => metric.metricName);
              return (
                <article className="marketing-media-row" key={item._id}>
                  <div className="marketing-connection-identity">
                    {item.coverImageUrl && <img src={item.coverImageUrl} alt="" className="marketing-profile-image" />}
                    <div>
                      <strong>{item.title || item.description || `Video · ${item.platformMediaId.slice(-8)}`}</strong>
                      {item.publishedAt && <span className="muted-copy">Published {new Date(item.publishedAt).toLocaleDateString()}</span>}
                      <span className="muted-copy">Observed {new Date(item.lastObservedAt).toLocaleString()}</span>
                      {item.durationSeconds !== undefined && (
                        <span className="muted-copy">Duration {formatMarketingValue(item.durationSeconds, 'seconds')}</span>
                      )}
                    </div>
                  </div>
                  {(item.shareUrl || item.embedUrl) && (
                    <div className="marketing-media-metrics">
                      {item.shareUrl && <a href={item.shareUrl} target="_blank" rel="noreferrer">Open TikTok video</a>}
                      {item.embedUrl && <a href={item.embedUrl} target="_blank" rel="noreferrer">Open embed link</a>}
                    </div>
                  )}
                  {latestItemMetrics.length ? (
                    <div className="marketing-media-metrics">
                      {latestItemMetrics.map((metric) => (
                        <span key={metric._id}>
                          {describeMetric('tiktok', metric).label}: {formatMarketingValue(metric.metricValue, metric.metricUnit)}
                          <small>{observationChange(itemMetrics, metric)}</small>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="marketing-unavailable">No video counters have been returned for this video.</p>
                  )}
                </article>
              );
            })}
            {mediaItems.length > 20 && (
              <p className="marketing-data-note">Showing the 20 most recent videos returned by TikTok.</p>
            )}
          </div>
        ) : null}
      </section>
    </>
  );
}

function InstagramInsights({ metrics }: { metrics: SocialMetricRecord[] }) {
  const accountMetrics = metrics.filter((metric) => metric.scope === 'account');
  const mediaMetrics = metrics.filter((metric) => metric.scope === 'media');
  const latestAccountMetrics = latestMetricsByKey(accountMetrics, (metric) => metric.metricName);
  const latestMediaMetrics = latestMetricsByKey(mediaMetrics, (metric) => `${metric.scopeId}:${metric.metricName}`);
  const datedAccountMetrics = accountMetrics.filter((metric) => metric.periodStart);
  const trendMetrics = latestMetricsByKey(datedAccountMetrics, (metric) => metric.metricName);

  return (
    <>
      <div className="marketing-data-section">
        <h4>Instagram account insights · latest returned snapshots</h4>
        {latestAccountMetrics.length ? (
          <div className="marketing-metrics-grid">
            {latestAccountMetrics.map((metric) => (
              <MetricCard
                key={metric._id}
                metric={metric}
                label={describeMetric('instagram', metric).label}
                note={`Captured ${new Date(metric.capturedAt).toLocaleDateString()}`}
              />
            ))}
          </div>
        ) : (
          <p className="marketing-unavailable">No account-level Instagram insights are available.</p>
        )}
      </div>
      <div className="marketing-data-section">
        <h4>Instagram media insights</h4>
        {latestMediaMetrics.length ? (
          <>
            <p className="marketing-data-note">Per-media values are shown individually. They are not added together or compared across dates.</p>
            <div className="marketing-media-list">
              {Array.from(new Set(latestMediaMetrics.map((metric) => metric.scopeId))).slice(0, 6).map((scopeId) => {
                const mediaValues = latestMediaMetrics.filter((metric) => metric.scopeId === scopeId);
                return (
                  <div className="marketing-media-row" key={scopeId}>
                    <strong>Media · {scopeId.slice(-8)}</strong>
                    <div className="marketing-media-metrics">
                      {mediaValues.map((metric) => (
                        <span key={metric._id}>
                          {describeMetric('instagram', metric).label}: {formatMarketingValue(metric.metricValue, metric.metricUnit)}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
              {new Set(latestMediaMetrics.map((metric) => metric.scopeId)).size > 6 && (
                <p className="marketing-data-note">Showing six media items. The API returns metrics for a bounded media set.</p>
              )}
            </div>
          </>
        ) : (
          <p className="marketing-unavailable">No Instagram media insights are available.</p>
        )}
      </div>
      <div className="marketing-data-section">
        <h4>Instagram trends</h4>
        {trendMetrics.length ? (
          <div className="marketing-trend-grid">
            {trendMetrics.map((metric) => {
              const points = datedAccountMetrics
                .filter((item) => item.metricName === metric.metricName && item.scopeId === metric.scopeId)
                .map((item) => ({ date: item.periodStart!.slice(0, 10), value: item.metricValue }))
                .sort((left, right) => left.date.localeCompare(right.date));
              return (
                <TrendChart
                  key={`${metric.metricName}-${metric.scopeId}`}
                  title={describeMetric('instagram', metric).label}
                  unit={metric.metricUnit}
                  points={points}
                />
              );
            })}
          </div>
        ) : (
          <p className="marketing-unavailable">The current Instagram snapshots do not include date periods, so no time trend can be shown.</p>
        )}
      </div>
    </>
  );
}

function LinkedInInsights({
  connection,
  metrics,
  mediaItems,
  organizations,
  from,
  to,
  metricError,
  mediaError,
  organizationError,
}: {
  connection: SocialConnectionRecord;
  metrics: SocialMetricRecord[];
  mediaItems: SocialMediaItemRecord[];
  organizations: LinkedInOrganizationRecord[];
  from: string;
  to: string;
  metricError?: string;
  mediaError?: string;
  organizationError?: string;
}) {
  const permissions = new Set(connection.grantedPermissions);
  const memberMetrics = metrics.filter((metric) =>
    metric.scope === 'account' && metric.scopeId === connection.platformAccountId,
  );
  const followerHistory = filterMetricsByDate(
    memberMetrics.filter((metric) => metric.metricName === 'followers'),
    from,
    to,
  );
  const latestMemberFollowers = latestMetricsByKey(
    memberMetrics.filter((metric) => metric.metricName === 'followers'),
    (metric) => metric.metricName,
  );
  const memberPostDaily = filterMetricsByDate(
    memberMetrics.filter((metric) => metric.providerMetricIdentifier.startsWith('linkedin_memberCreatorPostAnalytics.')),
    from,
    to,
  );
  const memberPostTotals = [...new Set(memberPostDaily.map((metric) => metric.metricName))]
    .map((metricName) => {
      const values = memberPostDaily.filter((metric) => metric.metricName === metricName);
      const total = values.reduce((sum, metric) => sum + metric.metricValue, 0);
      return { ...values[0], metricValue: total };
    });
  const observationMetrics = latestMetricsByKey(
    metrics.filter((metric) =>
      metric.scope === 'account' && metric.providerMetricIdentifier === 'linkedin_networkSizes.firstDegreeSize',
    ),
    (metric) => `${metric.scopeId}:${metric.metricName}`,
  );
  const orgRows = (organization: LinkedInOrganizationRecord) => metrics.filter((metric) =>
    metric.scope === 'account' && metric.scopeId === organization.organizationUrn,
  );
  const mediaRows = latestMetricsByKey(
    metrics.filter((metric) =>
      metric.scope === 'media' && metric.providerMetricIdentifier.startsWith('linkedin_organization_post.'),
    ),
    (metric) => `${metric.scopeId}:${metric.metricName}`,
  );
  const mediaById = new Map(mediaItems.map((item) => [item.platformMediaId, item]));

  return (
    <>
      {metricError && <p className="inventory-error" role="alert">LinkedIn metrics could not be retrieved: {metricError}</p>}
      {organizationError && <p className="inventory-error" role="alert">LinkedIn organization pages could not be retrieved: {organizationError}</p>}
      {mediaError && <p className="inventory-error" role="alert">LinkedIn posts could not be retrieved: {mediaError}</p>}
      <section className="marketing-data-section">
        <h4>Member profile analytics</h4>
        {permissions.has('r_member_profileAnalytics') ? (
          <>
            {latestMemberFollowers.length ? (
              <div className="marketing-metrics-grid">
                {latestMemberFollowers.map((metric) => (
                  <MetricCard
                    key={metric._id}
                    metric={metric}
                    label="Member followers"
                    note={`Captured ${new Date(metric.capturedAt).toLocaleDateString()}`}
                  />
                ))}
              </div>
            ) : (
              <p className="marketing-unavailable">LinkedIn has not returned member follower data for this account.</p>
            )}
            {followerHistory.length > 0 && (
              <TrendChart
                title="Member follower count"
                points={followerHistory.map((metric) => ({
                  date: metric.periodStart!.slice(0, 10),
                  value: metric.metricValue,
                }))}
              />
            )}
            <p className="marketing-data-note">Profile views and search appearances are not shown because this integration does not currently call verified endpoints for those measures.</p>
          </>
        ) : (
          <p className="marketing-unavailable">Member profile analytics require LinkedIn Community Management approval and r_member_profileAnalytics.</p>
        )}
      </section>

      <section className="marketing-data-section">
        <h4>Member post analytics</h4>
        {permissions.has('r_member_postAnalytics') ? (
          memberPostTotals.length ? (
            <>
              <p className="marketing-data-note">Aggregated member post results returned for {formatDate(from)} – {formatDate(to)}. Individual member posts are not accessed.</p>
              <div className="marketing-metrics-grid">
                {memberPostTotals.map((metric) => (
                  <MetricCard key={metric.metricName} metric={metric} label={describeMetric('linkedin', metric).label} />
                ))}
              </div>
            </>
          ) : (
            <p className="marketing-unavailable">LinkedIn has not returned member post metrics for the selected period.</p>
          )
        ) : (
          <p className="marketing-unavailable">Member post analytics require LinkedIn Community Management approval and r_member_postAnalytics.</p>
        )}
      </section>

      <section className="marketing-data-section">
        <h4>Organization page analytics</h4>
        {!permissions.has('rw_organization_admin') ? (
          <p className="marketing-unavailable">Organization discovery and page reporting require approved Community Management access and rw_organization_admin.</p>
        ) : organizations.length === 0 ? (
          <p className="marketing-unavailable">LinkedIn did not return any administrator-managed organization pages for this member.</p>
        ) : (
          <>
            <p className="marketing-data-note">Daily values are limited to the selected date range. Current follower observations are shown separately; sponsored activity is not included in LinkedIn organization share statistics.</p>
            {organizations.map((organization) => {
              const pageRows = orgRows(organization);
              const datedRows = filterMetricsByDate(
                pageRows.filter((metric) => metric.granularity !== 'cumulative_observation'),
                from,
                to,
              );
              const dailyTotals = [...new Set(datedRows.map((metric) => metric.metricName))]
                .map((metricName) => {
                  const values = datedRows.filter((metric) => metric.metricName === metricName);
                  const presentation = describeMetric('linkedin', values[0]);
                  const total = presentation.aggregation === 'sum'
                    ? values.reduce((sum, metric) => sum + metric.metricValue, 0)
                    : values.sort((left, right) => Date.parse(right.capturedAt) - Date.parse(left.capturedAt))[0].metricValue;
                  return { ...values[0], metricValue: total };
                });
              const pageFollower = observationMetrics.find((metric) => metric.scopeId === organization.organizationUrn);
              return (
                <div className="marketing-data-section" key={organization._id}>
                  <h5 className="marketing-subheading">
                    {organization.name}
                    {!organization.isAccessible && ' · access no longer available'}
                  </h5>
                  {pageFollower && (
                    <MetricCard
                      metric={pageFollower}
                      label="Organization followers"
                      note={`Captured ${new Date(pageFollower.capturedAt).toLocaleDateString()}`}
                    />
                  )}
                  {dailyTotals.length ? (
                    <div className="marketing-metrics-grid">
                      {dailyTotals.map((metric) => (
                        <MetricCard
                          key={`${organization.organizationUrn}:${metric.metricName}`}
                          metric={metric}
                          label={describeMetric('linkedin', metric).label}
                          note={describeMetric('linkedin', metric).aggregation === 'sum' ? `Selected dates · ${formatDate(from)} – ${formatDate(to)}` : undefined}
                        />
                      ))}
                    </div>
                  ) : !pageFollower ? (
                    <p className="marketing-unavailable">No organization metrics have been returned for this page and period.</p>
                  ) : null}
                  {mediaRows.some((metric) =>
                    mediaById.get(metric.scopeId)?.organizationUrn === organization.organizationUrn,
                  ) && (
                    <div className="marketing-media-list">
                      {[...new Set(mediaRows
                        .filter((metric) => mediaById.get(metric.scopeId)?.organizationUrn === organization.organizationUrn)
                        .map((metric) => metric.scopeId))]
                        .slice(0, 6)
                        .map((postId) => {
                          const post = mediaById.get(postId)!;
                          const postMetrics = mediaRows.filter((metric) => metric.scopeId === postId);
                          return (
                            <div className="marketing-media-row" key={postId}>
                              <strong>Post · {postId.slice(-8)}{post.publishedAt ? ` · ${new Date(post.publishedAt).toLocaleDateString()}` : ''}</strong>
                              <div className="marketing-media-metrics">
                                {postMetrics.map((metric) => (
                                  <span key={metric._id}>
                                    {describeMetric('linkedin', metric).label}: {formatMarketingValue(metric.metricValue, metric.metricUnit)}
                                  </span>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>
              );
            })}
          </>
        )}
        {permissions.has('rw_organization_admin') && !permissions.has('r_organization_social') && (
          <p className="marketing-data-note">Organization post discovery requires r_organization_social; no post-level data is shown without it.</p>
        )}
      </section>
    </>
  );
}

export function MarketingDashboard() {
  const {
    selectedWorkspace,
    workspaceLoading,
    workspaceError,
    refreshWorkspaces,
    dateRange,
  } = useDashboard();
  const workspaceId = selectedWorkspace?.id ?? selectedWorkspace?._id ?? null;
  const workspaceIdRef = useRef(workspaceId);
  workspaceIdRef.current = workspaceId;
  const [data, setData] = useState<WorkspaceMarketingData>(() => emptyWorkspaceData(null, 'loading'));
  const [reloadVersion, setReloadVersion] = useState(0);
  const [busyConnectionId, setBusyConnectionId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const canManage = selectedWorkspace?.role === 'OWNER' || selectedWorkspace?.role === 'ADMIN';

  const loadData = useCallback(async (forWorkspace: string): Promise<WorkspaceMarketingData | null> => {
    try {
      const result = await fetchWorkspaceMarketingData(forWorkspace);
      if (workspaceIdRef.current === forWorkspace) {
        const nextData = {
          workspaceId: forWorkspace,
          status: 'ready',
          ...result,
          error: null,
        } satisfies WorkspaceMarketingData;
        setData(nextData);
        return nextData;
      }
      return null;
    } catch (cause) {
      if (workspaceIdRef.current === forWorkspace) {
        const nextData = {
          ...emptyWorkspaceData(forWorkspace, 'error'),
          error: cause instanceof Error ? cause.message : 'Marketing data could not be loaded.',
        };
        setData(nextData);
        return nextData;
      }
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    setBusyConnectionId(null);
    setActionError(null);
    setNotice(null);
    if (!workspaceId) {
      setData(emptyWorkspaceData(null, 'ready'));
      return () => {
        active = false;
      };
    }
    setData(emptyWorkspaceData(workspaceId, 'loading'));
    void fetchWorkspaceMarketingData(workspaceId)
      .then((result) => {
        if (active) setData({ workspaceId, status: 'ready', ...result, error: null });
      })
      .catch((cause) => {
        if (active) {
          setData({
            ...emptyWorkspaceData(workspaceId, 'error'),
            error: cause instanceof Error ? cause.message : 'Marketing data could not be loaded.',
          });
        }
      });
    return () => {
      active = false;
    };
  }, [workspaceId, reloadVersion]);

  async function sync(connection: SocialConnectionRecord) {
    if (!workspaceId || !canManage) return;
    setBusyConnectionId(`${workspaceId}:${connection._id}`);
    setActionError(null);
    setNotice(null);
    try {
      await syncSocialConnection(workspaceId, connection._id);
      const refreshedData = await loadData(workspaceId);
      if (workspaceIdRef.current === workspaceId) {
        if (refreshedData?.status === 'error') {
          setActionError(refreshedData.error ?? 'Marketing data could not be reloaded.');
        } else {
          const updated = refreshedData?.connections.find((item) => item._id === connection._id);
          const providerName = connection.accountName || connection.platform;
          setNotice(updated?.lastSafeErrorCode
            ? `${providerName} sync finished with unavailable data (${updated.lastSafeErrorCode}).`
            : `${providerName} sync completed.`);
        }
      }
    } catch (cause) {
      if (workspaceIdRef.current === workspaceId) {
        setActionError(cause instanceof Error ? cause.message : 'Social metrics could not be synchronised.');
      }
    } finally {
      if (workspaceIdRef.current === workspaceId) setBusyConnectionId(null);
    }
  }

  if (workspaceLoading) return <LoadingState message="Loading business workspace..." />;
  if (workspaceError) {
    return (
      <section className="marketing-empty-state" role="alert">
        <h2>Workspace unavailable</h2>
        <p>{workspaceError}</p>
        <button type="button" className="secondary-button" onClick={() => void refreshWorkspaces()}>Try again</button>
      </section>
    );
  }
  if (!workspaceId || !selectedWorkspace) {
    return (
      <section className="marketing-empty-state">
        <h2>No business workspace selected</h2>
        <p>Select or create a workspace to view its marketing performance.</p>
      </section>
    );
  }
  if (data.workspaceId !== workspaceId || data.status === 'loading') {
    return <LoadingState message="Loading workspace marketing data..." />;
  }

  const dateLabel = `${formatDate(dateRange.from)} – ${formatDate(dateRange.to)} (${dateRange.label})`;
  const hasActiveConnection = data.connections.some((connection) =>
    connection.status === 'CONNECTED' || connection.status === 'REAUTH_REQUIRED' || connection.status === 'ERROR',
  );

  return (
    <section className="marketing-page">
      <header className="marketing-page-heading">
        <div>
          <p className="eyebrow">Marketing · {selectedWorkspace.name}</p>
          <h2>Marketing performance</h2>
          <p className="muted-copy">Workspace-scoped social performance. Metrics remain separated by provider and account.</p>
        </div>
        <Link className="secondary-button" href="/settings/marketing-integrations">Manage integrations</Link>
      </header>

      <div className="marketing-reporting-note">
        <span><strong>Selected range</strong> {dateLabel}</span>
        <span>Provider reporting windows can differ. Values are never combined across platforms or accounts.</span>
      </div>
      {notice && <p className="marketing-notice" role="status">{notice}</p>}
      {actionError && <p className="inventory-error" role="alert">{actionError}</p>}

      {data.status === 'error' ? (
        <div className="marketing-empty-state" role="alert">
          <AlertTriangle size={18} aria-hidden="true" />
          <h3>Marketing data could not be loaded</h3>
          <p>{data.error}</p>
          <button type="button" className="secondary-button" onClick={() => setReloadVersion((value) => value + 1)}>Try again</button>
        </div>
      ) : data.connections.length === 0 ? (
        <div className="marketing-empty-state">
          <h3>No social accounts connected</h3>
          <p>Connect a supported social account to start viewing workspace marketing performance.</p>
          <Link className="primary-button" href="/settings/marketing-integrations">Connect a marketing account</Link>
        </div>
      ) : (
        <>
          {!hasActiveConnection && (
            <div className="marketing-empty-state">
              <h3>No active social accounts</h3>
              <p>Previously collected snapshots remain available. Connect an account to resume synchronisation.</p>
              <Link className="primary-button" href="/settings/marketing-integrations">Manage integrations</Link>
            </div>
          )}
          {data.connections.map((connection) => {
            const platform = connection.platform as MarketingPlatform;
            const metrics = data.metricsByConnection[connection._id] ?? [];
            const metricError = data.metricErrors[connection._id];
            const mediaItems = data.mediaByConnection[connection._id] ?? [];
            const mediaError = data.mediaErrors[connection._id];
            const linkedinOrganizations = data.linkedinOrganizationsByConnection[connection._id] ?? [];
            const linkedinOrganizationError = data.linkedinOrganizationErrors[connection._id];
            const isBusy = busyConnectionId === `${workspaceId}:${connection._id}`;
            const providerName = platform === 'youtube'
              ? 'YouTube'
              : platform === 'facebook'
                ? 'Facebook Page'
                : platform === 'tiktok' ? 'TikTok' : platform === 'linkedin' ? 'LinkedIn' : 'Instagram';
            const datedInstagramSnapshots = metrics.some((metric) => metric.scope === 'account' && Boolean(metric.periodStart));
            const currentPublicMetrics = latestMetricsByKey(
              metrics.filter((metric) =>
                metric.providerMetricIdentifier.startsWith('youtube_data_api.statistics.'),
              ),
              (metric) => metric.metricName,
            );

            return (
              <article className="marketing-platform-panel" key={connection._id}>
                <header className="marketing-platform-header">
                  <div className="marketing-connection-identity">
                    {connection.profileImageUrl ? (
                      <img src={connection.profileImageUrl} alt="" className="marketing-profile-image" />
                    ) : (
                      <span className="marketing-profile-placeholder" aria-hidden="true">{providerName.slice(0, 1)}</span>
                    )}
                    <div>
                      <p className="eyebrow">{providerName}</p>
                      <h3>{connection.accountName || connection.username || `${providerName} account`}</h3>
                      <span className={`marketing-status marketing-status-${connection.status.toLowerCase()}`}>
                        {connectionStatusLabel(connection)}
                      </span>
                    </div>
                  </div>
                  <div className="marketing-platform-meta">
                    <span>
                      {connection.lastSyncedAt
                        ? `Last successful sync ${new Date(connection.lastSyncedAt).toLocaleString()}`
                        : connection.status === 'CONNECTED'
                            ? connection.lastSafeErrorCode
                              ? 'No fully successful sync recorded; some data may be unavailable.'
                              : 'Connected; no successful sync recorded.'
                          : 'No successful sync recorded.'}
                    </span>
                    {canManage && connection.status === 'CONNECTED' && (
                      <button
                        type="button"
                        className="secondary-button compact"
                        disabled={Boolean(busyConnectionId)}
                        onClick={() => void sync(connection)}
                      >
                        {isBusy ? <><RefreshCw size={14} className="spin" aria-hidden="true" /> Syncing…</> : 'Sync now'}
                      </button>
                    )}
                    {canManage && connection.status === 'REAUTH_REQUIRED' && (
                      <Link className="secondary-button compact" href="/settings/marketing-integrations">Reconnect account</Link>
                    )}
                  </div>
                </header>

                {connection.lastSafeErrorCode && (
                  <p className="marketing-safe-error" role="status">Connection status: {connection.lastSafeErrorCode}</p>
                )}
                {connection.status === 'CONNECTED' && !connection.lastSyncedAt && (
                  <div className="marketing-unavailable">
                    <p>
                      {connection.lastSafeErrorCode
                        ? 'No fully successful sync is recorded; some data may be available or unavailable.'
                        : 'This account is connected but has not completed its initial sync.'}
                    </p>
                    {canManage && (
                      <button type="button" className="secondary-button compact" disabled={Boolean(busyConnectionId)} onClick={() => void sync(connection)}>
                        {isBusy ? 'Syncing…' : 'Sync now'}
                      </button>
                    )}
                  </div>
                )}
                {platform === 'linkedin' ? (
                  <LinkedInInsights
                    connection={connection}
                    metrics={metrics}
                    mediaItems={mediaItems}
                    organizations={linkedinOrganizations}
                    from={dateRange.from}
                    to={dateRange.to}
                    metricError={metricError}
                    mediaError={mediaError}
                    organizationError={linkedinOrganizationError}
                  />
                ) : platform === 'tiktok' ? (
                  <TikTokInsights
                    metrics={metrics}
                    mediaItems={mediaItems}
                    grantedPermissions={connection.grantedPermissions}
                    metricError={metricError}
                    mediaError={mediaError}
                  />
                ) : metricError ? (
                  <p className="inventory-error" role="alert">Metrics could not be retrieved: {metricError}</p>
                ) : metrics.length === 0 ? (
                  <p className="marketing-unavailable">
                    {platform === 'facebook'
                      ? 'No Facebook Page Insights snapshots are available. Meta requires at least 100 Page likes and valid Page permissions; missing metrics are not reported as zero.'
                      : 'No metric snapshots are available for this account in the selected reporting period.'}
                  </p>
                ) : platform === 'youtube' ? (
                  <>
                    <section className="marketing-data-section">
                      <h4>YouTube Analytics · authorised channel data</h4>
                      <p className="marketing-data-note">Daily reporting values returned for {dateLabel}. Recent days may not yet be available from YouTube.</p>
                      <YoutubeAnalytics metrics={metrics} from={dateRange.from} to={dateRange.to} />
                    </section>
                    <section className="marketing-data-section">
                      <h4>Public channel statistics · separate from Analytics</h4>
                      <p className="marketing-data-note">Current public Data API statistics are not added to private Analytics totals.</p>
                      {currentPublicMetrics.length ? (
                        <div className="marketing-metrics-grid">
                          {currentPublicMetrics.map((metric) => (
                            <MetricCard
                              key={metric._id}
                              metric={metric}
                              label={describeMetric('youtube', metric).label}
                              note={`Captured ${new Date(metric.capturedAt).toLocaleDateString()}`}
                            />
                          ))}
                        </div>
                      ) : (
                        <p className="marketing-unavailable">Public channel statistics are unavailable or were not returned.</p>
                      )}
                    </section>
                  </>
                ) : platform === 'facebook' ? (
                  <section className="marketing-data-section">
                    <h4>Facebook Page Insights · authorised Page data</h4>
                    <p className="marketing-data-note">
                      Provider-returned daily values for {dateLabel}. Audience, engagement, media views and Page actions
                      remain separate metrics; unique viewers are not added across dates.
                    </p>
                    <FacebookInsights metrics={metrics} from={dateRange.from} to={dateRange.to} />
                  </section>
                ) : (
                  <InstagramInsights metrics={metrics} />
                )}
                {platform === 'instagram' && metrics.length > 0 && !datedInstagramSnapshots && (
                  <p className="marketing-data-note">Instagram values above are provider-returned snapshots, not totals for the selected date range.</p>
                )}
              </article>
            );
          })}
        </>
      )}
    </section>
  );
}
