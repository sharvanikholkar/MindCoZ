import React from 'react';
import { Minus, TrendingDown, TrendingUp } from 'lucide-react';

const CHART_WIDTH = 720;
const CHART_HEIGHT = 230;
const PLOT = { left: 52, right: 18, top: 20, bottom: 38 };
const WAVE_PREVIEW_PATHS = {
  ecg: 'M 52 126 L 92 126 C 101 126 104 116 111 116 C 118 116 120 132 127 132 L 138 132 C 146 132 149 77 156 49 C 162 25 168 41 174 82 L 184 163 C 188 178 195 151 201 126 L 218 126 C 224 126 228 131 231 131 C 235 131 237 112 243 112 C 249 112 251 126 258 126 L 270 126 C 279 126 282 91 289 72 C 295 57 300 69 304 96 L 312 153 C 316 170 323 147 329 126 L 364 126 C 373 126 376 116 383 116 C 390 116 392 132 399 132 L 410 132 C 418 132 421 77 428 49 C 434 25 440 41 446 82 L 456 163 C 460 178 467 151 473 126 L 490 126 C 496 126 500 131 503 131 C 507 131 509 112 515 112 C 521 112 523 126 530 126 L 542 126 C 551 126 554 91 561 72 C 567 57 572 69 576 96 L 584 153 C 588 170 595 147 601 126 L 720 126',
  pleth: 'M 52 126 L 76 126 C 96 126 108 121 121 109 C 137 94 148 61 164 49 C 180 37 191 52 204 76 C 216 99 228 116 247 124 C 260 129 276 126 292 126 C 312 126 324 121 337 109 C 353 94 364 61 380 49 C 396 37 407 52 420 76 C 432 99 444 116 463 124 C 476 129 492 126 508 126 C 528 126 540 121 553 109 C 569 94 580 61 596 49 C 612 37 623 52 636 76 C 648 99 660 116 679 124 C 692 129 706 126 720 126',
};

function formatTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Unknown time';
  return date.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function getSmoothPath(points) {
  if (points.length < 2) return '';

  let path = `M ${points[0].x} ${points[0].y}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const previous = points[index - 1] || points[index];
    const current = points[index];
    const next = points[index + 1];
    const following = points[index + 2] || next;
    const firstControlX = current.x + (next.x - previous.x) / 6;
    const firstControlY = current.y + (next.y - previous.y) / 6;
    const secondControlX = next.x - (following.x - current.x) / 6;
    const secondControlY = next.y - (following.y - current.y) / 6;
    path += ` C ${firstControlX} ${firstControlY}, ${secondControlX} ${secondControlY}, ${next.x} ${next.y}`;
  }
  return path;
}

export default function SensorTrendChart({
  readings,
  dataKey,
  title,
  unit,
  min,
  max,
  color,
  wavePreview = false,
  waveType = 'ecg',
  waveColor = '#36d8ef',
}) {
  const points = readings
    .map((reading) => ({
      value: Number(reading[dataKey]),
      timestamp: reading.received_at,
    }))
    .filter((point) => Number.isFinite(point.value));

  const chartMin = min;
  const chartMax = max;
  const firstThreshold = min + (max - min) / 3;
  const secondThreshold = min + ((max - min) * 2) / 3;
  const plotWidth = CHART_WIDTH - PLOT.left - PLOT.right;
  const plotHeight = CHART_HEIGHT - PLOT.top - PLOT.bottom;
  const yForValue = (value) => PLOT.top + ((chartMax - value) / (chartMax - chartMin)) * plotHeight;
  const chartPoints = points.map((point, index) => {
    const x = points.length === 1
      ? PLOT.left + plotWidth / 2
      : PLOT.left + (index / (points.length - 1)) * plotWidth;
    const y = yForValue(point.value);
    return { ...point, x, y };
  });
  const linePath = getSmoothPath(chartPoints);
  const areaPath = chartPoints.length > 1
    ? `${linePath} L ${chartPoints[chartPoints.length - 1].x} ${yForValue(min)} L ${chartPoints[0].x} ${yForValue(min)} Z`
    : '';
  const ticks = [max, secondThreshold, firstThreshold, min];
  const labelIndexes = points.length < 3
    ? points.map((_, index) => index)
    : [0, Math.floor((points.length - 1) / 2), points.length - 1];
  const latest = points[points.length - 1];
  const previous = points.length > 1 ? points[points.length - 2] : null;
  const change = previous ? latest.value - previous.value : null;
  const direction = change === null ? 'waiting' : change > 0 ? 'up' : change < 0 ? 'down' : 'steady';
  const DirectionIcon = direction === 'up'
    ? TrendingUp
    : direction === 'down'
      ? TrendingDown
      : Minus;
  const directionLabel = change === null
    ? 'Waiting for trend'
    : direction === 'steady'
      ? 'Steady'
      : `${direction === 'up' ? 'Up' : 'Down'} ${Math.abs(Number(change.toFixed(1)))} ${unit}`;

  return (
    <section className="module-card module-trend-card">
      <div className="module-trend-heading">
        <div>
          <span className="module-trend-kicker">RECENT READINGS</span>
          <h2>{title}</h2>
        </div>
        <div className="module-trend-heading-meta">
          <span className={`module-trend-direction ${direction}`}>
            <DirectionIcon size={14} />
            {directionLabel}
          </span>
          <span className="module-trend-count">{points.length} {points.length === 1 ? 'point' : 'points'}</span>
        </div>
      </div>

      {points.length === 0 ? (
        <>
          <div
            className="module-trend-plot module-trend-plot-empty"
            role="img"
            aria-label={`${title}: no stored readings. Decorative waveform preview only.`}
          >
            <svg viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`} preserveAspectRatio="none">
              {ticks.map((value) => {
                const y = yForValue(value);
                return (
                  <g key={value}>
                    <line className="module-trend-gridline" x1={PLOT.left} x2={CHART_WIDTH - PLOT.right} y1={y} y2={y} />
                    <text className="module-trend-axis-label" x={PLOT.left - 9} y={y + 4} textAnchor="end">
                      {Number(value.toFixed(1))}
                    </text>
                  </g>
                );
              })}
              {wavePreview && (
                <g className="module-wave-preview" style={{ '--wave-color': waveColor }} aria-hidden="true">
                  <path className="module-wave-ambient" d={WAVE_PREVIEW_PATHS[waveType]} pathLength="1000" />
                  <path className="module-wave-sweep" d={WAVE_PREVIEW_PATHS[waveType]} pathLength="1000" />
                </g>
              )}
            </svg>
          </div>
          <p className="module-trend-empty-label">No stored readings to plot yet.</p>
          {wavePreview && (
            <p className="module-wave-note">Decorative waveform preview only · no sensor data is being shown.</p>
          )}
        </>
      ) : (
        <>
          <div
            className="module-trend-plot"
            role="img"
            aria-label={`${title}: ${points.length} stored readings, latest ${latest.value} ${unit}`}
          >
            <svg viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`} preserveAspectRatio="none">
              <defs>
                <marker
                  id={`sensor-trend-arrow-${dataKey}`}
                  markerWidth="8"
                  markerHeight="8"
                  refX="6"
                  refY="3"
                  orient="auto"
                  markerUnits="strokeWidth"
                >
                  <path d="M0,0 L0,6 L7,3 z" style={{ fill: color }} />
                </marker>
              </defs>
              {[
                { label: 'upper', low: secondThreshold, high: max },
                { label: 'middle', low: firstThreshold, high: secondThreshold },
                { label: 'lower', low: min, high: firstThreshold },
              ].map((band) => (
                <rect
                  className={`module-trend-band ${band.label}`}
                  key={band.label}
                  x={PLOT.left}
                  y={yForValue(band.high)}
                  width={plotWidth}
                  height={yForValue(band.low) - yForValue(band.high)}
                />
              ))}
              {ticks.map((value) => {
                const y = yForValue(value);
                return (
                  <g key={value}>
                    <line className="module-trend-gridline" x1={PLOT.left} x2={CHART_WIDTH - PLOT.right} y1={y} y2={y} />
                    <text className="module-trend-axis-label" x={PLOT.left - 9} y={y + 4} textAnchor="end">
                      {Number(value.toFixed(1))}
                    </text>
                  </g>
                );
              })}
              {wavePreview && (
                <g className="module-wave-preview" style={{ '--wave-color': waveColor }} aria-hidden="true">
                  <path className="module-wave-ambient" d={WAVE_PREVIEW_PATHS[waveType]} pathLength="1000" />
                  <path className="module-wave-sweep" d={WAVE_PREVIEW_PATHS[waveType]} pathLength="1000" />
                </g>
              )}
              {chartPoints.length > 1 && (
                <path className="module-trend-area" d={areaPath} style={{ fill: color }} />
              )}
              {chartPoints.length > 1 && (
                <path
                  className="module-trend-line"
                  d={linePath}
                  style={{ stroke: color }}
                  markerEnd={`url(#sensor-trend-arrow-${dataKey})`}
                />
              )}
              {chartPoints.map((point, index) => (
                <circle
                  className={`module-trend-point ${index === chartPoints.length - 1 ? 'latest' : ''}`}
                  key={`${point.timestamp}-${index}`}
                  cx={point.x}
                  cy={point.y}
                  r={index === chartPoints.length - 1 ? '5.5' : '2.5'}
                  style={{ fill: color }}
                >
                  <title>{`${point.value} ${unit} · ${formatTime(point.timestamp)}`}</title>
                </circle>
              ))}
              {labelIndexes.map((index) => {
                const point = chartPoints[index];
                return (
                  <text
                    className="module-trend-time-label"
                    key={`time-${index}`}
                    x={point.x}
                    y={CHART_HEIGHT - 9}
                    textAnchor={index === 0 ? 'start' : index === chartPoints.length - 1 ? 'end' : 'middle'}
                  >
                    {formatTime(point.timestamp)}
                  </text>
                );
              })}
            </svg>
          </div>
          {wavePreview && (
            <p className="module-wave-note">Animated monitor preview · decorative only, not a measured sensor waveform.</p>
          )}
          <div className="module-trend-legend" aria-label="Accepted input range bands">
            <span><i className="lower" /> Lower input range</span>
            <span><i className="middle" /> Middle input range</span>
            <span><i className="upper" /> Upper input range</span>
          </div>
          <p className="module-trend-caption">
            {points.length < 2
              ? 'A trend line appears after another stored reading is received.'
              : `Chronological database history · latest ${latest.value} ${unit}`}
          </p>
          <p className="module-trend-disclaimer">Bands divide the sensor’s accepted input range into equal thirds; they are not clinical normal or danger thresholds.</p>
        </>
      )}
    </section>
  );
}
