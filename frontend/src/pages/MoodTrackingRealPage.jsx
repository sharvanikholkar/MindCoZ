import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Heart, Sparkles } from 'lucide-react';
import ModuleHeader from '../components/ModuleHeader';
import MoodDistributionChart from '../components/MoodDistributionChart';
import { getMoodHistory } from '../services/api';
import './ModulePages.css';

const MOOD_LABELS = {
  possible_distress: 'Possible distress',
  possible_positive_mood: 'Possible positive mood',
  mixed_or_neutral: 'Mixed or neutral',
};

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Time unavailable'
    : date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
}

export default function MoodTrackingRealPage({ onNavigate }) {
  const [entries, setEntries] = useState([]);
  const [topics, setTopics] = useState([]);
  const [feedback, setFeedback] = useState('Loading your saved mood signals...');

  useEffect(() => {
    let ignore = false;
    getMoodHistory().then((result) => {
      if (ignore) return;
      if (!result.success) {
        setFeedback(result.statusCode === 401
          ? 'Sign in to view your private mood history.'
          : result.error === 'NETWORK_ERROR'
            ? 'The Django backend is unavailable. Try again when it is running.'
            : 'Mood history could not be loaded.');
        return;
      }
      setEntries(result.entries);
      setTopics(result.recurringTopics);
      setFeedback('Signals are derived from chat text and are not a medical assessment.');
    });
    return () => { ignore = true; };
  }, []);

  const counts = useMemo(() => entries.reduce((result, entry) => {
    const label = MOOD_LABELS[entry.mood] || MOOD_LABELS.mixed_or_neutral;
    result[label] = (result[label] || 0) + 1;
    return result;
  }, {}), [entries]);

  return (
    <div className="module-page">
      <ModuleHeader title="Mood Tracking" onNavigate={onNavigate} />
      <main className="module-page-main">
        <section className="module-page-heading">
          <span className="module-eyebrow"><Sparkles size={15} /> PERSONAL PATTERNS / 03</span>
          <h1>Mood Tracking</h1>
          <p>Saved text-derived wellbeing signals from your last 30 days of chat activity.</p>
        </section>

        <div className="module-grid">
          <section className="module-card">
            <div className="status-row">
              <h2><Heart size={18} /> Recent mood signals</h2>
              <span className="status-badge"><CalendarDays size={15} /> {entries.length} entries</span>
            </div>
            <MoodDistributionChart counts={counts} total={entries.length} />
            <p className="module-chart-caption">A conservative text signal, not a diagnosis or clinical mood assessment.</p>
          </section>

          <section className="module-card">
            <h2>Recurring chat topics</h2>
            {topics.length ? (
              <ul className="list-clean">
                {topics.map(({ topic, count }) => (
                  <li key={topic}>                  <span>{topic.replace(/_/g, ' ')}</span><strong>{count}</strong></li>
                ))}
              </ul>
            ) : <p>No recurring topics are available yet.</p>}
            <p style={{ marginTop: 12 }}>The backend stores topic categories, not chat text, in mood history.</p>
          </section>
        </div>

        <section className="module-card" style={{ marginTop: 18 }}>
          <h2>Latest entries</h2>
          {entries.length ? (
            <ul className="list-clean">
              {entries.slice(0, 10).map((entry, index) => (
                <li key={`${entry.created_at}-${index}`}>
                  <span>{MOOD_LABELS[entry.mood] || MOOD_LABELS.mixed_or_neutral}</span>
                  <time dateTime={entry.created_at}>{formatDate(entry.created_at)}</time>
                  {entry.extraction_status === 'failed' && <span className="status-badge pending">Fallback signal</span>}
                </li>
              ))}
            </ul>
          ) : null}
          <p style={{ marginTop: 12 }} role="status">{feedback}</p>
        </section>
      </main>
    </div>
  );
}
