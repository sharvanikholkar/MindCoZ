import React from 'react';

function localDateKey(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export default function ConversationActivityChart({ messages }) {
  const byDay = new Map();
  messages.forEach((message) => {
    const key = localDateKey(message.created_at);
    if (!key || !['user', 'assistant'].includes(message.role)) return;
    const day = byDay.get(key) || { user: 0, assistant: 0 };
    day[message.role] += 1;
    byDay.set(key, day);
  });

  const days = [...byDay.entries()].sort(([first], [second]) => first.localeCompare(second)).slice(-7);
  const maxCount = Math.max(1, ...days.map(([, day]) => day.user + day.assistant));
  const total = days.reduce((sum, [, day]) => sum + day.user + day.assistant, 0);

  return (
    <section className="module-card module-conversation-chart">
      <div className="module-activity-heading">
        <div>
          <span className="module-trend-kicker">SAVED CHAT HISTORY</span>
          <h2>Conversation rhythm</h2>
        </div>
        <span className="module-trend-count">{total} messages</span>
      </div>

      {days.length === 0 ? (
        <div className="module-activity-empty">Saved conversations will appear here by day.</div>
      ) : (
        <>
          <div className="module-activity-bars" role="img" aria-label={`${total} saved messages across ${days.length} days`}>
            {days.map(([date, counts]) => {
              const dateValue = new Date(`${date}T12:00:00`);
              const dayLabel = dateValue.toLocaleDateString([], { month: 'short', day: 'numeric' });
              const count = counts.user + counts.assistant;
              return (
                <div className="module-activity-day" key={date} title={`${dayLabel}: ${counts.user} user, ${counts.assistant} companion`}>
                  <span className="module-activity-count">{count}</span>
                  <div className="module-activity-track">
                    <div className="module-activity-stack" style={{ height: `${(count / maxCount) * 100}%` }}>
                      <span className="assistant" style={{ height: `${(counts.assistant / count) * 100}%` }} />
                      <span className="user" style={{ height: `${(counts.user / count) * 100}%` }} />
                    </div>
                  </div>
                  <span className="module-activity-date">{dayLabel}</span>
                </div>
              );
            })}
          </div>
          <div className="module-activity-legend">
            <span><i className="user" /> You</span>
            <span><i className="assistant" /> Companion</span>
          </div>
        </>
      )}
    </section>
  );
}
