import type { SocialMetricRecord } from './api';

export type MarketingPlatform = 'instagram' | 'youtube' | 'facebook' | 'tiktok' | 'linkedin';
export type MetricCategory = 'analytics' | 'public' | 'account' | 'media';
export type MetricAggregation = 'sum' | 'latest';

export type MetricPresentation = {
  label: string;
  category: MetricCategory;
  aggregation: MetricAggregation;
};

const youtubeMetrics: Record<string, MetricPresentation> = {
  views: { label: 'Views', category: 'analytics', aggregation: 'sum' },
  estimatedMinutesWatched: { label: 'Estimated minutes watched', category: 'analytics', aggregation: 'sum' },
  averageViewDuration: { label: 'Average view duration', category: 'analytics', aggregation: 'latest' },
  subscribersGained: { label: 'Subscribers gained', category: 'analytics', aggregation: 'sum' },
  subscribersLost: { label: 'Subscribers lost', category: 'analytics', aggregation: 'sum' },
  likes: { label: 'Likes', category: 'analytics', aggregation: 'sum' },
  comments: { label: 'Comments', category: 'analytics', aggregation: 'sum' },
  shares: { label: 'Shares', category: 'analytics', aggregation: 'sum' },
  public_subscriber_count: { label: 'Public subscriber count', category: 'public', aggregation: 'latest' },
  public_view_count: { label: 'Public channel view count', category: 'public', aggregation: 'latest' },
  public_video_count: { label: 'Public video count', category: 'public', aggregation: 'latest' },
};

const instagramMetrics: Record<string, MetricPresentation> = {
  follower_count: { label: 'Followers', category: 'account', aggregation: 'latest' },
  reach: { label: 'Reach', category: 'account', aggregation: 'latest' },
  profile_views: { label: 'Profile views', category: 'account', aggregation: 'latest' },
  accounts_engaged: { label: 'Accounts engaged', category: 'account', aggregation: 'latest' },
  total_interactions: { label: 'Total interactions', category: 'account', aggregation: 'latest' },
  views: { label: 'Views', category: 'media', aggregation: 'latest' },
  likes: { label: 'Likes', category: 'media', aggregation: 'latest' },
  comments: { label: 'Comments', category: 'media', aggregation: 'latest' },
  shares: { label: 'Shares', category: 'media', aggregation: 'latest' },
  saved: { label: 'Saves', category: 'media', aggregation: 'latest' },
  replies: { label: 'Replies', category: 'media', aggregation: 'latest' },
  profile_visits: { label: 'Profile visits', category: 'media', aggregation: 'latest' },
  profile_activity: { label: 'Profile activity', category: 'media', aggregation: 'latest' },
};

const facebookMetrics: Record<string, MetricPresentation> = {
  page_media_view: { label: 'Page media views', category: 'analytics', aggregation: 'sum' },
  page_total_media_view_unique: { label: 'Unique Page media viewers', category: 'analytics', aggregation: 'latest' },
  page_post_engagements: { label: 'Post engagements', category: 'analytics', aggregation: 'sum' },
  page_follows: { label: 'Page followers', category: 'analytics', aggregation: 'latest' },
  page_total_actions: { label: 'Page action clicks', category: 'analytics', aggregation: 'sum' },
};

const tiktokMetrics: Record<string, MetricPresentation> = {
  follower_count: { label: 'Followers', category: 'account', aggregation: 'latest' },
  following_count: { label: 'Following', category: 'account', aggregation: 'latest' },
  likes_count: { label: 'Total likes received', category: 'account', aggregation: 'latest' },
  video_count: { label: 'Public video count', category: 'account', aggregation: 'latest' },
  view_count: { label: 'Cumulative views', category: 'media', aggregation: 'latest' },
  like_count: { label: 'Cumulative likes', category: 'media', aggregation: 'latest' },
  comment_count: { label: 'Cumulative comments', category: 'media', aggregation: 'latest' },
  share_count: { label: 'Cumulative shares', category: 'media', aggregation: 'latest' },
};

