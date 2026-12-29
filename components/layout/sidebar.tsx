'use client';

import Link from 'next/link';
import {
  Activity,
  BarChart3,
  Code,
  FileText,
  Globe,
  Lightbulb,
  LogOut,
  MousePointerClick,
  Settings,
  ShieldCheck,
  Target,
  Users,
  Workflow,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '../auth-provider';
import { useDashboard } from '../dashboard-context';
import { WebsiteSelector } from './website-selector';

const mainNav = [
  { label: 'Overview', href: 'overview', icon: Activity },
  { label: 'Acquisition', href: 'acquisition', icon: Globe },
  { label: 'Behaviour', href: 'behavior', icon: MousePointerClick },
  { label: 'Conversions', href: 'conversions', icon: Target },
  { label: 'Audience', href: 'audience', icon: Users },
  { label: 'Reports', href: 'reports', icon: FileText },
  { label: 'Marketing', href: '/marketing', icon: BarChart3, global: true },
  { label: 'Website Health', href: 'health', icon: ShieldCheck },
  { label: 'Intelligence', href: 'intelligence', icon: Lightbulb },
];

const settingsNav = [
  { label: 'Marketing Integrations', href: '/settings/marketing-integrations', icon: BarChart3, global: true },
  { label: 'Workspace', href: 'settings/workspace', icon: Users },
  { label: 'Members', href: 'settings/workspace/members', icon: Users },
  { label: 'Website', href: 'settings/website', icon: Settings },
  { label: 'Tracking', href: 'settings/tracking', icon: Code },
  { label: 'Funnels', href: 'settings/funnels', icon: Workflow },
];

type SidebarProps = {
  basePath: string;
  pathname: string;
  isOpen: boolean;
  onClose: () => void;
};

export function Sidebar({ basePath, pathname, isOpen, onClose }: SidebarProps) {
  const { user, logout } = useAuth();
  const {
    workspaces,
    selectedWorkspace,
    selectedWebsite,
    setWorkspaceId,
  } = useDashboard();
  const selectedWorkspaceId = selectedWorkspace?.id ?? selectedWorkspace?._id ?? '';
  const selectedWebsiteId = selectedWebsite?._id;
  const searchParams = useSearchParams();
  const query = searchParams.toString();
  const queryString = query ? `?${query}` : '';
  const initials = user?.name
    ?.trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('') || 'U';

  const renderLinks = (items: { label: string; href: string; icon: LucideIcon; global?: boolean }[]) =>
    items.map((item) => {
      const path = item.global ? item.href : `${basePath}/${item.href}`;
      const active = pathname === path;
      const Icon = item.icon;

      return (
        <Link
          key={item.label}
          href={`${path}${queryString}`}
          className={`route-link ${active ? 'active' : ''}`}
          onClick={onClose}
          aria-current={active ? 'page' : undefined}
        >
          <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>{item.label}</span>
        </Link>
      );
    });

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
        <Link
          href={`${selectedWebsiteId ? `${basePath}/overview` : '/websites'}${queryString}`}
          className="workspace-brand"
          onClick={onClose}
        >
          TMTR20<span>-OS</span>
        </Link>
        <button type="button" className="icon-button mobile-close" onClick={onClose} aria-label="Close workspace navigation">
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="route-sidebar-site">
        <select
          className="workspace-site-select"
          value={selectedWorkspaceId}
          onChange={(event) => setWorkspaceId(event.target.value)}
          aria-label="Select business workspace"
        >
          {!workspaces.length && <option value="">No workspaces available</option>}
          {workspaces.map((workspace) => (
            <option key={workspace.id ?? workspace._id} value={workspace.id ?? workspace._id}>
              {workspace.name}
            </option>
          ))}
        </select>
        <WebsiteSelector />
      </div>

      <nav className="route-nav-group" aria-label="Primary navigation">
        {renderLinks(mainNav.filter((item) => item.global || selectedWebsiteId))}
      </nav>

      <div className="route-nav-divider" />

      <section className="route-nav-section" aria-label="Settings">
        <h2 className="route-nav-heading">Settings</h2>
        <nav className="route-nav-group" aria-label="Settings navigation">
          {renderLinks(settingsNav.filter((item) => item.global || selectedWebsiteId))}
        </nav>
      </section>

      <div className="route-user-panel">
        <div className="route-user-meta">
          <div className="avatar" aria-hidden="true">{initials}</div>
          <div>
            <strong>{user?.name ?? 'User'}</strong>
            <span>{user?.email ?? 'Workspace access'}</span>
          </div>
        </div>
        <button type="button" className="signout-button" onClick={() => void logout()}>
          <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
          Sign out
        </button>
      </div>
    </aside>
  );
}
