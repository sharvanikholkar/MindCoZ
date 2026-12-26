import React, { useEffect, useState } from 'react';
import { HeartPulse, RefreshCw, ShieldCheck, Waves } from 'lucide-react';
import InnerPageNavbar from '../components/InnerPageNavbar';
import bgWaveImage from '../assets/background13.jpeg';
import MetricRangeBar from '../components/MetricRangeBar';
import SensorTrendChart from '../components/SensorTrendChart';
import { getSensorHistory } from '../services/api';
import './ModulePages.css';

const SENSOR_POLL_INTERVAL_MS = 2000;

export default function DualSensorPage({ onNavigate }) {
  const [reading, setReading] = useState(null);
  const [history, setHistory] = useState([]);
  const [available, setAvailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState(true);
  const [feedback, setFeedback] = useState('Checking the Django sensor API...');

  const applyReadingResult = (result) => {
    if (!result.success) {
      const backendUnavailable = result.statusCode === 0
        || result.error === 'NETWORK_ERROR'
        || [502, 503, 504].includes(result.statusCode);
      setAvailable(false);
      setReading(null);
      setHistory([]);
      setAutoRefreshEnabled(false);
      const message = backendUnavailable
        ? 'Django backend unavailable. Auto-refresh paused; refresh to retry.'
        : result.statusCode === 401
          ? 'Sign in to view your private sensor history.'
          : result.error || 'Unable to load sensor data.';
      setFeedback(message);
      setLoading(false);
      return;
    }
    const readings = result.readings;
    const latestReading = readings.length ? readings[readings.length - 1] : null;
    setAvailable(Boolean(latestReading));
    setReading(latestReading);
    setHistory(readings);
    setAutoRefreshEnabled(true);
    setFeedback(latestReading ? 'Stored sensor history loaded.' : 'No sensor reading is currently stored.');
    setLoading(false);
  };

  const loadReading = async () => {
    setLoading(true);
    setFeedback('Checking the Django sensor API...');
    const result = await getSensorHistory(50);
    applyReadingResult(result);
  };

  useEffect(() => {
    if (!autoRefreshEnabled) return undefined;

    let ignore = false;
    let timeoutId;
    const pollSensor = async () => {
      const result = await getSensorHistory(50);
      if (ignore) return;
      applyReadingResult(result);
      if (result.success) {
        timeoutId = window.setTimeout(pollSensor, SENSOR_POLL_INTERVAL_MS);
      }
    };

    timeoutId = window.setTimeout(pollSensor, 0);
    return () => {
      ignore = true;
      window.clearTimeout(timeoutId);
    };
  }, [autoRefreshEnabled]);

  const receivedAt = reading?.received_at ? new Date(reading.received_at) : null;
  const receivedAtLabel = receivedAt && !Number.isNaN(receivedAt.getTime())
    ? receivedAt.toLocaleString()
    : 'Timestamp unavailable';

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
      <InnerPageNavbar onNavigate={onNavigate} />
      <main className="module-page-main">
        <section className="module-page-heading">
          <span className="module-eyebrow"><Waves size={15} /> SENSOR TELEMETRY / 01</span>
          <h1>Dual Sensor</h1>
          <p>Latest stored Heart Rate and SpO₂ readings from the Django sensor database.</p>
        </section>

        <section className="module-sensor-summary">
          <div>
            <span className={`module-live-dot ${available ? 'available' : ''}`} />
            <strong>{available ? 'Stored reading available' : 'Waiting for a stored reading'}</strong>
          </div>
          <div className="module-sensor-summary-meta">
            <span>Updated: {receivedAtLabel}</span>
            <span>{autoRefreshEnabled ? 'Auto-refresh · 2 sec' : 'Auto-refresh paused'}</span>
          </div>
        </section>

        <div className="module-grid module-trend-grid">
          <SensorTrendChart
            readings={history}
            dataKey="heart_rate"
            title="Heart rate (BPM)"
            unit="BPM"
            min={30}
            max={240}
            color="#ff80a8"
            wavePreview
            waveType="ecg"
            waveColor="#36d8ef"
          />
          <SensorTrendChart
            readings={history}
            dataKey="spo2"
            title="SpO₂"
            unit="%"
            min={70}
            max={100}
            color="#78dfff"
            wavePreview
            waveType="pleth"
            waveColor="#638dff"
          />
        </div>

        <div className="module-grid module-sensor-grid">
          <section className="module-card module-vital-card heart-rate-card">
            <div className="status-row">
              <span className="status-badge"><HeartPulse size={15} /> HEART RATE</span>
              <span className="status-badge pending"><ShieldCheck size={15} /> UNVERIFIED</span>
            </div>
            <h2>Heart rate</h2>
            <div className="metric-value">{reading?.heart_rate ?? '--'} <span>BPM</span></div>
            <MetricRangeBar label="Heart rate" value={reading?.heart_rate} min={30} max={240} unit="BPM" tone="rose" />
          </section>

          <section className="module-card module-vital-card oxygen-card">
            <div className="status-row">
              <span className="status-badge"><Waves size={15} /> BLOOD OXYGEN</span>
              <span className="status-badge pending"><ShieldCheck size={15} /> UNVERIFIED</span>
            </div>
            <h2>Blood oxygen · SpO₂</h2>
            <div className="metric-value">{reading?.spo2 ?? '--'} <span>%</span></div>
            <MetricRangeBar label="Blood oxygen" value={reading?.spo2} min={70} max={100} unit="%" tone="blue" />
          </section>
        </div>

        <section className="module-card module-notice-card">
          <div className="status-row">
            <p>{feedback}</p>
            <button type="button" className="module-secondary-button" onClick={loadReading} disabled={loading}>
              <RefreshCw size={15} className={loading ? 'module-spinning' : ''} />
              {loading ? 'Refreshing' : 'Refresh readings'}
            </button>
          </div>
          <p className="module-notice-copy">Charts poll the backend every 2 seconds while connected. Polling pauses after an API error; use Refresh readings to retry. The API provides BPM and SpO₂ values, not raw ECG or pleth waveform frames, so the animated monitor waves are visual previews only. Physical hardware remains unverified.</p>
        </section>
      </main>
    </div>
  );
}
