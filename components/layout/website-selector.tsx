'use client';

import { ChevronsUpDown, Globe2 } from 'lucide-react';
import { useDashboard } from '../dashboard-context';

export function WebsiteSelector() {
  const { websites, selectedWebsite, websiteLoading, websiteError, setWebsiteId } = useDashboard();

  return (
    <div className="workspace-site-picker">
      <span className="workspace-site-mark" aria-hidden="true">
        {selectedWebsite?.name.charAt(0).toUpperCase() || <Globe2 size={14} />}
      </span>
      <select
        className="workspace-site-select"
        value={selectedWebsite?._id ?? ''}
        onChange={(event) => setWebsiteId(event.target.value)}
        aria-label="Select website"
        aria-describedby={websiteError ? 'workspace-site-error' : undefined}
      >
        {websiteLoading && <option value="">Loading websites...</option>}
        {!websiteLoading && !websites.length && <option value="">No active websites</option>}
        {websites.map((website) => (
          <option key={website._id} value={website._id}>
            {website.domain ? `${website.domain} · ${website.name}` : website.name}
          </option>
        ))}
      </select>
      <ChevronsUpDown className="workspace-site-chevron" size={14} aria-hidden="true" />
      {websiteError && (
        <span id="workspace-site-error" className="workspace-site-error" role="alert">
          {websiteError}
        </span>
      )}
    </div>
  );
}
