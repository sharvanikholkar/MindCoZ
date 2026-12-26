import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import bgWaveImage from '../assets/background12.jpeg';
import PublicNavbar from '../components/PublicNavbar';
import PublicFooter from '../components/PublicFooter';
import { ROUTES, isModifiedEvent } from '../utils/routing';
import './LandingPage.css';

export default function SignupPage({ currentPath = ROUTES.SIGNUP, onNavigate }) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [created, setCreated] = useState(false);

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

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!fullName.trim() || !email.trim() || !password) {
      setFeedback({ type: 'error', text: 'Please fill in your name, email, and password.' });
      return;
    }
    if (password.length < 6) {
      setFeedback({ type: 'error', text: 'Password must be at least 6 characters long.' });
      return;
    }
    if (password !== confirmPassword) {
      setFeedback({ type: 'error', text: 'Passwords do not match.' });
      return;
    }

    sessionStorage.setItem(
      'mindcoz_profile',
      JSON.stringify({ name: fullName.trim(), email: email.trim() }),
    );
    setCreated(true);
    setFeedback({
      type: 'success',
      text: `Welcome, ${fullName.trim()}! Your student workspace profile is ready. Note: server-side Django accounts are provisioned by an administrator.`,
    });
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
              <span className="landing-section-tag">Get Started</span>
              <h1>Create Your MindCoZ Account</h1>
              <p>Join MindCoZ for calm AI study support, mood reflection, and live sensor awareness.</p>
            </div>

            <form className="landing-auth-form" onSubmit={handleSubmit} noValidate>
              <div className="landing-form-group">
                <label className="landing-form-label" htmlFor="signup-name">
                  Full Name
                </label>
                <div className="landing-input-wrap">
                  <User size={17} className="landing-input-icon" />
                  <input
                    id="signup-name"
                    type="text"
                    className="landing-input"
                    placeholder="Enter your full name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    autoComplete="name"
                  />
                </div>
              </div>

              <div className="landing-form-group">
                <label className="landing-form-label" htmlFor="signup-email">
                  Email Address
                </label>
                <div className="landing-input-wrap">
                  <Mail size={17} className="landing-input-icon" />
                  <input
                    id="signup-email"
                    type="email"
                    className="landing-input"
                    placeholder="student@university.edu"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                  />
                </div>
              </div>

              <div className="landing-form-group">
                <label className="landing-form-label" htmlFor="signup-password">
                  Password
                </label>
                <div className="landing-input-wrap">
                  <Lock size={17} className="landing-input-icon" />
                  <input
                    id="signup-password"
                    type={showPassword ? 'text' : 'password'}
                    className="landing-input"
                    style={{ paddingRight: '42px' }}
                    placeholder="At least 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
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

              <div className="landing-form-group">
                <label className="landing-form-label" htmlFor="signup-confirm">
                  Confirm Password
                </label>
                <div className="landing-input-wrap">
                  <Lock size={17} className="landing-input-icon" />
                  <input
                    id="signup-confirm"
                    type={showPassword ? 'text' : 'password'}
                    className="landing-input"
                    placeholder="Re-enter your password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                  />
                </div>
              </div>

              {feedback && (
                <div className={`landing-auth-alert ${feedback.type}`} role="status">
                  {feedback.text}
                </div>
              )}

              {created ? (
                <button
                  type="button"
                  className="landing-btn-primary landing-btn-full"
                  onClick={() => navigateTo(ROUTES.DASHBOARD)}
                >
                  <span>Open MindCoZ Workspace</span>
                  <ArrowRight size={18} />
                </button>
              ) : (
                <button type="submit" className="landing-btn-primary landing-btn-full">
                  <span>Create Account</span>
                  <ArrowRight size={18} />
                </button>
              )}
            </form>

            {!created && (
              <>
                <div className="landing-auth-divider">or</div>
                <button
                  type="button"
                  className="landing-btn-secondary landing-btn-full"
                  onClick={() => navigateTo(ROUTES.DASHBOARD)}
                >
                  <span>Open Workspace Directly</span>
                </button>
              </>
            )}

            <p className="landing-auth-switch">
              Already have an account?{' '}
              <a href={ROUTES.LOGIN} onClick={(e) => handleLinkClick(e, ROUTES.LOGIN)}>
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