const linkedinMetrics: Record<string, MetricPresentation> = {
  followers: { label: 'Followers', category: 'account', aggregation: 'latest' },
  organic_follower_gain: { label: 'Organic follower gains', category: 'account', aggregation: 'sum' },
  paid_follower_gain: { label: 'Paid follower gains', category: 'account', aggregation: 'sum' },
  page_views: { label: 'Page views', category: 'account', aggregation: 'sum' },
  impressions: { label: 'Impressions', category: 'analytics', aggregation: 'sum' },
  unique_impressions: { label: 'Unique impressions', category: 'analytics', aggregation: 'sum' },
  clicks: { label: 'Clicks', category: 'analytics', aggregation: 'sum' },
  engagement: { label: 'Engagement rate', category: 'analytics', aggregation: 'latest' },
  reactions: { label: 'Reactions', category: 'analytics', aggregation: 'sum' },
  comments: { label: 'Comments', category: 'analytics', aggregation: 'sum' },
  shares: { label: 'Reshares', category: 'analytics', aggregation: 'sum' },
  reshares: { label: 'Reshares', category: 'analytics', aggregation: 'sum' },
};

export function describeMetric(
  platform: MarketingPlatform,
  metric: Pick<SocialMetricRecord, 'metricName' | 'providerMetricIdentifier' | 'scope'>,
): MetricPresentation {
  const definitions = platform === 'youtube'
    ? youtubeMetrics
    : platform === 'facebook'
      ? facebookMetrics
      : platform === 'tiktok'
        ? tiktokMetrics
        : platform === 'linkedin' ? linkedinMetrics : instagramMetrics;
  const known = definitions[metric.metricName];
  if (known) return known;
  const category = platform === 'youtube'
    ? metric.providerMetricIdentifier.startsWith('youtube_data_api.statistics.')
      ? 'public'
      : 'analytics'
    : platform === 'facebook'
      ? 'analytics'
      : platform === 'linkedin'
        ? metric.scope === 'media' ? 'media' : 'account'
    : metric.scope === 'media' ? 'media' : 'account';
  return {
    label: metric.metricName.replace(/[_-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()),
    category,
    aggregation: platform !== 'instagram' && category === 'analytics' ? 'sum' : 'latest',
  };
}

export function filterMetricsByDate(
  metrics: SocialMetricRecord[],
  from: string,
  to: string,
): SocialMetricRecord[] {
  return metrics.filter((metric) => {
    if (!metric.periodStart) return false;
    const day = metric.periodStart.slice(0, 10);
    return day >= from && day <= to;
  });
}

export function getMetricPoints(metrics: SocialMetricRecord[], from: string, to: string) {
  return filterMetricsByDate(metrics, from, to)
    .map((metric) => ({
      date: metric.periodStart!.slice(0, 10),
      value: metric.metricValue,
      capturedAt: metric.capturedAt,
    }))
    .sort((left, right) => left.date.localeCompare(right.date));
}

export function latestMetricsByKey(
  metrics: SocialMetricRecord[],
  keyFor: (metric: SocialMetricRecord) => string,
): SocialMetricRecord[] {
  const latest = new Map<string, SocialMetricRecord>();
  for (const metric of metrics) {
    const key = keyFor(metric);
    const current = latest.get(key);
    if (!current || Date.parse(metric.capturedAt) > Date.parse(current.capturedAt)) {
      latest.set(key, metric);
    }
  }
  return [...latest.values()];
}

export function getMetricCoverage(points: Array<{ date: string }>): string | null {
  if (!points.length) return null;
  const dates = [...new Set(points.map((point) => point.date))].sort();
  const start = new Date(`${dates[0]}T00:00:00Z`);
  const end = new Date(`${dates[dates.length - 1]}T00:00:00Z`);
  const dayCount = Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1;
  const formattedStart = formatDate(dates[0]);
  const formattedEnd = formatDate(dates[dates.length - 1]);
  const coverage = `${dates.length} reported day${dates.length === 1 ? '' : 's'}`;
  const missingDays = dayCount - dates.length;
  return `${formattedStart} – ${formattedEnd} · ${coverage}${missingDays > 0 ? ` · ${missingDays} days not returned` : ''}`;
}

export function formatDate(value: string): string {
  const timestamp = Date.parse(value.includes('T') ? value : `${value}T00:00:00Z`);
  return Number.isFinite(timestamp)
    ? new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(timestamp)
    : value;
}

export function formatMarketingValue(value: number, unit?: string): string {
  const formatted = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(value);
  if (unit === 'ratio') {
    return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(value * 100)}%`;
  }
  if (unit === 'seconds') {
    const seconds = Math.max(0, Math.round(value));
    const minutes = Math.floor(seconds / 60);
    const remainder = seconds % 60;
    return minutes ? `${minutes}m ${remainder.toString().padStart(2, '0')}s` : `${remainder}s`;
  }
  return unit ? `${formatted} ${unit}` : formatted;
}

