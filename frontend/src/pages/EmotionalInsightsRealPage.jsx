import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, Brain, CalendarCheck, Sparkles } from 'lucide-react';
import ModuleHeader from '../components/ModuleHeader';
import { getChatHistory } from '../services/api';
import './ModulePages.css';

function topicFor(text) {
  const value = text.toLowerCase();
  if (/exam|test|revision|परीक्षा/.test(value)) return 'Study stress / Exam';
  if (/worry|worried|चिंता/.test(value)) return 'Worry';
  if (/sleep|insomnia|नींद/.test(value)) return 'Sleep';
  if (/study|assignment|homework|पढ़ाई/.test(value)) return 'Study';
  return 'General';
}

export default function EmotionalInsightsRealPage({ onNavigate }) {
  const [history, setHistory] = useState([]);
  const [feedback, setFeedback] = useState('Loading real chat history...');

  useEffect(() => {
    let ignore = false;
    getChatHistory().then((result) => {
      if (ignore) return;
      if (!result.success) {
        setFeedback(result.statusCode === 401 ? 'Sign in to view private emotional keyword patterns.' : 'Chat history unavailable.');
        return;
      }
      setHistory(result.messages.filter((item) => item.role === 'user'));
      setFeedback('Patterns are generated from keyword matches in your stored messages.');
    });
    return () => { ignore = true; };
  }, []);

  const topics = useMemo(() => history.map((item) => topicFor(item.content)).reduce((result, topic) => ({
    ...result,
    [topic]: (result[topic] || 0) + 1,
  }), {}), [history]);
  const topicEntries = Object.entries(topics);
  const maxTopicCount = Math.max(1, ...topicEntries.map(([, count]) => count));

  return (
    <div className="module-page">
      <ModuleHeader title="Emotional Insights" onNavigate={onNavigate} />
      <main className="module-page-main">
        <section className="module-page-heading">
          <span className="module-eyebrow"><Sparkles size={15} /> WELLBEING ANALYTICS / 04</span>
          <h1>Emotional Insights</h1>
          <p>Supportive patterns derived from real chat history, with planned features clearly separated.</p>
        </section>

        <div className="module-grid">
          <section className="module-card">
            <h2><Brain size={18} /> Real topic patterns</h2>
            {topicEntries.length === 0 ? (
              <div className="module-topic-empty">No chat topic patterns yet.</div>
            ) : (
              <div className="module-topic-chart" role="img" aria-label={`Topic frequency across ${history.length} user messages`}>
                {topicEntries.map(([topic, count]) => (
                  <div className="module-topic-column" key={topic} title={`${topic}: ${count} messages`}>
                    <span className="module-topic-count">{count}</span>
                    <div className="module-topic-bar-track">
                      <span style={{ height: `${(count / maxTopicCount) * 100}%` }} />
                    </div>
                    <span className="module-topic-label">{topic}</span>
                  </div>
                ))}
              </div>
            )}
            <p className="module-chart-caption">Column height shows keyword-matched user message counts.</p>
            <p style={{ marginTop: 12 }}>{feedback}</p>
          </section>

          <section className="module-card">
            <span className="status-badge pending"><BarChart3 size={15} /> Combined Stress Score Pending</span>
            <h2 style={{ marginTop: 14 }}>Upcoming wellness signals</h2>
            <p>Combined HR/SpO2/chat stress scoring is not implemented. No stress score or diagnosis is shown.</p>
          </section>
          <section className="module-card">
            <span className="status-badge pending"><CalendarCheck size={15} /> Daily Check-ins Pending</span>
            <h2 style={{ marginTop: 14 }}>Daily mood reminders</h2>
            <p>Scheduled emoji check-ins and counsellor alerts are planned, not active.</p>
          </section>
        </div>
      </main>
    </div>
  );
}
