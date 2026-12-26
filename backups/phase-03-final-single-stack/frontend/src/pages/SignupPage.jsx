import React from 'react';
import { ArrowRight, LockKeyhole } from 'lucide-react';
import bgWaveImage from '../assets/background12.jpeg';
import PublicNavbar from '../components/PublicNavbar';
import PublicFooter from '../components/PublicFooter';
import { ROUTES } from '../utils/routing';
import './LandingPage.css';

export default function SignupPage({ currentPath = ROUTES.SIGNUP, onNavigate }) {
  const navigateTo = (path) => onNavigate?.(path);

  return (
    <div className="mindcoz-landing">
      <PublicNavbar currentPath={currentPath} onNavigate={navigateTo} />

      <section className="landing-auth-section">
        <div
          className="landing-hero-bg"
          style={{ backgroundImage: `url(${bgWaveImage})` }}
          aria-hidden="true"
        />
        <div className="landing-hero-veil" aria-hidden="true" />

        <div className="landing-container landing-auth-wrap">
          <div className="landing-auth-card">
            <div className="landing-auth-head">
              <span className="landing-section-tag">Account Access</span>
              <h1>Get Started with MindCoZ</h1>
              <p>Student accounts are created by an administrator to protect private chat and history.</p>
            </div>

            <div className="landing-auth-alert info" role="status">
              <LockKeyhole size={18} />
              <span>Contact your administrator to receive your account credentials.</span>
            </div>

            <button
              type="button"
              className="landing-btn-primary landing-btn-full"
              onClick={() => navigateTo(ROUTES.LOGIN)}
            >
              <span>Go to Login</span>
              <ArrowRight size={18} />
            </button>

            <p className="landing-auth-switch">
              Already have an account?{' '}
              <a href={ROUTES.LOGIN} onClick={(event) => {
                event.preventDefault();
                navigateTo(ROUTES.LOGIN);
              }}>
                Login
              </a>
            </p>
          </div>
        </div>
      </section>

      <PublicFooter onNavigate={navigateTo} />
    </div>
  );
}
