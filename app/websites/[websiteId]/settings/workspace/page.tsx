'use client';

import { useEffect, useState } from 'react';
import { AuthGuard } from '../../../../../components/auth-guard';
import { LoadingState } from '../../../../../components/loading-state';
import { useDashboard } from '../../../../../components/dashboard-context';
import {
  disconnectInstagramConnection,
  getBusinessWorkspace,
  getInstagramConnectionMetrics,
  getWorkspaceSocialConnections,
  initiateInstagramConnection,
  syncInstagramConnection,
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
  const [metrics, setMetrics] = useState<SocialMetricRecord[]>([]);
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
    setMetrics([]);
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
        const connected = nextConnections.find((connection) =>
          connection.status === 'CONNECTED' || connection.status === 'REAUTH_REQUIRED',
        );
        if (connected) {
          try {
            setMetrics(await getInstagramConnectionMetrics(workspaceId, connected._id));
          } catch {
            if (active) setMetrics([]);
          }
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

  async function connectInstagram() {
    const workspaceId = selectedWorkspace?.id ?? selectedWorkspace?._id;
    if (!workspaceId) return;
    setSocialBusy(true);
    setSocialError(null);
    try {
      const result = await initiateInstagramConnection(workspaceId);
      window.location.assign(result.authorizationUrl);
    } catch (cause) {
      setSocialError(cause instanceof Error ? cause.message : 'Instagram authorization could not be started.');
    } finally {
      setSocialBusy(false);
    }
  }

  async function syncInstagram(connectionId: string) {
    const workspaceId = selectedWorkspace?.id ?? selectedWorkspace?._id;
    if (!workspaceId) return;
    setSocialBusy(true);
    setSocialError(null);
    try {
      await syncInstagramConnection(workspaceId, connectionId);
      setMessage('Instagram sync completed.');
      setConnections(await getWorkspaceSocialConnections(workspaceId));
      setMetrics(await getInstagramConnectionMetrics(workspaceId, connectionId));
    } catch (cause) {
      setSocialError(cause instanceof Error ? cause.message : 'Instagram sync failed.');
    } finally {
      setSocialBusy(false);
    }
  }

  async function disconnectInstagram(connectionId: string) {
    const workspaceId = selectedWorkspace?.id ?? selectedWorkspace?._id;
    if (!workspaceId) return;
    setSocialBusy(true);
    setSocialError(null);
    try {
      await disconnectInstagramConnection(workspaceId, connectionId);
      setConnections((current) => current.filter((connection) => connection._id !== connectionId));
      setMetrics([]);
      setMessage('Instagram disconnected. Historical metrics are preserved.');
    } catch (cause) {
      setSocialError(cause instanceof Error ? cause.message : 'Instagram could not be disconnected.');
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
              <h3>Instagram</h3>
              <p className="muted-copy">Connect a professional Instagram Business or Creator account.</p>
            </div>
          </div>
          {socialLoading ? (
            <p className="muted-copy">Loading Instagram connection…</p>
          ) : socialError ? (
            <p className="inventory-error" role="alert">{socialError}</p>
          ) : connections.length === 0 ? (
            <div>
              <p className="muted-copy">No Instagram account is connected to this workspace.</p>
              {canManage && (
                <button type="button" className="primary-button" disabled={socialBusy} onClick={() => void connectInstagram()}>
                  {socialBusy ? 'Starting…' : 'Connect Instagram'}
                </button>
              )}
            </div>
          ) : (
            connections.map((connection) => (
              <div className="social-connection" key={connection._id}>
                <div>
                  <strong>{connection.accountName || connection.username || 'Instagram account'}</strong>
                  {connection.username && <p className="muted-copy">@{connection.username}</p>}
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
                    <p className="muted-copy">Last synced {new Date(connection.lastSyncedAt).toLocaleString()}</p>
                  )}
                  {connection.lastSafeErrorCode && (
                    <p className="inventory-error">{connection.lastSafeErrorCode}</p>
                  )}
                </div>
                {canManage && connection.status !== 'DISCONNECTED' && (
                  <div className="page-screenshot-actions">
                    <button type="button" className="secondary-button compact" disabled={socialBusy} onClick={() => void syncInstagram(connection._id)}>
                      Sync now
                    </button>
                    <button type="button" className="secondary-button compact" disabled={socialBusy} onClick={() => void disconnectInstagram(connection._id)}>
                      Disconnect
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
          {metrics.length > 0 && (
            <div className="social-metrics">
              {metrics.map((metric) => (
                <div className="social-metric" key={`${metric.scope}-${metric.scopeId}-${metric.metricName}-${metric.capturedAt}`}>
                  <span>{metric.metricName}</span>
                  <strong>{metric.metricValue.toLocaleString()} {metric.metricUnit ?? ''}</strong>
                </div>
              ))}
            </div>
          )}
          {connections.length > 0 && metrics.length === 0 && (
            <p className="muted-copy">Metrics are unavailable or have not been returned by Instagram yet.</p>
          )}
        </section>
      ) : null}
    </AuthGuard>
  );
}
