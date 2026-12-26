import React from 'react';

const MOOD_COLORS = {
  'Possible distress': '#ffb86f',
  'Possible positive mood': '#71e7b6',
  'Mixed or neutral': '#a99bff',
};

const RADIUS = 54;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export default function MoodDistributionChart({ counts, total }) {
  let offset = 0;
  const segments = Object.entries(counts).map(([mood, count]) => {
    const length = total ? (count / total) * CIRCUMFERENCE : 0;
    const segment = { mood, count, length, offset, color: MOOD_COLORS[mood] || '#78c6ff' };
    offset += length;
    return segment;
  });

  return (
    <div className="module-mood-chart">
      {total === 0 ? (
        <div className="module-mood-empty">No saved mood signals to chart yet.</div>
      ) : (
        <>
          <svg
            className="module-mood-donut"
            viewBox="0 0 160 160"
            role="img"
            aria-label={`Mood signal distribution across ${total} entries`}
          >
            <circle className="module-mood-track" cx="80" cy="80" r={RADIUS} />
            <g transform="rotate(-90 80 80)">
              {segments.map((segment) => (
                <circle
                  key={segment.mood}
                  className="module-mood-segment"
                  cx="80"
                  cy="80"
                  r={RADIUS}
                  stroke={segment.color}
                  strokeDasharray={`${segment.length} ${CIRCUMFERENCE - segment.length}`}
                  strokeDashoffset={-segment.offset}
                >
                  <title>{`${segment.mood}: ${segment.count} messages`}</title>
                </circle>
              ))}
            </g>
            <text className="module-mood-total" x="80" y="77" textAnchor="middle">{total}</text>
            <text className="module-mood-total-label" x="80" y="96" textAnchor="middle">ENTRIES</text>
          </svg>
          <ul className="module-mood-legend">
            {segments.map((segment) => (
              <li key={segment.mood}>
                <span><i style={{ background: segment.color }} />{segment.mood}</span>
                <strong>{segment.count}</strong>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
