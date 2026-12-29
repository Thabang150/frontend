import type { ReactNode } from 'react';
import { AuthGuard } from './auth-guard';
import { DashboardProvider } from './dashboard-context';
import { RouteShell } from './route-shell';

export function DashboardRouteLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGuard>
      <DashboardProvider>
        <RouteShell>{children}</RouteShell>
      </DashboardProvider>
    </AuthGuard>
  );
}
