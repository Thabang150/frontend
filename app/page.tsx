'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AuthScreen } from '../components/auth-screen';
import { LoadingState } from '../components/loading-state';
import { useAuth } from '../components/auth-provider';

function DashboardEntryRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/websites');
  }, [router]);

  return <LoadingState message="Opening your workspace..." />;
}

export default function HomePage() {
  const { status, user, refreshUser } = useAuth();

  if (status === 'loading' || status === 'refreshing') {
    return <LoadingState message="Checking your workspace..." />;
  }

  if (status === 'authenticated' && user) {
    return <DashboardEntryRedirect />;
  }

  if (status === 'network-error') {
    return (
      <AuthScreen
        sessionNotice="We could not verify your saved session because TMTR20 is unavailable. You can try again or sign in."
        onRetrySession={() => void refreshUser()}
      />
    );
  }

  if (status === 'refresh-unavailable') {
    return (
      <AuthScreen sessionNotice="This browser cannot securely refresh your saved session across tabs. Please sign in again." />
    );
  }

  if (status === 'session-expired') {
    return <AuthScreen sessionNotice="Your session expired. Please sign in again." />;
  }

  if (status === 'forbidden') {
    return <AuthScreen sessionNotice="This account cannot access the workspace. Please contact support." />;
  }

  return <AuthScreen />;
}
