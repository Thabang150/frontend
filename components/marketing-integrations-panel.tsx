'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { LoadingState } from './loading-state';
import { useDashboard } from './dashboard-context';
import {
  disconnectSocialConnection,
  getWorkspaceSocialConnections,
  initiateFacebookConnection,
  initiateInstagramConnection,
  initiateLinkedInConnection,
  initiateTikTokConnection,
  initiateYouTubeConnection,
  syncSocialConnection,
  getLinkedInConnectionOrganizations,
  type LinkedInOrganizationRecord,
  type SocialConnectionRecord,
} from '../lib/api';

const providers = [
  {
    id: 'instagram',
    label: 'Instagram',
    description: 'Connect a professional Instagram Business or Creator account to view available account and media insights.',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    description: 'Connect a Google account with an accessible YouTube channel to view public statistics and authorised channel Analytics.',
  },
  {
    id: 'facebook',
    label: 'Facebook Pages',
    description: 'Connect Facebook Pages where your account has the ANALYZE task to view available Page Insights.',
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    description: 'Connect a TikTok account to view authorized profile statistics and recent public video counters.',
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    description: 'Connect your member profile. By clicking Connect LinkedIn, you consent to TMTR20 storing your LinkedIn name and profile photo when returned. Organization pages and analytics appear only when LinkedIn has approved the required Community Management permissions.',
  },
] as const;

function connectionStatusLabel(status: SocialConnectionRecord['status']) {
  switch (status) {
    case 'CONNECTED':
      return 'Connected';
    case 'REAUTH_REQUIRED':
      return 'Reauthorization required';
    case 'DISCONNECTED':
      return 'Disconnected';
    default:
      return 'Connection error';
  }
}

