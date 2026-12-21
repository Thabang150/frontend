'use client';

import { useEffect, useRef, useState } from 'react';
import { CalendarRange, ChevronDown } from 'lucide-react';
import {
  createCustomDateRange,
  createRangeForPreset,
  datePresets,
  useDashboard,
} from '../dashboard-context';

export function DateRangeSelector() {
  const { dateRange, setDateRange } = useDashboard();
  const pickerRef = useRef<HTMLDetailsElement>(null);
  const [customFrom, setCustomFrom] = useState(dateRange.from);
  const [customTo, setCustomTo] = useState(dateRange.to);
  const [customOpen, setCustomOpen] = useState(false);
  const [customError, setCustomError] = useState<string | null>(null);

  useEffect(() => {
    setCustomFrom(dateRange.from);
    setCustomTo(dateRange.to);
  }, [dateRange]);

  useEffect(() => {
    const closePicker = () => {
      if (pickerRef.current) pickerRef.current.open = false;
      setCustomOpen(false);
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !pickerRef.current?.contains(event.target)) {
        closePicker();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && pickerRef.current?.open) {
        event.preventDefault();
        closePicker();
        pickerRef.current.querySelector('summary')?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const closePicker = () => {
    if (pickerRef.current) pickerRef.current.open = false;
    setCustomOpen(false);
  };

  const applyPreset = (preset: (typeof datePresets)[number]['value']) => {
    setCustomError(null);
    setDateRange(createRangeForPreset(preset));
    closePicker();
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
    closePicker();
  };

  return (
    <details ref={pickerRef} className="date-range-picker">
      <summary
        className="date-range-trigger"
        aria-label={`Date range: ${dateRange.label}`}
        aria-controls="workspace-date-range-options"
      >
        <CalendarRange size={15} aria-hidden="true" />
        <span>{dateRange.label}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </summary>
      <div id="workspace-date-range-options" className="date-range-menu" role="group" aria-label="Date range options">
        <p className="date-range-menu-label">Date range</p>
        <div className="date-range-presets">
          {datePresets.map((preset) => (
            <button
              type="button"
              key={preset.value}
              className={`range-button ${dateRange.label === preset.label ? 'active' : ''}`}
              aria-pressed={dateRange.label === preset.label}
              onClick={() => applyPreset(preset.value)}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="date-range-custom-toggle"
          onClick={() => setCustomOpen((open) => !open)}
          aria-expanded={customOpen}
        >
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
    </details>
  );
}
