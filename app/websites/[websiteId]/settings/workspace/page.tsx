'use client';

import { useEffect, useState } from 'react';
import { AuthGuard } from '../../../../../components/auth-guard';
import { LoadingState } from '../../../../../components/loading-state';
import { useDashboard } from '../../../../../components/dashboard-context';
import {
  disconnectSocialConnection,
  getBusinessWorkspace,
  getSocialConnectionMetrics,
  getWorkspaceSocialConnections,
  initiateInstagramConnection,
  initiateYouTubeConnection,
  syncSocialConnection,
  type SocialConnectionRecord,
  type SocialMetricRecord,
  updateBusinessWorkspace,
  type BusinessWorkspaceRecord,
} from '../../../../../lib/api';

export default function WorkspaceSettingsPage() {
  const { selectedWorkspace, refreshWorkspaces } = useDashboard();
  const [workspace, setWorkspace] = useState<BusinessWorkspaceRecord | null>(null);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [connections, setConnections] = useState<SocialConnectionRecord[]>([]);
  const [metricsByConnection, setMetricsByConnection] = useState<Record<string, SocialMetricRecord[]>>({});
  const [socialLoading, setSocialLoading] = useState(true);
  const [socialError, setSocialError] = useState<string | null>(null);
  const [socialBusy, setSocialBusy] = useState(false);

  useEffect(() => {
    const workspaceId = selectedWorkspace?.id ?? selectedWorkspace?._id;
    let active = true;
    setWorkspace(null);
    setError(null);
    setMessage(null);
    if (!workspaceId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    getBusinessWorkspace(workspaceId)
      .then((result) => {
        if (!active) return;
        setWorkspace(result);
        setName(result.name);
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Workspace could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedWorkspace?.id, selectedWorkspace?._id]);

  useEffect(() => {
    const workspaceId = selectedWorkspace?.id ?? selectedWorkspace?._id;
    let active = true;
    setConnections([]);
    setMetricsByConnection({});
    setSocialError(null);
    if (!workspaceId) {
      setSocialLoading(false);
      return;
    }
    setSocialLoading(true);
    getWorkspaceSocialConnections(workspaceId)
      .then(async (nextConnections) => {
        if (!active) return;
        setConnections(nextConnections);
        let metricRequestFailed = false;
        const results = await Promise.all(nextConnections.map(async (connection) => {
          try {
            return [connection._id, await getSocialConnectionMetrics(workspaceId, connection._id)] as const;
          } catch {
            metricRequestFailed = true;
            return [connection._id, []] as const;
          }
        }));
        if (active) {
          setMetricsByConnection(Object.fromEntries(results));
          if (metricRequestFailed) setSocialError('Saved social metrics could not be loaded. Try refreshing the page.');
        }
      })
      .catch((cause) => {
        if (active) setSocialError(cause instanceof Error ? cause.message : 'Instagram connections could not be loaded.');
      })
      .finally(() => {
        if (active) setSocialLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedWorkspace?.id, selectedWorkspace?._id]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const youtubeResult = params.get('youtube');
    const instagramResult = params.get('instagram');
    if (youtubeResult === 'connected') setMessage('YouTube channel connected.');
    if (instagramResult === 'connected') setMessage('Instagram account connected.');
    if (youtubeResult === 'error' || instagramResult === 'error') {
      const reason = params.get('reason');
      const messages: Record<string, string> = {
        YOUTUBE_CONFIGURATION_MISSING: 'YouTube integration is not configured on the backend.',
        YOUTUBE_CHANNEL_NOT_FOUND: 'This Google account has no accessible YouTube channel.',
        YOUTUBE_CHANNEL_SELECTION_REQUIRED: 'This Google account has multiple channels; connect an account with one accessible channel.',
        YOUTUBE_REFRESH_TOKEN_MISSING: 'Google did not grant offline access. Reconnect and approve the requested access.',
        YOUTUBE_REAUTH_REQUIRED: 'YouTube authorization expired or was revoked. Reconnect the channel.',
        GOOGLE_ACCESS_DENIED: 'Google authorization was cancelled.',
        INVALID_OAUTH_STATE: 'The authorization request expired or was already used. Try connecting again.',
      };
      setSocialError(messages[reason ?? ''] ?? 'The social account could not be connected.');
    }
    if (youtubeResult || instagramResult) {
      params.delete('youtube');
      params.delete('instagram');
      params.delete('reason');
      const query = params.toString();
      window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
    }
  }, []);

  async function connectPlatform(platform: SocialConnectionRecord['platform']) {
    const workspaceId = selectedWorkspace?.id ?? selectedWorkspace?._id;
    if (!workspaceId) return;
    setSocialBusy(true);
    setSocialError(null);
    try {
      const result = platform === 'youtube'
        ? await initiateYouTubeConnection(workspaceId)
        : await initiateInstagramConnection(workspaceId);
      window.location.assign(result.authorizationUrl);
    } catch (cause) {
      setSocialError(cause instanceof Error ? cause.message : `${platform} authorization could not be started.`);
    } finally {
      setSocialBusy(false);
    }
  }

  async function syncConnection(connectionId: string) {
    const workspaceId = selectedWorkspace?.id ?? selectedWorkspace?._id;
    if (!workspaceId) return;
    setSocialBusy(true);
    setSocialError(null);
    try {
      await syncSocialConnection(workspaceId, connectionId);
      setMessage('Social analytics sync completed.');
      setConnections(await getWorkspaceSocialConnections(workspaceId));
      const updatedMetrics = await getSocialConnectionMetrics(workspaceId, connectionId);
      setMetricsByConnection((current) => ({ ...current, [connectionId]: updatedMetrics }));
    } catch (cause) {
      setSocialError(cause instanceof Error ? cause.message : 'Social analytics sync failed.');
    } finally {
      setSocialBusy(false);
    }
  }

  async function disconnectConnection(connectionId: string) {
    const workspaceId = selectedWorkspace?.id ?? selectedWorkspace?._id;
    if (!workspaceId) return;
    setSocialBusy(true);
    setSocialError(null);
    try {
      await disconnectSocialConnection(workspaceId, connectionId);
      setConnections(await getWorkspaceSocialConnections(workspaceId));
      const historicalMetrics = await getSocialConnectionMetrics(workspaceId, connectionId);
      setMetricsByConnection((current) => ({ ...current, [connectionId]: historicalMetrics }));
      setMessage('Social account disconnected. Historical metrics are preserved.');
    } catch (cause) {
      setSocialError(cause instanceof Error ? cause.message : 'Social account could not be disconnected.');
    } finally {
      setSocialBusy(false);
    }
  }

  async function saveWorkspace(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const workspaceId = selectedWorkspace?.id ?? selectedWorkspace?._id;
    if (!workspaceId || !name.trim()) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const updated = await updateBusinessWorkspace(workspaceId, name.trim());
      setWorkspace(updated);
      setName(updated.name);
      setMessage('Workspace updated.');
      await refreshWorkspaces();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Workspace could not be updated.');
    } finally {
      setSaving(false);
    }
  }

  const role = selectedWorkspace?.role;
  const canManage = role === 'OWNER' || role === 'ADMIN';

  return (
    <AuthGuard>
      {loading ? (
        <LoadingState message="Loading workspace settings..." />
      ) : error && !workspace ? (
        <section className="analytics-empty-state">
          <h2>Workspace unavailable</h2>
          <p>{error}</p>
        </section>
      ) : workspace ? (
        <section className="settings-page">
          <div className="panel-heading-row">
            <div>
              <p className="eyebrow">Workspace settings</p>
              <h2>{workspace.name}</h2>
              <p className="muted-copy">Manage the selected business workspace.</p>
              {workspace.createdAt && (
                <p className="muted-copy">Created {new Date(workspace.createdAt).toLocaleString()}</p>
              )}
            </div>
            <span className="audit-status pass">{role}</span>
          </div>
          {message && <p role="status" className="muted-copy">{message}</p>}
          {error && <p role="alert" className="inventory-error">{error}</p>}
          {canManage ? (
            <form className="website-settings-form" onSubmit={saveWorkspace}>
              <label className="settings-field">
                <span>Workspace name</span>
                <input value={name} onChange={(event) => setName(event.target.value)} required maxLength={150} />
              </label>
              <button type="submit" className="primary-button" disabled={saving}>
                {saving ? 'Saving…' : 'Save workspace'}
              </button>
            </form>
          ) : (
            <p className="muted-copy">Your {role} role has read-only workspace access.</p>
          )}
          <div className="settings-page-divider" />
          <div className="panel-heading-row">
            <div>
              <p className="eyebrow">Marketing integrations</p>
              <h3>Social accounts</h3>
              <p className="muted-copy">Connect accounts to this business workspace, independent of its websites.</p>
            </div>
          </div>
          {socialLoading ? (
            <p className="muted-copy">Loading marketing integrations…</p>
          ) : (
            <>
              {socialError && <p className="inventory-error" role="alert">{socialError}</p>}
              {(['instagram', 'youtube'] as const).map((platform) => {
                const platformConnections = connections.filter((connection) => connection.platform === platform);
                const label = platform === 'youtube' ? 'YouTube' : 'Instagram';
                const isConnected = platformConnections.some((connection) => connection.status === 'CONNECTED');
                const hasConnectionRecord = platformConnections.some((connection) => connection.status !== 'DISCONNECTED');
                return (
                  <div key={platform}>
                    <div className="panel-heading-row">
                      <div>
                        <h4>{label}</h4>
                        <p className="muted-copy">
                          {platform === 'youtube'
                            ? 'Connect a Google account with an accessible YouTube channel. Public statistics are separate from private channel Analytics.'
                            : 'Connect a professional Instagram Business or Creator account.'}
                        </p>
                      </div>
                    </div>
                    {platformConnections.map((connection) => {
                      const connectionMetrics = metricsByConnection[connection._id] ?? [];
                      const publicMetrics = connectionMetrics.filter((metric) =>
                        metric.providerMetricIdentifier.startsWith('youtube_data_api.statistics.'),
                      );
                      const analyticsMetrics = connectionMetrics.filter((metric) =>
                        metric.providerMetricIdentifier.startsWith('youtube_analytics.'),
                      );
                      return (
                        <div className="social-integration-card" key={connection._id}>
                          <div className="social-connection">
                            <div className="social-account-identity">
                              {platform === 'youtube' && connection.profileImageUrl && (
                                <img className="social-profile-image" src={connection.profileImageUrl} alt="" />
                              )}
                              <div>
                                <strong>{connection.accountName || connection.username || `${label} account`}</strong>
                                {platform === 'instagram' && connection.username && (
                                  <p className="muted-copy">@{connection.username}</p>
                                )}
                                <p className="muted-copy">
                                  {connection.status === 'CONNECTED'
                                    ? 'Connected'
                                    : connection.status === 'REAUTH_REQUIRED'
                                      ? 'Reauthorization required'
                                      : connection.status === 'DISCONNECTED'
                                        ? 'Disconnected'
                                        : 'Connection error'}
                                </p>
                                {connection.lastSyncedAt && (
                                  <p className="muted-copy">Last successful sync {new Date(connection.lastSyncedAt).toLocaleString()}</p>
                                )}
                                {connection.lastSafeErrorCode && (
                                  <p className="inventory-error">{connection.lastSafeErrorCode}</p>
                                )}
                              </div>
                            </div>
                            {canManage && (
                              <div className="page-screenshot-actions">
                                {connection.status === 'CONNECTED' ? (
                                  <>
                                    <button type="button" className="secondary-button compact" disabled={socialBusy} onClick={() => void syncConnection(connection._id)}>
                                      Sync now
                                    </button>
                                    <button type="button" className="secondary-button compact" disabled={socialBusy} onClick={() => void disconnectConnection(connection._id)}>
                                      Disconnect
                                    </button>
                                  </>
                                ) : connection.status === 'REAUTH_REQUIRED' || connection.status === 'ERROR' ? (
                                  <button type="button" className="primary-button" disabled={socialBusy} onClick={() => void connectPlatform(platform)}>
                                    Reconnect {label}
                                  </button>
                                ) : null}
                              </div>
                            )}
                          </div>
                          {platform === 'youtube' ? (
                            <>
                              <p className="eyebrow">Public channel statistics</p>
                              {publicMetrics.length > 0 ? (
                                <div className="social-metrics">
                                  {publicMetrics.map((metric) => (
                                    <SocialMetricCard key={metric._id} metric={metric} />
                                  ))}
                                </div>
                              ) : (
                                <p className="muted-copy">Public statistics are unavailable or have not been returned.</p>
                              )}
                              <p className="eyebrow social-section-label">Authorised YouTube Analytics · daily</p>
                              {analyticsMetrics.length > 0 ? (
                                <div className="social-metrics">
                                  {analyticsMetrics.map((metric) => (
                                    <SocialMetricCard key={metric._id} metric={metric} />
                                  ))}
                                </div>
                              ) : (
                                <p className="muted-copy">Analytics are unavailable or have not been returned for the current reporting period.</p>
                              )}
                            </>
                          ) : connectionMetrics.length > 0 ? (
                            <div className="social-metrics">
                              {connectionMetrics.map((metric) => (
                                <SocialMetricCard key={metric._id} metric={metric} />
                              ))}
                            </div>
                          ) : (
                            <p className="muted-copy">Metrics are unavailable or have not been returned by Instagram.</p>
                          )}
                        </div>
                      );
                    })}
                    {!isConnected && !hasConnectionRecord && canManage && (
                      <button type="button" className="primary-button" disabled={socialBusy} onClick={() => void connectPlatform(platform)}>
                        {socialBusy ? 'Starting…' : `Connect ${label}`}
                      </button>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </section>
      ) : null}
    </AuthGuard>
  );
}

function SocialMetricCard({ metric }: { metric: SocialMetricRecord }) {
  const labels: Record<string, string> = {
    public_subscriber_count: 'Public subscriber count',
    public_view_count: 'Public total views',
    public_video_count: 'Public video count',
    views: 'Views',
    estimatedMinutesWatched: 'Estimated minutes watched',
    averageViewDuration: 'Average view duration',
    subscribersGained: 'Subscribers gained',
    subscribersLost: 'Subscribers lost',
    likes: 'Likes',
    comments: 'Comments',
    shares: 'Shares',
  };
  const dateRange = metric.granularity === 'current_public_statistic'
    ? `Captured ${new Date(metric.capturedAt).toLocaleDateString()}`
    : metric.periodStart && metric.periodEnd
      ? `${new Date(metric.periodStart).toLocaleDateString()} – ${new Date(metric.periodEnd).toLocaleDateString()}`
      : '';
  return (
    <div className="social-metric">
      <span>{labels[metric.metricName] ?? metric.metricName}</span>
      {dateRange && <small className="muted-copy">{dateRange}</small>}
      <strong>{metric.metricValue.toLocaleString()} {metric.metricUnit ?? ''}</strong>
    </div>
  );
}
