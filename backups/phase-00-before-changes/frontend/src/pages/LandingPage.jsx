import React from 'react';
import {
  Activity,
  ArrowRight,
  Bot,
  Camera,
  Heart,
  Sparkles,
} from 'lucide-react';

import robotImage from '../assets/mindcoz-robot.png1.png';
import bgWaveImage from '../assets/background12.jpeg';
import PublicNavbar from '../components/PublicNavbar';
import PublicFooter from '../components/PublicFooter';
import { ROUTES } from '../utils/routing';
import './LandingPage.css';

export default function LandingPage({
  currentPath = ROUTES.HOME,
  onNavigate,
  onGetStarted,
}) {
  const navigateTo = (path) => {
    if (onNavigate) {
      onNavigate(path);
    }
  };

  const handleGetStarted = () => {
    if (onNavigate) {
      onNavigate(ROUTES.SIGNUP);
    } else if (onGetStarted) {
      onGetStarted();
    }
  };

  return (
    <div className="mindcoz-landing">

      {/* Navbar */}
      <PublicNavbar
        currentPath={currentPath}
        onNavigate={navigateTo}
      />

      {/* Hero Section */}
      <section className="landing-hero" id="top">

        <div
          className="landing-hero-bg"
          style={{ backgroundImage: `url(${bgWaveImage})` }}
          aria-hidden="true"
        />

        <div className="landing-hero-veil" aria-hidden="true" />

        <div className="landing-container landing-hero-grid">

          {/* Hero Content */}
          <div className="landing-hero-content">

            <div className="landing-eyebrow">
              <span className="landing-eyebrow-dot" />
              <span>More Than Just an App</span>
            </div>

            <h1 className="landing-hero-title">
              It&apos;s Your Emotional Companion.
              <span className="landing-hero-accent">
                Your Feelings. Our Priority.
              </span>
            </h1>

            <p className="landing-hero-description">
              MindCoZ brings together empathetic Gemini AI guidance,
              student stress reflection, and real-time pulse &amp;
              optical telemetry in one calm, supportive space built
              for everyday campus life.
            </p>

            <div className="landing-hero-cta">

              <button
                type="button"
                className="landing-btn-primary"
                onClick={handleGetStarted}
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

            {/* Highlights */}
            <div className="landing-hero-highlights">

              <div className="landing-highlight-pill">
                <Bot size={15} />
                <span>AI Student Support</span>
              </div>

              <div className="landing-highlight-pill">
                <Heart size={15} />
                <span>Pulse &amp; SpO2 Ready</span>
              </div>

              <div className="landing-highlight-pill">
                <Camera size={15} />
                <span>ESP32-CAM Live View</span>
              </div>

            </div>
          </div>

          {/* Robot Section */}
          <div className="landing-hero-visual">

            <div
              className="landing-robot-aura"
              aria-hidden="true"
            />

            <div className="landing-robot-card">

              <div className="landing-robot-stage">
                <img
                  src={robotImage}
                  alt="MindCoZ AI Emotional Companion Robot"
                  className="landing-robot-img"
                />
              </div>

              <div
                className="landing-robot-shadow"
                aria-hidden="true"
              />

            </div>

            <div className="landing-float-badge landing-float-badge-top">
              <Sparkles size={14} />
              <span>Calm Study Companion</span>
            </div>

            <div className="landing-float-badge landing-float-badge-bottom">
              <Activity size={14} />
              <span>Wellness &amp; Vitals Aware</span>
            </div>

          </div>
        </div>
      </section>

      {/* Footer Only */}
      <PublicFooter onNavigate={navigateTo} />

    </div>
  );
}