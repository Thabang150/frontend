'use client';

import Link from 'next/link';
import { X } from 'lucide-react';
import { useAuth } from '../auth-provider';

const mainNav = [
  { label: 'Overview', href: 'overview' },
  { label: 'Acquisition', href: 'acquisition' },
  { label: 'Audience', href: 'audience' },
  { label: 'Behaviour', href: 'behavior' },
  { label: 'Conversions', href: 'conversions' },
  { label: 'Website Health', href: 'health' },
  { label: 'Intelligence', href: 'intelligence' },
  { label: 'Reports', href: 'reports' },
];

const settingsNav = [
  { label: 'Tracking', href: 'settings/tracking' },
  { label: 'Funnels', href: 'settings/funnels' },
  { label: 'Website', href: 'settings/website' },
];

type SidebarProps = {
  basePath: string;
  pathname: string;
  isOpen: boolean;
  onClose: () => void;
};

export function Sidebar({ basePath, pathname, isOpen, onClose }: SidebarProps) {
  const { user, logout } = useAuth();

  return (
    <aside
      id="workspace-sidebar"
      className={`route-sidebar ${isOpen ? 'open' : ''}`}
      role={isOpen ? 'dialog' : undefined}
      aria-modal={isOpen ? true : undefined}
      aria-label={isOpen ? 'Workspace navigation' : 'Workspace sidebar'}
      tabIndex={-1}
    >
      <div className="route-sidebar-header">
        <div className="brand-mark sidebar-brand">
          <img src="/TMTR20-double-infinity.png" alt="TMTR20" />
          <strong>TMTR20</strong>
        </div>
        <button type="button" className="icon-button mobile-close" onClick={onClose} aria-label="Close workspace navigation">
          <X size={18} />
        </button>
      </div>

      <nav className="route-nav-group" aria-label="Primary navigation">
        {mainNav.map((item) => {
          const href = `${basePath}/${item.href}`;
          const active = pathname === href;
          return (
            <Link
              key={item.label}
              href={href}
              className={`route-link ${active ? 'active' : ''}`}
              onClick={onClose}
              aria-current={active ? 'page' : undefined}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="route-nav-divider" />

      <nav className="route-nav-group" aria-label="Settings navigation">
        {settingsNav.map((item) => {
          const href = `${basePath}/${item.href}`;
          const active = pathname === href;
          return (
            <Link
              key={item.label}
              href={href}
              className={`route-link ${active ? 'active' : ''}`}
              onClick={onClose}
              aria-current={active ? 'page' : undefined}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="route-user-panel">
        <div className="route-user-meta">
          <div className="avatar">{user?.name?.slice(0, 1).toUpperCase() ?? 'U'}</div>
          <div>
            <strong>{user?.name ?? 'User'}</strong>
            <span>{user?.email ?? 'Workspace access'}</span>
          </div>
        </div>
        <button type="button" className="signout-button" onClick={() => void logout()}>
          Sign out
        </button>
      </div>
    </aside>
  );
}
