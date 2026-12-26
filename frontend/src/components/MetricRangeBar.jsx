import React from 'react';

function getRangePosition(value, min, max) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return null;
  return Math.min(100, Math.max(0, ((numericValue - min) / (max - min)) * 100));
}

export default function MetricRangeBar({ label, value, min, max, unit, tone = 'cyan' }) {
  const position = getRangePosition(value, min, max);
  const accessibleLabel = position === null
    ? `${label}: no reading available`
    : `${label}: ${value} ${unit}, within the accepted input range of ${min} to ${max} ${unit}`;

  return (
    <div className="module-range-meter">
      <div className="module-range-caption">
        <span>Accepted input range</span>
        <span>{min}–{max} {unit}</span>
      </div>
      <div
        className={`module-range-track ${tone}`}
        role="meter"
        aria-label={accessibleLabel}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={position === null ? undefined : Number(value)}
        aria-valuetext={position === null ? 'No reading available' : `${value} ${unit}`}
      >
        {position !== null && <span className="module-range-marker" style={{ left: `${position}%` }} />}
      </div>
      <p className="module-range-note">Marker shows position in the accepted input range, not a health assessment.</p>
    </div>
  );
}
