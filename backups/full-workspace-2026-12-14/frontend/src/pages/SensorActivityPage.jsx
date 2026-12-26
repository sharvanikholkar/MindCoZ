import React, { useEffect, useState } from 'react';
import { Activity, Droplets, Thermometer, Bot, HeartPulse, Waves } from 'lucide-react';
import InnerPageNavbar from '../components/InnerPageNavbar';
import bgWaveImage from '../assets/background13.jpeg';
import MetricRangeBar from '../components/MetricRangeBar';
import { getSensorHistory } from '../services/api';
import './ModulePages.css';

const SENSOR_CAPABILITIES = [
  { label: 'Heart rate', supported: true },
  { label: 'SpO₂', supported: true },
  { label: 'GSR', supported: false },
  { label: 'Temperature', supported: false },
  { label: 'Robot', supported: false },
];

export default function SensorActivityPage({ onNavigate }) {
  const [reading, setReading] = useState(null);
  const [available, setAvailable] = useState(false);
  const [feedback, setFeedback] = useState('Checking Django sensor availability...');

  useEffect(() => {
    let ignore = false;
    getSensorHistory(50).then((result) => {
      if (ignore) return;
      const readings = result.success ? result.readings : [];
      const hasReading = readings.length > 0;
      setAvailable(hasReading);
      setReading(hasReading ? readings[readings.length - 1] : null);
      setFeedback(result.success
        ? hasReading
          ? `${readings.length} stored Heart Rate / SpO₂ readings are available.`
          : 'No stored Heart Rate / SpO₂ reading is available.'
        : result.error || 'Sensor data could not be loaded.');
    });
    return () => { ignore = true; };
  }, []);

  const receivedAt = reading?.received_at ? new Date(reading.received_at) : null;
  const receivedAtLabel = receivedAt && !Number.isNaN(receivedAt.getTime())
    ? receivedAt.toLocaleString()
    : 'No timestamp available';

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
          <span className="module-eyebrow"><Activity size={15} /> DEVICE OVERVIEW / 02</span>
          <h1>Sensor Activity</h1>
          <p>Telemetry overview for modules that have backend support and those that are still pending.</p>
        </section>

        <section className="module-sensor-summary">
          <div>
            <span className={`module-live-dot ${available ? 'available' : ''}`} />
            <strong>{available ? 'Latest database reading loaded' : 'No verified live device connection'}</strong>
          </div>
          <span>{receivedAtLabel}</span>
        </section>

        <section className="module-card module-sensor-map">
          <div className="module-activity-heading">
            <div>
              <span className="module-trend-kicker">CAPABILITY MAP</span>
              <h2>Backend support by sensor</h2>
            </div>
            <span className="module-trend-count">2 / 5 supported</span>
          </div>
          <div className="module-sensor-map-track" role="img" aria-label="Backend support: Heart rate and SpO2 supported; GSR, temperature, and robot telemetry pending">
            {SENSOR_CAPABILITIES.map((sensor, index) => (
              <div
                className={`module-sensor-map-node ${sensor.supported ? 'supported' : 'pending'}`}
                key={sensor.label}
              >
                {index > 0 && <span className={`module-sensor-map-link ${sensor.supported ? 'supported' : ''}`} />}
                <span className="module-sensor-map-dot" />
                <span className="module-sensor-map-label">{sensor.label}</span>
                <span className="module-sensor-map-status">{sensor.supported ? 'API READY' : 'PENDING'}</span>
              </div>
            ))}
          </div>
          <p className="module-chart-caption">Backend endpoint availability only; this does not verify physical sensor hardware.</p>
        </section>

        <div className="module-grid module-grid-three">
          <section className="module-card module-vital-card heart-rate-card">
            <span className="status-badge"><HeartPulse size={15} /> BACKEND CONNECTED</span>
            <h2>Heart rate</h2>
            <div className="metric-value">{reading?.heart_rate ?? '--'} <span>BPM</span></div>
            <MetricRangeBar label="Heart rate" value={reading?.heart_rate} min={30} max={240} unit="BPM" tone="rose" />
          </section>
          <section className="module-card module-vital-card oxygen-card">
            <span className="status-badge"><Waves size={15} /> BACKEND CONNECTED</span>
            <h2>Blood oxygen · SpO₂</h2>
            <div className="metric-value">{reading?.spo2 ?? '--'} <span>%</span></div>
            <MetricRangeBar label="Blood oxygen" value={reading?.spo2} min={70} max={100} unit="%" tone="blue" />
          </section>
          <section className="module-card">
            <span className="status-badge pending"><Droplets size={15} /> NOT CONNECTED</span>
            <h2>Skin response · GSR</h2>
            <p>GSR/EDA sensor fields and API ingestion are not implemented.</p>
          </section>
          <section className="module-card">
            <span className="status-badge pending"><Thermometer size={15} /> NOT CONNECTED</span>
            <h2 style={{ marginTop: 14 }}>Body Temperature</h2>
            <p>No temperature endpoint or hardware reading is available.</p>
          </section>
          <section className="module-card">
            <span className="status-badge pending"><Bot size={15} /> NOT CONNECTED</span>
            <h2 style={{ marginTop: 14 }}>Robot · TFT / SG90</h2>
            <p>Robot face display and head movement controls are not implemented.</p>
          </section>
        </div>
        <p className="module-telemetry-note">{feedback} Values are stored database readings; hardware verification is not available.</p>
      </main>
    </div>
  );
}
