'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AuthGuard } from '../../components/auth-guard';
import { DashboardProvider, useDashboard, type WebsiteRecord } from '../../components/dashboard-context';
import { LoadingState } from '../../components/loading-state';
import { apiRequest } from '../../lib/api';

function WebsiteEntryRedirect() {
  const router = useRouter();
  const {
    websites,
    workspaces,
    selectedWebsite,
    websiteLoading,
    workspaceLoading,
    workspaceError,
    websiteError,
    refreshWebsites,
    refreshWorkspaces,
    setWebsiteId,
  } = useDashboard();
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    const currentParams = new URLSearchParams(window.location.search);
    const instagramResult = currentParams.get('instagram');
    const youtubeResult = currentParams.get('youtube');
    const facebookResult = currentParams.get('facebook');
    const tiktokResult = currentParams.get('tiktok');
    if (instagramResult || youtubeResult || facebookResult || tiktokResult) {
      const callbackParams = new URLSearchParams();
      if (instagramResult) callbackParams.set('instagram', instagramResult);
      if (youtubeResult) callbackParams.set('youtube', youtubeResult);
      if (facebookResult) callbackParams.set('facebook', facebookResult);
      if (tiktokResult) callbackParams.set('tiktok', tiktokResult);
      const workspaceId = currentParams.get('workspaceId');
      if (workspaceId) callbackParams.set('workspaceId', workspaceId);
      const reason = currentParams.get('reason');
      if (reason) callbackParams.set('reason', reason);
      router.replace(`/settings/marketing-integrations?${callbackParams.toString()}`);
      return;
    }
    if (selectedWebsite?._id) {
      router.replace(`/websites/${selectedWebsite._id}/overview`);
    }
  }, [router, selectedWebsite?._id]);

  const createWebsite = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (creating) return;

    const formData = new FormData(event.currentTarget);
    const name = String(formData.get('name') ?? '').trim();
    const url = String(formData.get('url') ?? '').trim();
    const timezone = String(formData.get('timezone') ?? '').trim();
    const workspaceId = String(formData.get('workspaceId') ?? '').trim();

    if (!name) {
      setCreateError('Website name is required.');
      return;
    }

    setCreating(true);
    setCreateError(null);
    try {
      const website = await apiRequest<WebsiteRecord>('/websites', {
        method: 'POST',
        body: JSON.stringify({
          name,
          url,
          timezone,
          ...(workspaceId ? { workspaceId } : {}),
          ...(workspaces.length === 0 ? { allowPersonalWorkspace: true } : {}),
        }),
      });
      if (website?._id) {
        setWebsiteId(website._id);
      } else {
        await refreshWebsites();
      }
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : 'Unable to add website.');
    } finally {
      setCreating(false);
    }
  };

  if (websiteLoading || workspaceLoading) {
    return <LoadingState message="Loading your websites..." />;
  }

  if (workspaceError) {
    return (
      <section className="analytics-empty-state">
        <p className="eyebrow">Workspace</p>
        <h2>Couldn&apos;t load business workspaces</h2>
        <p>{workspaceError}</p>
        <button type="button" className="secondary-button" onClick={() => void refreshWorkspaces()}>
          Try again
        </button>
      </section>
    );
  }

  if (websiteError) {
    return (
      <section className="analytics-empty-state">
        <p className="eyebrow">Workspace</p>
        <h2>Couldn&apos;t load your websites</h2>
        <p>{websiteError}</p>
        <button type="button" className="secondary-button" onClick={() => void refreshWebsites()}>
          Try again
        </button>
      </section>
    );
  }

  if (!websites.length) {
    return (
      <section className="analytics-empty-state">
        <p className="eyebrow">Workspace</p>
        <h2>No websites connected</h2>
        <p>Add your first website to start collecting analytics.</p>
        {createError && <p role="alert">{createError}</p>}
        <form className="website-settings-form" onSubmit={createWebsite}>
          <label className="settings-field">
            <span>Website name</span>
            <input name="name" required placeholder="Acme Studio" />
          </label>
          <label className="settings-field">
            <span>Website URL</span>
            <input name="url" type="url" required placeholder="https://example.com" />
          </label>
          <label className="settings-field">
            <span>Timezone</span>
            <input name="timezone" defaultValue="UTC" required />
          </label>
          {workspaces.length > 0 && (
            <label className="settings-field">
              <span>Business workspace</span>
              <select name="workspaceId" required>
                {workspaces.map((workspace) => (
                  <option key={workspace.id ?? workspace._id} value={workspace.id ?? workspace._id}>
                    {workspace.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {workspaces.length === 0 && (
            <p role="alert" className="inventory-error">
              No workspaces are available. Your first website will create a personal workspace.
            </p>
          )}
          <button type="submit" className="primary-button" disabled={creating}>
            {creating ? 'Adding website...' : 'Add website'}
          </button>
        </form>
      </section>
    );
  }

  return <LoadingState message="Opening your website workspace..." />;
}

export default function WebsitesRootPage() {
  return (
    <AuthGuard>
      <DashboardProvider>
        <WebsiteEntryRedirect />
      </DashboardProvider>
    </AuthGuard>
  );
}
