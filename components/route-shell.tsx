'use client';

import type { ReactNode } from 'react';
import { WorkspaceShell } from './layout/workspace-shell';

export function RouteShell({ children }: { children: ReactNode }) {
  return <WorkspaceShell>{children}</WorkspaceShell>;
}
