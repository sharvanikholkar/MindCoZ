import React, { useEffect, useState } from 'react';
import { getLatestExpression } from '../services/api';
import InnerPageNavbar from '../components/InnerPageNavbar';
import Esp32CamSection from '../components/Esp32CamSection';
import { ROUTES } from '../utils/routing';
import bgWaveImage from '../assets/background13.jpeg';
import '../App.css';
import './ModulePages.css';

export default function Esp32CamPage({ onNavigate }) {
  const [expression, setExpression] = useState(null);
  const [expressionStatus, setExpressionStatus] = useState('Loading saved expression signal...');

  useEffect(() => {
    let ignore = false;
    getLatestExpression().then((result) => {
      if (ignore) return;
      if (!result.success) {
        setExpressionStatus(result.statusCode === 401
          ? 'Sign in to view your saved expression signals.'
          : result.error === 'NETWORK_ERROR'
            ? 'The Django backend is unavailable.'
            : 'Expression signal could not be loaded.');
        return;
      }
      setExpression(result.expression);
      setExpressionStatus(result.available
        ? 'Latest saved expression signal'
        : 'No expression signal has been saved yet.');
    });
    return () => { ignore = true; };
  }, []);

  return (
    <div
      className="module-page"
      style={{
        minHeight: '100vh',
        backgroundImage: `linear-gradient(rgba(3, 10, 35, 0.25), rgba(5, 17, 48, 0.35)), url(${bgWaveImage})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        backgroundAttachment: 'fixed',
      }}
    >
      <InnerPageNavbar
        currentPath={ROUTES.ESP32_CAM}
        onNavigate={onNavigate}
      />

      <main className="module-page-main">
        <section className="module-page-heading">
          <h1>ESP32-CAM</h1>
          <p>
            Use your laptop webcam now. ESP32-CAM hardware streaming is
            available only when its network stream is connected.
          </p>
        </section>

        <Esp32CamSection />

        <section className="module-card" style={{ marginTop: 18 }}>
          <h2>Saved expression signal</h2>
          {expression ? (
            <p style={{ marginTop: 10 }}>
              {expression.label} · {Math.round(expression.confidence * 100)}% confidence · {expression.source}
              {expression.stale ? ' · stale' : ''}
            </p>
          ) : null}
          <p style={{ marginTop: 10 }} role="status">{expressionStatus}</p>
          <p style={{ marginTop: 10 }}>
            The backend stores explicitly submitted expression labels and returns the latest one.
            This page does not run facial-expression inference; a camera stream alone is not an analysis.
          </p>
        </section>
      </main>
    </div>
  );
}