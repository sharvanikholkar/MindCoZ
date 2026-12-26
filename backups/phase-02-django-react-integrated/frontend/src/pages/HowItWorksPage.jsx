import React from 'react';
import { ArrowRight } from 'lucide-react';
import bgWaveImage from '../assets/background12.jpeg';
import PublicNavbar from '../components/PublicNavbar';
import PublicFooter from '../components/PublicFooter';
import { STEPS } from '../data/marketingContent';
import { ROUTES } from '../utils/routing';
import './LandingPage.css';

export default function HowItWorksPage({ currentPath = ROUTES.HOW_IT_WORKS, onNavigate }) {
  const navigateTo = (path) => {
    if (onNavigate) {
      onNavigate(path);
    }
  };

  return (
    <div className="mindcoz-landing">
      <PublicNavbar currentPath={currentPath} onNavigate={navigateTo} />

      <section className="landing-page-hero">
        <div
          className="landing-hero-bg"
          style={{ backgroundImage: `url(${bgWaveImage})` }}
          aria-hidden="true"
        />
        <div className="landing-hero-veil" aria-hidden="true" />
        <div className="landing-container landing-page-hero-inner">
          <span className="landing-section-tag">How It Works</span>
          <h1 className="landing-page-title">Three Gentle Steps to Clarity</h1>
          <p className="landing-page-subtitle">
            Start a reflective conversation in seconds or connect your student hardware setup when
            you are ready.
          </p>
          <div className="landing-page-actions">
            <button
              type="button"
              className="landing-btn-primary"
              onClick={() => navigateTo(ROUTES.SIGNUP)}
            >
              <span>Get Started</span>
              <ArrowRight size={18} />
            </button>
            <button
              type="button"
              className="landing-btn-secondary"
              onClick={() => navigateTo(ROUTES.LOGIN)}
            >
              <span>Login to Account</span>
            </button>
          </div>
        </div>
      </section>

      <section className="landing-section landing-how">
        <div
          className="landing-how-bg"
          style={{ backgroundImage: `url(${bgWaveImage})` }}
          aria-hidden="true"
        />
        <div className="landing-how-veil" aria-hidden="true" />

        <div className="landing-container landing-how-inner">
          <div className="landing-steps-grid">
            {STEPS.map((step) => (
              <article key={step.number} className="landing-card landing-step-card">
                <div className={`landing-step-number accent-${step.accent}`}>{step.number}</div>
                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </article>
            ))}
          </div>

          <div className="landing-cta-banner">
            <div>
              <h3>Ready to meet your MindCoZ companion?</h3>
              <p>
                Open the workspace to explore the Gemini AI companion, pulse telemetry, and ESP32-CAM
                preview.
              </p>
            </div>
            <button
              type="button"
              className="landing-btn-primary"
              onClick={() => navigateTo(ROUTES.DASHBOARD)}
            >
              <span>Open Workspace</span>
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </section>

      <PublicFooter onNavigate={navigateTo} />
    </div>
  );
}
