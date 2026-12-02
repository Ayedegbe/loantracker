import React from 'react';
import './StatusBar.css';

const SEGMENTS = [
  { key: 'overdue', label: 'Overdue', cssVar: '--status-critical' },
  { key: 'upcomingDue', label: 'Due this week', cssVar: '--status-warning' },
  { key: 'onTrack', label: 'On track', cssVar: '--status-good' },
  { key: 'paidOff', label: 'Paid off', cssVar: '--text-muted' },
];

function StatusBar({ counts }) {
  const total = SEGMENTS.reduce((sum, s) => sum + (counts[s.key] || 0), 0);

  if (total === 0) {
    return <p className="status-bar-empty">No loans yet — register one to see the breakdown.</p>;
  }

  return (
    <div className="status-bar-wrap">
      <div className="status-bar" role="img" aria-label="Loan status breakdown">
        {SEGMENTS.map((s) => {
          const count = counts[s.key] || 0;
          if (count === 0) return null;
          const pct = (count / total) * 100;
          return (
            <div
              key={s.key}
              className="status-bar-segment"
              style={{ width: `${pct}%`, background: `var(${s.cssVar})` }}
              title={`${s.label}: ${count}`}
            >
              {pct >= 12 ? count : ''}
            </div>
          );
        })}
      </div>
      <div className="status-bar-legend">
        {SEGMENTS.map((s) => (
          <div className="legend-item" key={s.key}>
            <span className="legend-swatch" style={{ background: `var(${s.cssVar})` }} />
            <span>{s.label}</span>
            <span className="legend-count">{counts[s.key] || 0}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default StatusBar;
