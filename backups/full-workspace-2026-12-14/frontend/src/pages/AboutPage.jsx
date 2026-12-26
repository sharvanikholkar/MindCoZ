import React from 'react';
import { ArrowRight, ShieldCheck } from 'lucide-react';

import bgWaveImage from '../assets/background13.jpeg';
import PublicNavbar from '../components/PublicNavbar';
import PublicFooter from '../components/PublicFooter';
import { ABOUT_PILLARS } from '../data/marketingContent';
import { ROUTES } from '../utils/routing';
import './LandingPage.css';

export default function AboutPage({
  currentPath = ROUTES.ABOUT,
  onNavigate,
}) {
  const navigateTo = (path) => {
    if (onNavigate) {
      onNavigate(path);
    }
  };

  return (
    <div
      className="mindcoz-landing about-page"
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

      {/* About Hero Section */}
      <section className="landing-page-hero">
        <div className="landing-container landing-page-hero-inner">

          <span className="about-page-label">
    About MindCoZ
</span>
          <h1 className="landing-page-title">
            Designed Around Student Wellbeing
          </h1>

          <p className="landing-page-subtitle">
            Balancing coursework, deadlines, and exam pressure
            takes more than a to-do list. MindCoZ creates a
            supportive space where reflective AI guidance
            meets practical daily calm.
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
              onClick={() => navigateTo(ROUTES.FEATURES)}
            >
              <span>Explore Features</span>
            </button>

          </div>
        </div>
      </section>

      {/* About Pillars */}
      <section className="landing-section landing-about">
        <div className="landing-container">

          <div className="landing-about-grid">
            {ABOUT_PILLARS.map((item) => {
              const Icon = item.icon;

              return (
                <article
                  key={item.title}
                  className="landing-card landing-about-card"
                >
                  <div
                    className={`landing-icon-box accent-${item.accent}`}
                  >
                    <Icon size={24} />
                  </div>

                  <h3>{item.title}</h3>

                  <p>{item.description}</p>
                </article>
              );
            })}
          </div>

          {/* Ethical Boundaries */}
          <div className="landing-info-panel">

            <div
              className="landing-feature-top"
              style={{ marginBottom: '12px' }}
            >
              <div className="landing-icon-box accent-navy">
                <ShieldCheck size={22} />
              </div>

              <span className="landing-feature-tag accent-navy">
                Ethical Boundaries
              </span>
            </div>

            <h3>
              Built for Honest, Supportive Guidance
            </h3>

            <p>
              MindCoZ is purposefully built as an educational
              and emotional wellbeing companion—not a medical
              device or clinical substitute. API keys remain
              secured on the backend, live hardware status never
              fabricates readings, and crisis helpline resources
              (such as 988) remain clearly visible whenever
              deeper human support is needed.
            </p>

          </div>
        </div>
      </section>

      {/* Footer */}
      <PublicFooter onNavigate={navigateTo} />

    </div>
  );
}