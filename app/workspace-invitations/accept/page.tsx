'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AuthGuard } from '../../../components/auth-guard';
import { LoadingState } from '../../../components/loading-state';
import { acceptWorkspaceInvitation } from '../../../lib/api';

function AcceptWorkspaceInvitationContent() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const token = fragment.get('token') ?? '';
    if (!token) {
      setError('Invitation token is missing.');
      return;
    }
    window.history.replaceState(null, '', window.location.pathname);
    acceptWorkspaceInvitation(token)
      .then((result) => {
        const workspaceId = typeof result === 'object' && result && 'workspaceId' in result
          ? String(result.workspaceId)
          : '';
        router.replace(workspaceId ? '/websites' : '/');
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Invitation could not be accepted.'));
  }, [router]);

  return (
    <AuthGuard>
      {error ? (
        <section className="analytics-empty-state">
          <h2>Invitation unavailable</h2>
          <p>{error}</p>
        </section>
      ) : (
        <LoadingState message="Accepting workspace invitation..." />
      )}
    </AuthGuard>
  );
}

export default function AcceptWorkspaceInvitationPage() {
  return (
    <Suspense fallback={<LoadingState message="Loading workspace invitation..." />}>
      <AcceptWorkspaceInvitationContent />
    </Suspense>
  );
}
