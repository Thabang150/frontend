'use client';

import { Menu } from 'lucide-react';
import { DateRangeSelector } from './date-range-selector';
import { WebsiteSelector } from './website-selector';

type WorkspaceHeaderProps = {
  onMenuClick: () => void;
  menuExpanded: boolean;
};

export function WorkspaceHeader({ onMenuClick, menuExpanded }: WorkspaceHeaderProps) {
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
        <Menu size={20} />
      </button>

      <div className="route-topbar-copy">
        <p className="eyebrow">Workspace</p>
        <h1>TMTR20 Website Intelligence</h1>
      </div>

      <div className="route-toolbar">
        <WebsiteSelector />
        <DateRangeSelector />
      </div>
    </header>
  );
}
