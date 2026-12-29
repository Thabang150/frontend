'use client';

import { useEffect, useState } from 'react';
import { AuthGuard } from '../../../../../components/auth-guard';
import { LoadingState } from '../../../../../components/loading-state';
import { useDashboard } from '../../../../../components/dashboard-context';
import {
  getBusinessWorkspace,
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
        </section>
      ) : null}
    </AuthGuard>
  );
}
