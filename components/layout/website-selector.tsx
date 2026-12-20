'use client';

import { Globe2 } from 'lucide-react';
import { useDashboard } from '../dashboard-context';

export function WebsiteSelector() {
  const { websites, selectedWebsite, websiteLoading, websiteError, setWebsiteId } = useDashboard();

  return (
    <div className="toolbar-select-wrap">
      <Globe2 size={16} />
      <select
        className="toolbar-select"
        value={selectedWebsite?._id ?? ''}
        onChange={(event) => setWebsiteId(event.target.value)}
        aria-label="Select website"
      >
        {websiteLoading && <option value="">Loading websites...</option>}
        {!websiteLoading && !websites.length && <option value="">No active websites</option>}
        {websites.map((website) => (
          <option key={website._id} value={website._id}>
            {website.name}
            {website.domain ? ` • ${website.domain}` : ''}
          </option>
        ))}
      </select>
      {websiteError && <span className="toolbar-hint error">{websiteError}</span>}
    </div>
  );
}
