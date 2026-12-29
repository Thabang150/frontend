import { useMemo, useState } from 'react';
import type { WebsiteBehaviorClickCell } from '../lib/api';

type Props = {
  imageUrl: string;
  screenshotWidth?: number;
  screenshotHeight?: number;
  pagePath: string;
  clicks: WebsiteBehaviorClickCell[];
  onImageLoaded: (width: number, height: number) => void;
  onImageError: () => void;
};

type MappedClick = {
  key: string;
  x: number;
  y: number;
  clicks: number;
};

export function ScreenshotClickOverlay({
  imageUrl,
  screenshotWidth,
  screenshotHeight,
  pagePath,
  clicks,
  onImageLoaded,
  onImageError,
}: Props) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [naturalDimensions, setNaturalDimensions] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const resolvedWidth = naturalDimensions?.width ?? screenshotWidth;
  const resolvedHeight = naturalDimensions?.height ?? screenshotHeight;
  const mappedClicks = useMemo(() => mapClicks(
    clicks,
    resolvedWidth ?? 0,
    resolvedHeight ?? 0,
  ), [
    clicks,
    resolvedWidth,
    resolvedHeight,
  ]);
  const totalClicks = mappedClicks.reduce((sum, point) => sum + point.clicks, 0);

  return (
    <div className="click-overlay-frame">
      <div
        className="click-overlay-canvas"
        style={resolvedWidth && resolvedHeight
          ? { aspectRatio: `${resolvedWidth} / ${resolvedHeight}` }
          : undefined}
      >
        <img
          src={imageUrl}
          alt={`Screenshot of ${pagePath}`}
          {...(resolvedWidth ? { width: resolvedWidth } : {})}
          {...(resolvedHeight ? { height: resolvedHeight } : {})}
          onLoad={(event) => {
            const width = event.currentTarget.naturalWidth;
            const height = event.currentTarget.naturalHeight;
            setNaturalDimensions({ width, height });
            onImageLoaded(width, height);
          }}
          onError={onImageError}
          draggable={false}
        />
        {resolvedWidth && resolvedHeight && mappedClicks.length > 0 && (
          <svg
            className="click-overlay-svg"
            viewBox={`0 0 ${resolvedWidth} ${resolvedHeight}`}
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label={`${totalClicks.toLocaleString()} recorded clicks over the screenshot`}
          >
            {mappedClicks.map((point) => {
              const radius = markerRadius(point.clicks);
              const selected = selectedKey === point.key;
              return (
                <g
                  key={point.key}
                  className="click-overlay-marker"
                  tabIndex={0}
                  role="button"
                  aria-label={`${point.clicks.toLocaleString()} clicks at ${point.x.toFixed(1)}, ${point.y.toFixed(1)} screenshot pixels`}
                  onMouseEnter={() => setSelectedKey(point.key)}
                  onMouseLeave={() => setSelectedKey(null)}
                  onFocus={() => setSelectedKey(point.key)}
                  onBlur={() => setSelectedKey(null)}
                  onClick={() => setSelectedKey(selected ? null : point.key)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      setSelectedKey(selected ? null : point.key);
                    }
                  }}
                >
                  <title>
                    {point.clicks.toLocaleString()} clicks · {point.x.toFixed(1)}, {point.y.toFixed(1)} screenshot pixels
                  </title>
                  <circle
                    cx={point.x}
                    cy={point.y}
                    r={radius + (selected ? 3 : 0)}
                    fill="var(--color-accent)"
                    fillOpacity={selected ? 0.95 : 0.82}
                    stroke="#ffffff"
                    strokeWidth={Math.max(2, resolvedWidth / 500)}
                  />
                  {point.clicks > 1 && (
                    <text
                      x={point.x}
                      y={point.y}
                      dy="0.35em"
                      textAnchor="middle"
                      className="click-overlay-count"
                      style={{ fontSize: Math.max(11, radius * 1.15) }}
                    >
                      {point.clicks > 999 ? '999+' : point.clicks}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        )}
      </div>
    </div>
  );
}

function mapClicks(
  clicks: WebsiteBehaviorClickCell[],
  screenshotWidth: number,
  screenshotHeight: number,
): MappedClick[] {
  if (!Number.isFinite(screenshotWidth) || !Number.isFinite(screenshotHeight) ||
    screenshotWidth <= 0 || screenshotHeight <= 0) return [];

  const merged = new Map<string, MappedClick>();
  for (const point of clicks) {
    const sourceX = Number(point.x);
    const sourceY = Number(point.y);
    const count = Number(point.clicks);
    if (
      !Number.isFinite(sourceX) ||
      !Number.isFinite(sourceY) ||
      sourceX < 0 ||
      sourceX > 10_000 ||
      sourceY < 0 ||
      sourceY > 10_000 ||
      !Number.isFinite(count) ||
      count <= 0
    ) continue;

    const x = (sourceX / 10_000) * screenshotWidth;
    const y = (sourceY / 10_000) * screenshotHeight;
    const key = `${sourceX}:${sourceY}`;
    const existing = merged.get(key);
    if (existing) {
      existing.clicks += count;
      continue;
    }
    merged.set(key, {
      key,
      x,
      y,
      clicks: count,
    });
  }
  return [...merged.values()];
}

function markerRadius(clicks: number): number {
  return Math.max(7, Math.min(18, 7 + Math.log2(clicks + 1) * 2));
}
