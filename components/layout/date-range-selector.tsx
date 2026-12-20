'use client';

import { useEffect, useState } from 'react';
import { CalendarRange } from 'lucide-react';
import {
  createCustomDateRange,
  createRangeForPreset,
  datePresets,
  useDashboard,
} from '../dashboard-context';

export function DateRangeSelector() {
  const { dateRange, setDateRange } = useDashboard();
  const [customFrom, setCustomFrom] = useState(dateRange.from);
  const [customTo, setCustomTo] = useState(dateRange.to);
  const [customOpen, setCustomOpen] = useState(false);
  const [customError, setCustomError] = useState<string | null>(null);

  useEffect(() => {
    setCustomFrom(dateRange.from);
    setCustomTo(dateRange.to);
  }, [dateRange]);

  const applyPreset = (preset: (typeof datePresets)[number]['value']) => {
    setCustomError(null);
    setDateRange(createRangeForPreset(preset));
  };

  const applyCustom = () => {
    const nextRange = createCustomDateRange(customFrom, customTo);
    if (!nextRange) {
      setCustomError('Choose valid calendar dates.');
      return;
    }

    setCustomFrom(nextRange.from);
    setCustomTo(nextRange.to);
    setCustomError(null);
    setDateRange(nextRange);
  };

  return (
    <div className="date-range-picker">
      <div className="date-range-header">
        <CalendarRange size={15} />
        <span>{dateRange.label}</span>
        <span className="date-range-values">{dateRange.from} - {dateRange.to}</span>
      </div>

      <div className="date-range-presets">
        {datePresets.map((preset) => (
          <button
            type="button"
            key={preset.value}
            className={`range-button ${dateRange.label === preset.label ? 'active' : ''}`}
            onClick={() => applyPreset(preset.value)}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <button type="button" className="date-range-custom-toggle" onClick={() => setCustomOpen((open) => !open)}>
        {customOpen ? 'Hide custom dates' : 'Choose custom dates'}
      </button>

      {customOpen && (
        <div className="date-range-custom">
          <label>
            <span>From</span>
            <input type="date" value={customFrom} onChange={(event) => setCustomFrom(event.target.value)} />
          </label>
          <label>
            <span>To</span>
            <input type="date" value={customTo} onChange={(event) => setCustomTo(event.target.value)} />
          </label>
          <button type="button" className="secondary-button compact" onClick={applyCustom}>
            Apply
          </button>
          {customError && <span className="toolbar-hint error">{customError}</span>}
        </div>
      )}
    </div>
  );
}