export function MarketingIntegrationsPanel() {
  const {
    selectedWorkspace,
    workspaces,
    workspaceLoading,
    workspaceError,
    refreshWorkspaces,
    setWorkspaceId,
  } = useDashboard();
  const workspaceId = selectedWorkspace?.id ?? selectedWorkspace?._id ?? null;
  const workspaceIdRef = useRef(workspaceId);
  workspaceIdRef.current = workspaceId;
  const [loadedWorkspaceId, setLoadedWorkspaceId] = useState<string | null>(null);
  const [connections, setConnections] = useState<SocialConnectionRecord[]>([]);
  const [linkedinOrganizations, setLinkedinOrganizations] = useState<Record<string, LinkedInOrganizationRecord[]>>({});
  const [linkedinOrganizationErrors, setLinkedinOrganizationErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [callbackWorkspaceId, setCallbackWorkspaceId] = useState<string | null>(null);
  const canManage = selectedWorkspace?.role === 'OWNER' || selectedWorkspace?.role === 'ADMIN';

  useEffect(() => {
    if (!callbackWorkspaceId) return;
    const callbackWorkspace = workspaces.find((workspace) =>
      (workspace.id ?? workspace._id) === callbackWorkspaceId,
    );
    if (callbackWorkspace) {
      if (workspaceId !== callbackWorkspaceId) setWorkspaceId(callbackWorkspaceId);
      setCallbackWorkspaceId(null);
      return;
    }
    if (!workspaceLoading && !workspaceError && workspaces.length > 0) {
      setError('The social account connected successfully, but its workspace is not available to this account.');
      setCallbackWorkspaceId(null);
    }
  }, [callbackWorkspaceId, setWorkspaceId, workspaceError, workspaceId, workspaceLoading, workspaces]);

  useEffect(() => {
    let active = true;
    setConnections([]);
    setLinkedinOrganizations({});
    setLinkedinOrganizationErrors({});
    setLoadedWorkspaceId(null);
    setError(null);
    setBusyAction(null);
    if (!workspaceId) {
      setLoading(false);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    getWorkspaceSocialConnections(workspaceId)
      .then(async (nextConnections) => {
        if (!active) return;
        setConnections(nextConnections);
        setLoadedWorkspaceId(workspaceId);
        const organizationResults = await Promise.all(nextConnections
          .filter((connection) => connection.platform === 'linkedin')
          .map(async (connection) => {
            try {
              return {
                connectionId: connection._id,
                organizations: await getLinkedInConnectionOrganizations(workspaceId, connection._id),
                error: null,
              };
            } catch (cause) {
              return {
                connectionId: connection._id,
                organizations: [] as LinkedInOrganizationRecord[],
                error: cause instanceof Error ? cause.message : 'LinkedIn organization pages could not be retrieved.',
              };
            }
          }));
        if (!active) return;
        setLinkedinOrganizations(Object.fromEntries(
          organizationResults.map((result) => [result.connectionId, result.organizations]),
        ));
        setLinkedinOrganizationErrors(Object.fromEntries(
          organizationResults.filter((result) => result.error).map((result) => [result.connectionId, result.error!]),
        ));
      })
      .catch((cause) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'Marketing integrations could not be loaded.');
          setLoadedWorkspaceId(workspaceId);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [workspaceId]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const instagram = params.get('instagram');
    const youtube = params.get('youtube');
    const facebook = params.get('facebook');
    const tiktok = params.get('tiktok');
    const linkedin = params.get('linkedin');
    if (instagram === 'connected') setNotice('Instagram connected successfully.');
    if (youtube === 'connected') {
      setNotice('YouTube channel connected successfully.');
      const callbackWorkspace = params.get('workspaceId');
      if (callbackWorkspace) setCallbackWorkspaceId(callbackWorkspace);
    }
    if (facebook === 'connected') {
      setNotice('Facebook Pages connected successfully. Eligible Pages are listed below.');
      const callbackWorkspace = params.get('workspaceId');
      if (callbackWorkspace) setCallbackWorkspaceId(callbackWorkspace);
    }
    if (tiktok === 'connected') {
      setNotice('TikTok account connected successfully. Its first sync is complete or available below.');
      const callbackWorkspace = params.get('workspaceId');
      if (callbackWorkspace) setCallbackWorkspaceId(callbackWorkspace);
    }
    if (linkedin === 'connected') {
      setNotice('LinkedIn member connected. Run Sync now to retrieve the data available to this app.');
      const callbackWorkspace = params.get('workspaceId');
      if (callbackWorkspace) setCallbackWorkspaceId(callbackWorkspace);
    }
    if (
      instagram === 'error' || youtube === 'error' || facebook === 'error' ||
      tiktok === 'error' || linkedin === 'error'
    ) {
      const reason = params.get('reason');
      const messages: Record<string, string> = {
        YOUTUBE_CONFIGURATION_MISSING: 'YouTube is not configured on the backend. Contact your workspace administrator.',
        YOUTUBE_CHANNEL_NOT_FOUND: 'This Google account does not have an accessible YouTube channel.',
        YOUTUBE_CHANNEL_SELECTION_REQUIRED: 'This Google account has multiple accessible channels; connect an account with one channel.',
        YOUTUBE_REFRESH_TOKEN_MISSING: 'Google did not grant offline access. Reconnect and approve the requested access.',
        YOUTUBE_REAUTH_REQUIRED: 'YouTube authorization expired or was revoked. Reconnect the channel.',
        YOUTUBE_NETWORK_ERROR: 'The backend could not reach Google. Try connecting again shortly.',
        YOUTUBE_TOKEN_REQUEST_FAILED: 'Google rejected the token exchange. Check the OAuth client and callback configuration.',
        YOUTUBE_API_ERROR: 'YouTube could not complete the connection. Ask an administrator to check the YouTube callback stage in backend logs.',
        GOOGLE_ACCESS_DENIED: 'Google authorization was cancelled.',
        INVALID_OAUTH_STATE: 'The authorization request expired or was already used. Try connecting again.',
        FACEBOOK_CONFIGURATION_MISSING: 'Facebook is not configured on the backend. Contact your administrator.',
        FACEBOOK_AUTHORIZATION_FAILED: 'Facebook authorization was cancelled or could not be completed.',
        FACEBOOK_REQUIRED_PERMISSIONS_MISSING: 'Grant pages_show_list, pages_read_engagement and read_insights to continue.',
        FACEBOOK_NO_ANALYZABLE_PAGES: 'No Facebook Page with the required ANALYZE task is available to this account.',
        FACEBOOK_CONNECTION_PERSIST_FAILED: 'Facebook Pages were found, but the connection could not be saved. Ask an administrator to check backend logs.',
        FACEBOOK_PAGE_VALIDATION_FAILED: 'Facebook could not verify access to the available Pages. Confirm the Page task and try connecting again.',
        FACEBOOK_REAUTH_REQUIRED: 'Facebook authorization expired or was revoked. Reconnect Facebook Pages.',
        FACEBOOK_PERMISSION_DENIED: 'Facebook did not grant the permissions required to read Page Insights.',
        FACEBOOK_NETWORK_ERROR: 'The backend could not reach Facebook. Try connecting again shortly.',
        TIKTOK_CONFIGURATION_MISSING: 'TikTok is not configured on the backend. Contact your workspace administrator.',
        TIKTOK_AUTHORIZATION_FAILED: 'TikTok authorization was cancelled or could not be completed.',
        TIKTOK_REQUIRED_SCOPE_MISSING: 'TikTok basic profile access is required to identify the account.',
        TIKTOK_ACCOUNT_IDENTITY_MISMATCH: 'TikTok could not verify the account returned during authorization.',
        TIKTOK_TOKEN_REQUEST_FAILED: 'TikTok rejected the token exchange. Check the client key and callback configuration.',
        TIKTOK_TOKEN_RESPONSE_INVALID: 'TikTok returned an incomplete token response. Ask an administrator to check backend logs.',
        TIKTOK_REAUTH_REQUIRED: 'TikTok authorization expired or was revoked. Reconnect the account.',
        TIKTOK_SCOPE_NOT_AUTHORIZED: 'TikTok did not grant a permission required for this data.',
        TIKTOK_NETWORK_ERROR: 'The backend could not reach TikTok. Try connecting again shortly.',
        LINKEDIN_CONFIGURATION_MISSING: 'LinkedIn is not configured on the backend. Contact your workspace administrator.',
        LINKEDIN_AUTHORIZATION_FAILED: 'LinkedIn authorization was cancelled or could not be completed.',
        LINKEDIN_PROFILE_REQUEST_FAILED: 'LinkedIn did not return the member profile required to identify this account.',
        LINKEDIN_PROFILE_RESPONSE_INVALID: 'LinkedIn returned an incomplete member profile.',
        LINKEDIN_ACCOUNT_IDENTITY_MISMATCH: 'LinkedIn returned a different member identity. Reconnect the intended account.',
        LINKEDIN_PERMISSION_DENIED: 'LinkedIn did not grant this app access to the requested capability. Confirm Community Management API approval and reconnect.',
        LINKEDIN_REAUTH_REQUIRED: 'LinkedIn authorization expired or was revoked. Reconnect the account.',
        LINKEDIN_API_VERSION_MISSING: 'LinkedIn Marketing API version is not configured on the backend.',
        LINKEDIN_RATE_LIMITED: 'LinkedIn rate limits prevented this request. Try syncing again later.',
        LINKEDIN_NETWORK_ERROR: 'The backend could not reach LinkedIn. Try connecting again shortly.',
        LINKEDIN_TOKEN_REQUEST_FAILED: 'LinkedIn rejected the token exchange. Check the OAuth client and callback configuration.',
      };
      setError(messages[reason ?? ''] ?? 'The social account could not be connected.');
      if (facebook === 'error') {
        const callbackWorkspace = params.get('workspaceId');
        if (callbackWorkspace) setCallbackWorkspaceId(callbackWorkspace);
      }
      if (tiktok === 'error') {
        const callbackWorkspace = params.get('workspaceId');
        if (callbackWorkspace) setCallbackWorkspaceId(callbackWorkspace);
      }
      if (linkedin === 'error') {
        const callbackWorkspace = params.get('workspaceId');
        if (callbackWorkspace) setCallbackWorkspaceId(callbackWorkspace);
      }
    }
    if (instagram || youtube || facebook || tiktok || linkedin) {
      params.delete('instagram');
      params.delete('youtube');
      params.delete('facebook');
      params.delete('tiktok');
      params.delete('linkedin');
      params.delete('reason');
      params.delete('workspaceId');
      const query = params.toString();
      window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
    }
  }, []);

  async function reloadConnections(forWorkspace: string): Promise<SocialConnectionRecord[] | null> {
    const nextConnections = await getWorkspaceSocialConnections(forWorkspace);
    if (workspaceIdRef.current === forWorkspace) {
      setConnections(nextConnections);
      setLoadedWorkspaceId(forWorkspace);
      const organizationResults = await Promise.all(nextConnections
        .filter((connection) => connection.platform === 'linkedin')
        .map(async (connection) => {
          try {
            return {
              connectionId: connection._id,
              organizations: await getLinkedInConnectionOrganizations(forWorkspace, connection._id),
              error: null,
            };
          } catch (cause) {
            return {
              connectionId: connection._id,
              organizations: [] as LinkedInOrganizationRecord[],
              error: cause instanceof Error ? cause.message : 'LinkedIn organization pages could not be retrieved.',
            };
          }
        }));
      if (workspaceIdRef.current === forWorkspace) {
        setLinkedinOrganizations(Object.fromEntries(
          organizationResults.map((result) => [result.connectionId, result.organizations]),
        ));
        setLinkedinOrganizationErrors(Object.fromEntries(
          organizationResults.filter((result) => result.error).map((result) => [result.connectionId, result.error!]),
        ));
      }
      return nextConnections;
    }
    return null;
  }

  async function connect(provider: typeof providers[number]) {
    if (!workspaceId || !canManage) return;
    const actionKey = `${workspaceId}:${provider.id}:connect`;
    setBusyAction(actionKey);
    setError(null);
    setNotice(null);
    try {
      const result = provider.id === 'youtube'
        ? await initiateYouTubeConnection(workspaceId)
        : provider.id === 'facebook'
          ? await initiateFacebookConnection(workspaceId)
          : provider.id === 'tiktok'
            ? await initiateTikTokConnection(workspaceId)
            : provider.id === 'linkedin'
              ? await initiateLinkedInConnection(workspaceId)
            : await initiateInstagramConnection(workspaceId);
      if (workspaceIdRef.current === workspaceId) window.location.assign(result.authorizationUrl);
    } catch (cause) {
      if (workspaceIdRef.current === workspaceId) {
        setError(cause instanceof Error ? cause.message : `${provider.label} authorization could not be started.`);
      }
    } finally {
      if (workspaceIdRef.current === workspaceId) setBusyAction(null);
    }
  }

  async function sync(connection: SocialConnectionRecord, providerLabel: string) {
    if (!workspaceId || !canManage) return;
    const actionKey = `${workspaceId}:${connection._id}:sync`;
    setBusyAction(actionKey);
    setError(null);
    setNotice(null);
    try {
      await syncSocialConnection(workspaceId, connection._id);
      const refreshedConnections = await reloadConnections(workspaceId);
      if (workspaceIdRef.current === workspaceId) {
        const updated = refreshedConnections?.find((item) => item._id === connection._id);
        setNotice(updated?.lastSafeErrorCode
          ? `${providerLabel} sync finished with unavailable data (${updated.lastSafeErrorCode}).`
          : `${providerLabel} synchronisation completed.`);
      }
    } catch (cause) {
      if (workspaceIdRef.current === workspaceId) {
        setError(cause instanceof Error ? cause.message : `${providerLabel} synchronisation failed.`);
      }
    } finally {
      if (workspaceIdRef.current === workspaceId) setBusyAction(null);
    }
  }

  async function disconnect(connection: SocialConnectionRecord, providerLabel: string) {
    if (!workspaceId || !canManage) return;
    const actionKey = `${workspaceId}:${connection._id}:disconnect`;
    setBusyAction(actionKey);
    setError(null);
    setNotice(null);
    try {
      await disconnectSocialConnection(workspaceId, connection._id);
      await reloadConnections(workspaceId);
      if (workspaceIdRef.current === workspaceId) {
        setNotice(providerLabel === 'LinkedIn'
          ? 'LinkedIn disconnected. Its stored profile details, organization records and metric snapshots have been deleted.'
          : `${providerLabel} disconnected. Historical metrics remain available on the Marketing dashboard.`);
      }
    } catch (cause) {
      if (workspaceIdRef.current === workspaceId) {
        setError(cause instanceof Error ? cause.message : `${providerLabel} could not be disconnected.`);
      }
    } finally {
      if (workspaceIdRef.current === workspaceId) setBusyAction(null);
    }
  }

  if (workspaceLoading || loading || (workspaceId && loadedWorkspaceId !== workspaceId)) {
    return <LoadingState message="Loading workspace marketing integrations..." />;
  }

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
        <p>Select a workspace from the sidebar before managing marketing integrations.</p>
      </section>
    );
  }

  return (
    <section className="marketing-page">
      <div className="marketing-page-heading">
        <div>
          <p className="eyebrow">Settings · {selectedWorkspace.name}</p>
          <h2>Marketing Integrations</h2>
          <p className="muted-copy">Connect social accounts to this business workspace. Connections are shared across its websites.</p>
        </div>
        <Link className="secondary-button" href="/marketing">View Marketing dashboard</Link>
      </div>

      {notice && <p className="marketing-notice" role="status">{notice}</p>}
      {error && <p className="inventory-error" role="alert">{error}</p>}
      {!canManage && (
        <p className="muted-copy">Your {selectedWorkspace.role} role can view connection status. An OWNER or ADMIN must connect, sync, or disconnect accounts.</p>
      )}

      <div className="marketing-provider-list">
        {providers.map((provider) => {
          const providerConnections = connections.filter((connection) => connection.platform === provider.id);
          const canAddConnection = provider.id === 'tiktok' ||
            !providerConnections.some((connection) =>
              connection.status === 'REAUTH_REQUIRED' || connection.status === 'ERROR',
            ) ||
            providerConnections.some((connection) => connection.status === 'CONNECTED');
          const connectKey = `${workspaceId}:${provider.id}:connect`;
          const isConnecting = busyAction === connectKey;

          return (
            <section className="marketing-provider" key={provider.id} aria-labelledby={`${provider.id}-heading`}>
              <div className="marketing-provider-heading">
                <div>
                  <h3 id={`${provider.id}-heading`}>{provider.label}</h3>
                  <p className="muted-copy">{provider.description}</p>
                </div>
                {canManage && canAddConnection && (
                  <button
                    className={providerConnections.some((connection) => connection.status === 'CONNECTED') ? 'secondary-button' : 'primary-button'}
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => void connect(provider)}
                  >
                    {isConnecting
                      ? 'Starting…'
                      : providerConnections.some((connection) => connection.status === 'CONNECTED')
                        ? provider.id === 'facebook' ? 'Refresh Facebook Pages access' : `Connect another ${provider.label} account`
                        : `Connect ${provider.label}`}
                  </button>
                )}
              </div>

              {error && providerConnections.length === 0 && (
                <p className="muted-copy">Connection status could not be confirmed.</p>
              )}
              {providerConnections.map((connection) => {
                const actionPrefix = `${workspaceId}:${connection._id}:`;
                const isSyncing = busyAction === `${actionPrefix}sync`;
                const isDisconnecting = busyAction === `${actionPrefix}disconnect`;
                const isReconnecting = busyAction === `${workspaceId}:${provider.id}:connect`;
                return (
                  <article className="marketing-connection" key={connection._id}>
                    <div className="marketing-connection-identity">
                      {connection.profileImageUrl ? (
                        <img src={connection.profileImageUrl} alt="" className="marketing-profile-image" />
                      ) : (
                        <span className="marketing-profile-placeholder" aria-hidden="true">
                          {provider.label.slice(0, 1)}
                        </span>
                      )}
                      <div>
                        <strong>{connection.accountName || connection.username || `${provider.label} account`}</strong>
                        {connection.username && <span className="muted-copy">@{connection.username}</span>}
                        {connection.isVerified && <span className="muted-copy">Verified</span>}
                        {provider.id === 'tiktok' && connection.bioDescription && (
                          <span className="muted-copy">{connection.bioDescription}</span>
                        )}
                        {provider.id === 'tiktok' && connection.profileDeepLink && (
                          <a className="muted-copy" href={connection.profileDeepLink} target="_blank" rel="noreferrer">
                            View TikTok profile
                          </a>
                        )}
                        {provider.id === 'linkedin' && (
                          <span className="muted-copy">Authorised LinkedIn member profile</span>
                        )}
                        {connection.accountCategory && <span className="muted-copy">{connection.accountCategory}</span>}
                        <span className={`marketing-status marketing-status-${connection.status.toLowerCase()}`}>
                          {connectionStatusLabel(connection.status)}
                        </span>
                      </div>
                    </div>
                    <div className="marketing-connection-details">
                      {(provider.id === 'tiktok' || provider.id === 'linkedin') && connection.grantedPermissions.length > 0 && (
                        <span>Granted permissions: {connection.grantedPermissions.join(', ')}</span>
                      )}
                      {provider.id === 'linkedin' && (
                        <>
                          {connection.grantedPermissions.includes('rw_organization_admin') ? (
                            <>
                              <span>Organization reporting permission is available for admin-managed pages.</span>
                              <span className="marketing-data-note">
                                Each sync refreshes up to five company pages to respect LinkedIn API limits; later pages rotate into subsequent syncs.
                              </span>
                            </>
                          ) : (
                            <span>Organization discovery and page analytics require approved Community Management API access and the rw_organization_admin permission.</span>
                          )}
                          {connection.lastSafeErrorCode === 'LINKEDIN_ORGANIZATION_DISCOVERY_LIMIT' && (
                            <span className="marketing-safe-error">
                              LinkedIn returned more than 1,000 organization access records; discovery stopped at the API request safety limit.
                            </span>
                          )}
                          {(linkedinOrganizations[connection._id] ?? []).some((organization) =>
                            organization.name.startsWith('LinkedIn organization '),
                          ) && (
                            <span className="marketing-data-note">
                              Some company names were unavailable. To respect LinkedIn Development-tier request limits, names are looked up for at most 25 pages per callback; pages without a returned name are listed by ID.
                            </span>
                          )}
                          {connection.status === 'CONNECTED' && (
                            <span>
                              Disconnecting LinkedIn deletes its locally stored profile details, organization records and metric snapshots.
                              {' '}<Link href="/privacy-policy">Privacy details</Link>
                            </span>
                          )}
                          {connection.grantedPermissions.includes('r_member_profileAnalytics') || connection.grantedPermissions.includes('r_member_postAnalytics')
                            ? <span>Member analytics capabilities are available for the permissions LinkedIn granted.</span>
                            : <span>Member follower and post analytics require Community Management approval and the corresponding member analytics permissions.</span>}
                          {linkedinOrganizationErrors[connection._id] && (
                            <span className="marketing-safe-error">Organization pages could not be loaded: {linkedinOrganizationErrors[connection._id]}</span>
                          )}
                          {(linkedinOrganizations[connection._id] ?? []).map((organization) => (
                            <span key={organization._id}>
                              {organization.name}
                              {organization.vanityName ? ` · linkedin.com/company/${organization.vanityName}` : ''}
                              {organization.isAccessible ? ' · access granted' : ' · access no longer available'}
                              {organization.lastSyncedAt ? ` · last sync ${new Date(organization.lastSyncedAt).toLocaleString()}` : ''}
                            </span>
                          ))}
                          {linkedinOrganizations[connection._id]?.length === 0 &&
                            connection.grantedPermissions.includes('rw_organization_admin') &&
                            <span>No administered company pages were returned by LinkedIn.</span>}
                        </>
                      )}
                      {connection.lastSyncedAt
                        ? <span>Last successful sync {new Date(connection.lastSyncedAt).toLocaleString()}</span>
                        : <span>{connection.status === 'CONNECTED'
                          ? connection.lastSafeErrorCode
                            ? 'Initial sync is incomplete; some data may be unavailable.'
                            : 'Connected; initial sync has not completed.'
                          : 'No successful sync recorded.'}</span>}
                      {connection.lastSafeErrorCode && (
                        <span className="marketing-safe-error">Status: {connection.lastSafeErrorCode}</span>
                      )}
                    </div>
                    {canManage && (
                      <div className="marketing-connection-actions">
                        {connection.status === 'CONNECTED' ? (
                          <button
                            className="secondary-button compact"
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() => void sync(connection, provider.label)}
                          >
                            {isSyncing ? 'Syncing…' : 'Sync now'}
                          </button>
                        ) : connection.status === 'REAUTH_REQUIRED' || connection.status === 'ERROR' ? (
                          <button
                            className="secondary-button compact"
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() => void connect(provider)}
                          >
                            {isReconnecting ? 'Starting…' : `Reconnect ${provider.label}`}
                          </button>
                        ) : null}
                        {connection.status !== 'DISCONNECTED' && (
                          <button
                            className="secondary-button compact"
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() => void disconnect(connection, provider.label)}
                          >
                            {isDisconnecting ? 'Disconnecting…' : 'Disconnect'}
                          </button>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}

              {providerConnections.length === 0 && (
                <p className="marketing-provider-empty">No {provider.label} account is connected to this workspace.</p>
              )}
            </section>
          );
        })}
      </div>
    </section>
  );
}
