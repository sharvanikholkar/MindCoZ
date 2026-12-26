import React, { useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  User,
  UserRound,
} from 'lucide-react';
import bgWaveImage from '../assets/background12.jpeg';
import PublicNavbar from '../components/PublicNavbar';
import PublicFooter from '../components/PublicFooter';
import { registerAccount } from '../services/api';
import { ROUTES } from '../utils/routing';
import './LandingPage.css';

export default function SignupPage({ currentPath = ROUTES.REGISTER, onNavigate }) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const navigateTo = (path) => onNavigate?.(path);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (password !== confirmPassword) {
      setFeedback({ type: 'error', text: 'Passwords do not match.' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    const result = await registerAccount({
      fullName: fullName.trim(),
      email: email.trim(),
      username: username.trim(),
      password,
      confirmPassword,
    });
    setSubmitting(false);

    if (!result.success) {
      setFeedback({ type: 'error', text: result.error });
      return;
    }

    sessionStorage.setItem('mindcoz_user', result.username || username.trim());
    navigateTo(ROUTES.DASHBOARD);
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
        <div className="landing-container landing-auth-wrap signup-auth-wrap">
          <div className="landing-auth-card signup-auth-card">
            <div className="landing-auth-head">
              <span className="landing-section-tag">Your wellbeing space</span>
              <h1>Create your account</h1>
              <p>Set up your MindCoZ student account and start with a calmer check-in.</p>
            </div>

            <form className="landing-auth-form" onSubmit={handleSubmit}>
              <div className="landing-form-group">
                <label className="landing-form-label" htmlFor="signup-full-name">Full name</label>
                <div className="landing-input-wrap">
                  <User size={17} className="landing-input-icon" />
                  <input
                    id="signup-full-name"
                    className="landing-input"
                    type="text"
                    autoComplete="name"
                    placeholder="Your name"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    maxLength={301}
                    required
                  />
                </div>
              </div>

              <div className="landing-form-group">
                <label className="landing-form-label" htmlFor="signup-email">Email address</label>
                <div className="landing-input-wrap">
                  <Mail size={17} className="landing-input-icon" />
                  <input
                    id="signup-email"
                    className="landing-input"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    maxLength={254}
                    required
                  />
                </div>
              </div>

              <div className="landing-form-group">
                <label className="landing-form-label" htmlFor="signup-username">Username</label>
                <div className="landing-input-wrap">
                  <UserRound size={17} className="landing-input-icon" />
                  <input
                    id="signup-username"
                    className="landing-input"
                    type="text"
                    autoComplete="username"
                    placeholder="Choose a username"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    maxLength={150}
                    required
                  />
                </div>
              </div>

              <div className="landing-form-group">
                <label className="landing-form-label" htmlFor="signup-password">Password</label>
                <div className="landing-input-wrap">
                  <Lock size={17} className="landing-input-icon" />
                  <input
                    id="signup-password"
                    className="landing-input"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Create a password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    minLength={8}
                    maxLength={1024}
                    required
                    style={{ paddingRight: '44px' }}
                  />
                  <button
                    type="button"
                    className="landing-input-action"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <div className="landing-form-group">
                <label className="landing-form-label" htmlFor="signup-confirm-password">Confirm password</label>
                <div className="landing-input-wrap">
                  <Lock size={17} className="landing-input-icon" />
                  <input
                    id="signup-confirm-password"
                    className="landing-input"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Enter your password again"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    maxLength={1024}
                    required
                    style={{ paddingRight: '44px' }}
                  />
                  <button
                    type="button"
                    className="landing-input-action"
                    onClick={() => setShowConfirmPassword((visible) => !visible)}
                    aria-label={showConfirmPassword ? 'Hide confirmation' : 'Show confirmation'}
                  >
                    {showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              {feedback && (
                <div className={`landing-auth-alert ${feedback.type}`} role="alert">
                  {feedback.text}
                </div>
              )}

              <button
                type="submit"
                className="landing-btn-primary landing-btn-full"
                disabled={submitting}
              >
                <span>{submitting ? 'Creating account…' : 'Create account'}</span>
                <ArrowRight size={18} />
              </button>
            </form>

            <div className="signup-security-note">
              <ShieldCheck size={17} />
              <span>Your password is stored securely. Password strength requirements are checked before account creation.</span>
            </div>

            <p className="landing-auth-switch">
              Already have an account?{' '}
              <button type="button" onClick={() => navigateTo(ROUTES.LOGIN)}>Sign in</button>
            </p>
          </div>
        </div>
      </section>
      <PublicFooter onNavigate={navigateTo} />
    </div>
  );
}
