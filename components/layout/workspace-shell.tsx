'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useParams, usePathname } from 'next/navigation';
import { Sidebar } from './sidebar';
import { WorkspaceHeader, type WorkspaceTheme } from './workspace-header';
import { useDashboard } from '../dashboard-context';

const sidebarId = 'workspace-sidebar';
const menuButtonId = 'workspace-menu-button';
const themeStorageKey = 'tmtr20-auth-theme';

const pageTitles: Record<string, string> = {
  overview: 'Overview',
  acquisition: 'Acquisition',
  audience: 'Audience',
  behavior: 'Behaviour',
  conversions: 'Conversions',
  health: 'Website Health',
  intelligence: 'Intelligence',
  marketing: 'Marketing',
  'marketing-integrations': 'Marketing Integrations',
  reports: 'Reports',
  tracking: 'Tracking settings',
  funnels: 'Funnels',
  website: 'Website settings',
  workspace: 'Workspace settings',
  members: 'Workspace members',
};

export function WorkspaceShell({ children }: { children: ReactNode }) {
  const params = useParams<{ websiteId?: string }>();
  const pathname = usePathname();
  const { selectedWebsite, selectedWorkspace } = useDashboard();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [theme, setTheme] = useState<WorkspaceTheme>('light');
  const wasOpen = useRef(false);

  const websiteId = params?.websiteId;
  const selectedWebsiteId = websiteId ?? selectedWebsite?._id;
  const basePath = selectedWebsiteId ? `/websites/${selectedWebsiteId}` : '/websites';
  const pathSegments = pathname.split('/').filter(Boolean);
  const pageSegment = pathSegments[pathSegments.length - 1] ?? '';
  const pageTitle = pageTitles[pageSegment] ?? 'Website workspace';
  const isMarketingDestination = pathname === '/marketing' || pathname === '/settings/marketing-integrations';
  const websiteDomain = isMarketingDestination
    ? selectedWorkspace?.name ?? ''
    : selectedWebsite?.domain || selectedWebsite?.url || selectedWebsite?.name || '';

  useEffect(() => {
    try {
      const savedTheme = window.localStorage.getItem(themeStorageKey);
      if (savedTheme === 'light' || savedTheme === 'dark') setTheme(savedTheme);
    } catch {
      // Theme persistence is optional when browser storage is unavailable.
    }
  }, []);

  function toggleTheme() {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    try {
      window.localStorage.setItem(themeStorageKey, nextTheme);
    } catch {
      // The selected theme still applies for this visit.
    }
  }

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const desktopQuery = window.matchMedia('(min-width: 768px)');
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) setMobileOpen(false);
    };

    desktopQuery.addEventListener('change', closeOnDesktop);
    return () => desktopQuery.removeEventListener('change', closeOnDesktop);
  }, []);

  useEffect(() => {
    if (!mobileOpen) {
      if (wasOpen.current) {
        wasOpen.current = false;
        document.getElementById(menuButtonId)?.focus();
      }
      return;
    }

    wasOpen.current = true;
    const previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const sidebar = document.getElementById(sidebarId);
    const closeButton = sidebar?.querySelector<HTMLButtonElement>('.mobile-close');
    closeButton?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobileOpen(false);
        return;
      }

      if (event.key !== 'Tab' || !sidebar) return;

      const focusable = Array.from(
        sidebar.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), select:not([disabled]), input:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.getClientRects().length > 0);

      if (!focusable.length) {
        event.preventDefault();
        sidebar.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const focusOutsideSidebar = !sidebar.contains(document.activeElement);

      if (event.shiftKey && (document.activeElement === first || focusOutsideSidebar)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || focusOutsideSidebar)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileOpen]);

  return (
    <div className="route-shell" data-theme={theme}>
      <Sidebar
        basePath={basePath}
        pathname={pathname}
        isOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />
      {mobileOpen && (
        <button
          type="button"
          className="route-backdrop"
          aria-label="Close workspace navigation"
          tabIndex={-1}
          onClick={() => setMobileOpen(false)}
        />
      )}
      <div className="route-content" aria-hidden={mobileOpen} inert={mobileOpen}>
        <WorkspaceHeader
          pageTitle={pageTitle}
          websiteDomain={websiteDomain}
          onMenuClick={() => setMobileOpen(true)}
          menuExpanded={mobileOpen}
          theme={theme}
          onThemeToggle={toggleTheme}
        />
        <div className="route-page-content">{children}</div>
      </div>
    </div>
  );
}
