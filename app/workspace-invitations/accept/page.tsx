'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { AuthGuard } from '../../../components/auth-guard';
import { LoadingState } from '../../../components/loading-state';
import { acceptWorkspaceInvitation } from '../../../lib/api';

function AcceptWorkspaceInvitationContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get('token') ?? '';
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setError('Invitation token is missing.');
      return;
    }
    acceptWorkspaceInvitation(token)
      .then((result) => {
        const workspaceId = typeof result === 'object' && result && 'workspaceId' in result
          ? String(result.workspaceId)
          : '';
        router.replace(workspaceId ? '/websites' : '/');
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Invitation could not be accepted.'));
  }, [router, token]);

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
