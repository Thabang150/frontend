'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AuthScreen } from '../components/auth-screen';
import { LoadingState } from '../components/loading-state';
import { useAuth } from '../components/auth-provider';

function AuthLoading({ message }: { message: string }) {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  useEffect(() => {
    try {
      const savedTheme = window.localStorage.getItem('tmtr20-auth-theme');
      if (savedTheme === 'light' || savedTheme === 'dark') setTheme(savedTheme);
    } catch {
      // Theme persistence is optional when browser storage is unavailable.
    }
  }, []);

  return (
    <div className="tmtr-auth" data-theme={theme}>
      <LoadingState message={message} />
    </div>
  );
}

function DashboardEntryRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/websites');
  }, [router]);

  return <AuthLoading message="Opening your workspace..." />;
}

export default function HomePage() {
  const { status, user, refreshUser } = useAuth();

  if (status === 'loading' || status === 'refreshing') {
    return <AuthLoading message="Checking your workspace..." />;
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
