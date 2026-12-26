import React from 'react';
import { ArrowRight } from 'lucide-react';

import bgWaveImage from '../assets/background13.jpeg';
import PublicNavbar from '../components/PublicNavbar';
import PublicFooter from '../components/PublicFooter';
import { FEATURES } from '../data/marketingContent';
import { ROUTES } from '../utils/routing';
import './LandingPage.css';

export default function FeaturesPage({
  currentPath = ROUTES.FEATURES,
  onNavigate,
}) {
  const navigateTo = (path) => {
    if (onNavigate) {
      onNavigate(path);
    }
  };

  return (
    <div
      className="mindcoz-landing features-page"
      style={{
        minHeight: '100vh',
        backgroundImage: `url(${bgWaveImage})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        backgroundAttachment: 'fixed',
      }}
    >
      {/* Navbar */}
      <PublicNavbar
        currentPath={currentPath}
        onNavigate={navigateTo}
      />

      {/* Features Hero */}
      <section className="landing-page-hero">
        <div className="landing-container landing-page-hero-inner">

         <span className="features-page-label">
    Core Capabilities
</span>

          <h1 className="landing-page-title">
            Everything You Need in One Calm Workspace
          </h1>

          <p className="landing-page-subtitle">
            From supportive study conversations to live ESP32
            hardware feeds, every module works together cleanly
            on desktop, tablet, and mobile.
          </p>

          <div className="landing-page-actions">

            <button
              type="button"
              className="landing-btn-primary"
              onClick={() => navigateTo(ROUTES.REGISTER)}
            >
              <span>Get Started</span>
              <ArrowRight size={18} />
            </button>

            <button
              type="button"
              className="landing-btn-secondary"
              onClick={() => navigateTo(ROUTES.DASHBOARD)}
            >
              <span>Open Live Workspace</span>
            </button>

          </div>
        </div>
      </section>

      {/* Features Cards */}
      <section
        className="landing-section landing-features"
        style={{ borderTop: 'none' }}
      >
        <div className="landing-container">

          <div className="landing-features-grid">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;

              return (
                <article
                  key={feature.title}
                  className="landing-card landing-feature-card"
                >
                  <div className="landing-feature-top">

                    <div
                      className={`landing-icon-box accent-${feature.accent}`}
                    >
                      <Icon size={22} />
                    </div>

                    <span
                      className={`landing-feature-tag accent-${feature.accent}`}
                    >
                      {feature.tag}
                    </span>

                  </div>

                  <h3>{feature.title}</h3>

                  <p>{feature.description}</p>
                </article>
              );
            })}
          </div>

          {/* CTA Banner */}
          <div
            className="landing-cta-banner"
            style={{ marginTop: '44px' }}
          >
            <div>
              <h3>See every module working together</h3>

              <p>
                Jump straight into the MindCoZ Telemetry &amp;
                AI Hub to test the pulse oscilloscope,
                ESP32-CAM viewer, and MentaBot AI chat.
              </p>
            </div>

            <button
              type="button"
              className="landing-btn-primary"
              onClick={() => navigateTo(ROUTES.DASHBOARD)}
            >
              <span>Launch Workspace</span>
              <ArrowRight size={18} />
            </button>

          </div>
        </div>
      </section>

      {/* Footer */}
      <PublicFooter onNavigate={navigateTo} />

    </div>
  );
}