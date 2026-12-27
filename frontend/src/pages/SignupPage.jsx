import { NameInput, PhoneField } from "../components/ValidatedInputs";
import React, { useState } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  User,
  UserRound,
} from "lucide-react";
import bgWaveImage from "../assets/background13.jpeg";
import PublicNavbar from "../components/PublicNavbar";
import PublicFooter from "../components/PublicFooter";
import { registerAccount, studentRequest } from "../services/api";
import { ROUTES } from "../utils/routing";
import "./LandingPage.css";

export default function SignupPage({
  currentPath = ROUTES.REGISTER,
  onNavigate,
}) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [otp, setOtp] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [sending, setSending] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [codeError, setCodeError] = useState("");
  const normalized = email.trim().toLowerCase();
  const codeSent = Boolean(sentTo && sentTo === normalized);
  React.useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  async function requestCode(event) {
    const input = event.currentTarget.form.elements.namedItem("signup-email");
    if (!input.reportValidity()) return;
    setSending(true);
    setFeedback(null);
    setCodeError("");
    const result = await studentRequest("/register/code", "POST", {
      email: normalized,
    });
    setSending(false);
    if (!result.sent)
      return setCodeError(result.error || "Could not send code.");
    setOtp("");
    setSentTo(normalized);
    setSeconds(result.retry_after);
  }

  const checks = [
    ["At least 8 characters", Array.from(password).length >= 8],
    ["Uppercase letter", /\p{Lu}/u.test(password)],
    ["Lowercase letter", /\p{Ll}/u.test(password)],
    ["Number (0-9)", /[0-9]/.test(password)],
    ["Special character (! @ # $)", /[\p{P}\p{S}]/u.test(password)],
  ];
  const strong = checks.every(([, passed]) => passed);
  const navigateTo = (path) => onNavigate?.(path);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!codeSent || otp.length !== 6) {
      setCodeError("Request a code and enter all six digits.");
      return;
    }
    if (!strong) {
      setFeedback({
        type: "error",
        text: "Complete the password requirements below the password field.",
      });
      return;
    }
    if (password !== confirmPassword) {
      setFeedback({ type: "error", text: "Passwords do not match." });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    const result = await registerAccount({
      fullName: fullName.trim(),
      otp,
      phone: new FormData(event.currentTarget).get("phone"),
      email: email.trim(),
      username: username.trim(),
      password,
      confirmPassword,
    });
    setSubmitting(false);

    if (!result.success) {
      setFeedback({ type: "error", text: result.error });
      return;
    }

    sessionStorage.setItem("mindcoz_user", result.username || username.trim());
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
              <p>
                Set up your MindCoZ student account and start with a calmer
                check-in.
              </p>
            </div>

            <form className="landing-auth-form" onSubmit={handleSubmit}>
              <div className="landing-form-group">
                <label
                  className="landing-form-label"
                  htmlFor="signup-full-name"
                >
                  Full name
                </label>
                <div className="landing-input-wrap">
                  <User size={17} className="landing-input-icon" />
                  <NameInput
                    id="signup-full-name"
                    className="landing-input"
                    type="text"
                    autoComplete="name"
                    placeholder="Your name"
                    value={fullName}
                    onChange={setFullName}
                    maxLength={301}
                    required
                  />
                </div>
              </div>

              <div className="landing-form-group">
                <label className="landing-form-label" htmlFor="signup-email">
                  Email address
                </label>
                <div className="landing-input-wrap">
                  <Mail size={17} className="landing-input-icon" />
                  <input
                    id="signup-email"
                    className="landing-input"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    disabled={sending}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setOtp("");
                      setCodeError("");
                      setFeedback(null);
                    }}
                    maxLength={254}
                    required
                  />
                </div>
                <button
                  type="button"
                  className="email-code-button"
                  disabled={sending || submitting || seconds > 0}
                  onClick={requestCode}
                >
                  {sending
                    ? "Sending..."
                    : seconds
                      ? "Resend in " + seconds + "s"
                      : codeSent
                        ? "Resend code"
                        : "Send verification code"}
                </button>
                {codeError && (
                  <small
                    role="alert"
                    className="live-validation"
                    data-state="fail"
                  >
                    {codeError}
                  </small>
                )}
                {codeSent && (
                  <>
                    <label className="landing-form-label" htmlFor="signup-otp">
                      Email verification code
                    </label>
                    <input
                      id="signup-otp"
                      className="landing-input account-phone"
                      required
                      autoComplete="one-time-code"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      placeholder="6-digit code"
                      value={otp}
                      onChange={(e) => {
                        setOtp(e.target.value.replace(/[^0-9]/g, ""));
                        setCodeError("");
                        setFeedback(null);
                      }}
                    />
                    <small role="status" className="live-validation">
                      Check your inbox and spam folder. The code expires in 10
                      minutes.
                    </small>
                  </>
                )}
              </div>

              <div className="landing-form-group">
                <label className="landing-form-label" htmlFor="signup-username">
                  Username
                </label>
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

              <PhoneField required className="landing-input account-phone" />
              <div className="landing-form-group">
                <label className="landing-form-label" htmlFor="signup-password">
                  Password
                </label>
                <div className="landing-input-wrap">
                  <Lock size={17} className="landing-input-icon" />
                  <input
                    id="signup-password"
                    aria-describedby="password-checks"
                    aria-invalid={!!password && !strong}
                    className="landing-input"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Create a password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    minLength={8}
                    maxLength={1024}
                    required
                    style={{ paddingRight: "44px" }}
                  />
                  <button
                    type="button"
                    className="landing-input-action"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
                <ul
                  id="password-checks"
                  className="password-checks"
                  aria-live="polite"
                  aria-label="Password requirements"
                >
                  {checks.map(([label, passed]) => (
                    <li
                      key={label}
                      className="live-validation"
                      data-state={passed ? "pass" : password ? "fail" : "idle"}
                    >
                      <span aria-hidden="true">
                        {passed ? "\u2713" : password ? "\u00d7" : "\u2022"}
                      </span>
                      <span className="sr-only">
                        {passed ? "Met: " : "Required: "}
                      </span>
                      {label}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="landing-form-group">
                <label
                  className="landing-form-label"
                  htmlFor="signup-confirm-password"
                >
                  Confirm password
                </label>
                <div className="landing-input-wrap">
                  <Lock size={17} className="landing-input-icon" />
                  <input
                    id="signup-confirm-password"
                    aria-describedby="match-check"
                    aria-invalid={
                      !!confirmPassword && confirmPassword !== password
                    }
                    className="landing-input"
                    type={showConfirmPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Enter your password again"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    maxLength={1024}
                    required
                    style={{ paddingRight: "44px" }}
                  />
                  <button
                    type="button"
                    className="landing-input-action"
                    onClick={() =>
                      setShowConfirmPassword((visible) => !visible)
                    }
                    aria-label={
                      showConfirmPassword
                        ? "Hide confirmation"
                        : "Show confirmation"
                    }
                  >
                    {showConfirmPassword ? (
                      <EyeOff size={17} />
                    ) : (
                      <Eye size={17} />
                    )}
                  </button>
                </div>
                <small
                  id="match-check"
                  className="live-validation"
                  aria-live="polite"
                  data-state={confirmPassword === password ? "pass" : "fail"}
                >
                  {confirmPassword &&
                    (confirmPassword === password
                      ? "Passwords match"
                      : "Passwords do not match")}
                </small>
              </div>

              {feedback && (
                <div
                  className={`landing-auth-alert ${feedback.type}`}
                  role="alert"
                >
                  {feedback.text}
                </div>
              )}

              <button
                type="submit"
                className="landing-btn-primary landing-btn-full"
                disabled={
                  submitting || sending || !codeSent || otp.length !== 6
                }
              >
                <span>
                  {submitting ? "Creating account…" : "Create account"}
                </span>
                <ArrowRight size={18} />
              </button>
            </form>

            <div className="signup-security-note">
              <ShieldCheck size={17} />
              <span>
                Your password is stored securely. Password strength requirements
                are checked before account creation.
              </span>
            </div>

            <p className="landing-auth-switch">
              Already have an account?{" "}
              <button type="button" onClick={() => navigateTo(ROUTES.LOGIN)}>
                Sign in
              </button>
            </p>
          </div>
        </div>
      </section>
      <PublicFooter onNavigate={navigateTo} />
    </div>
  );
}
