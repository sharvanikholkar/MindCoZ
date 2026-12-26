import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, User } from 'lucide-react';
import bgWaveImage from '../assets/background12.jpeg';
import PublicNavbar from '../components/PublicNavbar';
import PublicFooter from '../components/PublicFooter';
import { ROUTES, isModifiedEvent } from '../utils/routing';
import './LandingPage.css';

function getCookie(name) {
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split('=')[1]) : '';
}

export default function LoginPage({ currentPath = ROUTES.LOGIN, onNavigate }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const navigateTo = (path) => {
    if (onNavigate) {
      onNavigate(path);
    }
  };

  const handleLinkClick = (event, path) => {
    if (isModifiedEvent(event)) return;
    event.preventDefault();
    navigateTo(path);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!username.trim() || !password) {
      setFeedback({ type: 'error', text: 'Please enter both your username and password.' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);

    try {
      await fetch('/django-api/csrf', {
        method: 'GET',
        credentials: 'include',
      });

      const csrfToken = getCookie('csrftoken');
      const response = await fetch('/django-api/login', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(csrfToken ? { 'X-CSRFToken': csrfToken } : {}),
        },
        body: JSON.stringify({
          username: username.trim(),
          password,
        }),
      });

      if (response.ok) {
        sessionStorage.setItem('mindcoz_user', username.trim());
        setFeedback({ type: 'success', text: 'Signed in successfully. Opening your workspace...' });
        setTimeout(() => navigateTo(ROUTES.DASHBOARD), 450);
      } else {
        const data = await response.json().catch(() => ({}));
        setFeedback({
          type: 'error',
          text: data.error || 'Invalid username or password.',
        });
      }
    } catch {
      setFeedback({
        type: 'info',
        text: 'Django authentication server is offline. You can still preview the telemetry and AI workspace below.',
      });
    } finally {
      setSubmitting(false);
    }
  };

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
              <span className="landing-section-tag">Welcome Back</span>
              <h1>Login to MindCoZ</h1>
              <p>Access your AI emotional companion, pulse telemetry, and ESP32-CAM workspace.</p>
            </div>

            <form className="landing-auth-form" onSubmit={handleSubmit} noValidate>
              <div className="landing-form-group">
                <label className="landing-form-label" htmlFor="login-username">
                  Username or Student ID
                </label>
                <div className="landing-input-wrap">
                  <User size={17} className="landing-input-icon" />
                  <input
                    id="login-username"
                    type="text"
                    className="landing-input"
                    placeholder="Enter your username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    autoComplete="username"
                  />
                </div>
              </div>

              <div className="landing-form-group">
                <label className="landing-form-label" htmlFor="login-password">
                  Password
                </label>
                <div className="landing-input-wrap">
                  <Lock size={17} className="landing-input-icon" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    className="landing-input"
                    style={{ paddingRight: '42px' }}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    className="landing-input-action"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              {feedback && (
                <div className={`landing-auth-alert ${feedback.type}`} role="status">
                  {feedback.text}
                </div>
              )}

              <button
                type="submit"
                className="landing-btn-primary landing-btn-full"
                disabled={submitting}
              >
                <span>{submitting ? 'Signing In...' : 'Login'}</span>
                <ArrowRight size={18} />
              </button>
            </form>

            <div className="landing-auth-divider">or</div>

            <button
              type="button"
              className="landing-btn-secondary landing-btn-full"
              onClick={() => navigateTo(ROUTES.DASHBOARD)}
            >
              <span>Continue to Workspace</span>
            </button>

            <p className="landing-auth-switch">
              New to MindCoZ?{' '}
              <a href={ROUTES.SIGNUP} onClick={(e) => handleLinkClick(e, ROUTES.SIGNUP)}>
                Get Started
              </a>
            </p>
          </div>
        </div>
      </section>

      <PublicFooter onNavigate={navigateTo} />
    </div>
  );
}
