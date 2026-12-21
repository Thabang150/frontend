'use client';

import { Menu, Moon, Sun } from 'lucide-react';
import { DateRangeSelector } from './date-range-selector';

export type WorkspaceTheme = 'dark' | 'light';

type WorkspaceHeaderProps = {
  pageTitle: string;
  websiteDomain: string;
  onMenuClick: () => void;
  menuExpanded: boolean;
  theme: WorkspaceTheme;
  onThemeToggle: () => void;
};

export function WorkspaceHeader({
  pageTitle,
  websiteDomain,
  onMenuClick,
  menuExpanded,
  theme,
  onThemeToggle,
}: WorkspaceHeaderProps) {
  return (
    <header className="route-topbar">
      <button
        id="workspace-menu-button"
        type="button"
        className="icon-button mobile-menu"
        onClick={onMenuClick}
        aria-label="Open workspace navigation"
        aria-controls="workspace-sidebar"
        aria-expanded={menuExpanded}
      >
        <Menu size={20} aria-hidden="true" />
      </button>

      <div className="route-topbar-copy">
        <h1>{pageTitle}</h1>
        {websiteDomain && <p>{websiteDomain}</p>}
      </div>

      <div className="route-toolbar">
        <DateRangeSelector />
        <button
          type="button"
          className="icon-button workspace-theme-toggle"
          onClick={onThemeToggle}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          aria-pressed={theme === 'light'}
        >
          {theme === 'dark' ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
        </button>
      </div>
    </header>
  );
}
