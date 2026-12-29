'use client';

import { useEffect, useState } from 'react';
import { AuthGuard } from '../../../../../../components/auth-guard';
import { LoadingState } from '../../../../../../components/loading-state';
import { useDashboard } from '../../../../../../components/dashboard-context';
import {
  changeWorkspaceMemberRole,
  getWorkspaceMembers,
  inviteWorkspaceMember,
  removeWorkspaceMember,
  reissueWorkspaceInvitation,
  revokeWorkspaceInvitation,
  type WorkspaceInvitationRecord,
  type WorkspaceMemberRecord,
} from '../../../../../../lib/api';

export default function WorkspaceMembersPage() {
  const { selectedWorkspace } = useDashboard();
  const [members, setMembers] = useState<WorkspaceMemberRecord[]>([]);
  const [invitations, setInvitations] = useState<WorkspaceInvitationRecord[]>([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'ADMIN' | 'MEMBER' | 'VIEWER'>('MEMBER');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const workspaceId = selectedWorkspace?.id ?? selectedWorkspace?._id;
  const canManage = selectedWorkspace?.role === 'OWNER' || selectedWorkspace?.role === 'ADMIN';

  useEffect(() => {
    if (!workspaceId) {
      setMembers([]);
      setInvitations([]);
      setLoading(false);
      return;
    }
    let active = true;
    setMembers([]);
    setInvitations([]);
    setError(null);
    setMessage(null);
    setLoading(true);
    getWorkspaceMembers(workspaceId)
      .then((result) => {
        if (!active) return;
        setMembers(result.members);
        setInvitations(result.invitations);
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Workspace members could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [workspaceId]);

  async function invite(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!workspaceId || !canManage) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const invitation = await inviteWorkspaceMember(workspaceId, email.trim(), role);
      setInvitations((current) => [invitation, ...current]);
      setEmail('');
      setMessage(invitation.emailDelivered
        ? 'Invitation sent.'
        : 'Invitation created, but email delivery is unavailable.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Invitation could not be created.');
    } finally {
      setBusy(false);
    }
  }

  async function revoke(invitationId: string) {
    if (!workspaceId) return;
    setBusy(true);
    setError(null);
    try {
      await revokeWorkspaceInvitation(workspaceId, invitationId);
      setInvitations((current) => current.filter((invitation) => invitation.id !== invitationId));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Invitation could not be revoked.');
    } finally {
      setBusy(false);
    }

  }

  async function reissue(invitationId: string) {
    if (!workspaceId) return;
    setBusy(true);
    setError(null);
    try {
      const invitation = await reissueWorkspaceInvitation(workspaceId, invitationId);
      setInvitations((current) => current.map((item) =>
        item.id === invitation.id ? invitation : item,
      ));
      setMessage(invitation.emailDelivered
        ? 'Invitation reissued and sent.'
        : 'Invitation reissued, but email delivery is unavailable.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Invitation could not be reissued.');
    } finally {
      setBusy(false);
    }
  }

  async function changeRole(member: WorkspaceMemberRecord, nextRole: 'ADMIN' | 'MEMBER' | 'VIEWER') {
    if (!workspaceId) return;
    setBusy(true);
    setError(null);
    try {
      await changeWorkspaceMemberRole(workspaceId, member.id, nextRole);
      setMembers((current) => current.map((item) =>
        item.id === member.id ? { ...item, role: nextRole } : item,
      ));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Member role could not be changed.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(member: WorkspaceMemberRecord) {
    if (!workspaceId) return;
    setBusy(true);
    setError(null);
    try {
      await removeWorkspaceMember(workspaceId, member.id);
      setMembers((current) => current.filter((item) => item.id !== member.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Member could not be removed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthGuard>
      {loading ? (
        <LoadingState message="Loading workspace members..." />
      ) : (
        <section className="settings-page">
          <div className="panel-heading-row">
            <div>
              <p className="eyebrow">Workspace members</p>
              <h2>Team access</h2>
              <p className="muted-copy">Manage people who can access this business workspace.</p>
            </div>
            <span className="audit-status pass">{selectedWorkspace?.role}</span>
          </div>
          {message && <p role="status" className="muted-copy">{message}</p>}
          {error && <p role="alert" className="inventory-error">{error}</p>}
          {canManage && (
            <form className="website-settings-form" onSubmit={invite}>
              <label className="settings-field">
                <span>Email address</span>
                <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
              </label>
              <label className="settings-field">
                <span>Role</span>
                <select value={role} onChange={(event) => setRole(event.target.value as typeof role)}>
                  <option value="ADMIN">Admin</option>
                  <option value="MEMBER">Member</option>
                  <option value="VIEWER">Viewer</option>
                </select>
              </label>
              <button type="submit" className="primary-button" disabled={busy}>
                {busy ? 'Working…' : 'Invite member'}
              </button>
            </form>
          )}
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th>{canManage && <th>Actions</th>}</tr>
              </thead>
              <tbody>
                {members.map((member) => (
                  <tr key={member.id}>
                    <td>{member.name}</td>
                    <td>{member.email}</td>
                    <td>
                      {canManage && member.role !== 'OWNER' ? (
                        <select
                          value={member.role}
                          disabled={busy}
                          onChange={(event) => void changeRole(member, event.target.value as 'ADMIN' | 'MEMBER' | 'VIEWER')}
                        >
                          <option value="ADMIN">Admin</option>
                          <option value="MEMBER">Member</option>
                          <option value="VIEWER">Viewer</option>
                        </select>
                      ) : member.role}
                    </td>
                    <td>{member.status}</td>
                    {canManage && (
                      <td>
                        {member.role !== 'OWNER' && (
                          <button type="button" className="secondary-button compact" disabled={busy} onClick={() => void remove(member)}>
                            Remove
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {invitations.length > 0 && (
            <div className="data-table-wrap">
              <table className="data-table">
                <thead><tr><th>Pending invitation</th><th>Role</th><th>Expires</th>{canManage && <th>Action</th>}</tr></thead>
                <tbody>
                  {invitations.map((invitation) => (
                    <tr key={invitation.id}>
                      <td>{invitation.email}</td>
                      <td>{invitation.role}</td>
                      <td>{new Date(invitation.expiresAt).toLocaleString()}</td>
                      {canManage && (
                        <td>
                          <button type="button" className="secondary-button compact" disabled={busy} onClick={() => void revoke(invitation.id)}>
                            Revoke
                          </button>
                          {invitation.status === 'PENDING' && (
                            <button type="button" className="secondary-button compact" disabled={busy} onClick={() => void reissue(invitation.id)}>
                              Reissue
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {members.length === 0 && invitations.length === 0 && (
            <p className="muted-copy">No members or pending invitations.</p>
          )}
        </section>
      )}
    </AuthGuard>
  );
}
