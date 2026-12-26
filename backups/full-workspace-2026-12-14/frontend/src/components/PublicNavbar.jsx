import React, { useEffect, useState } from 'react';
import { ArrowRight, LogOut, Menu, X } from 'lucide-react';
import { ROUTES, isModifiedEvent } from '../utils/routing';
import mindcozLogo from '../assets/mindcoz-logo-transparent.png2.jpeg';
import { logout } from '../services/api';
const PRIMARY_NAV_ITEMS = [
  { label: 'Home', path: ROUTES.HOME },
  { label: 'About', path: ROUTES.ABOUT },
  { label: 'Features', path: ROUTES.FEATURES },
  { label: 'How It Works', path: ROUTES.HOW_IT_WORKS },
];

export default function PublicNavbar({ currentPath, onNavigate }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');

  useEffect(() => {
    let ignore = false;
    fetch('/api/history', {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    }).then((response) => {
      if (!ignore) setIsAuthenticated(response.ok);
    }).catch(() => {
      if (!ignore) setIsAuthenticated(false);
    });

    return () => {
      ignore = true;
    };
  }, [currentPath]);

  const handleLogout = async () => {
    setLoggingOut(true);
    setLogoutError('');
    const result = await logout();
    setLoggingOut(false);
    if (!result.success && result.statusCode !== 401) {
      setLogoutError('Sign out failed. Check your connection and try again.');
      return;
    }
    sessionStorage.removeItem('mindcoz_user');
    setIsAuthenticated(false);
    setMobileMenuOpen(false);
    if (onNavigate) onNavigate(ROUTES.LOGIN);
  };

  const handleLinkClick = (event, path) => {
    if (isModifiedEvent(event)) return;
    event.preventDefault();
    setMobileMenuOpen(false);
    if (onNavigate) {
      onNavigate(path);
    }
  };

  return (
    <header className="landing-navbar">
      <div className="landing-container landing-navbar-inner">
        <a
          href={ROUTES.HOME}
          className="landing-brand"
          onClick={(e) => handleLinkClick(e, ROUTES.HOME)}
        >
          <img
            src={mindcozLogo}
            alt="MindCoZ Logo"
            className="landing-brand-logo"
          />
        </a>

        <nav className="landing-nav-links" aria-label="Primary navigation">
          {PRIMARY_NAV_ITEMS.map((item) => (
            <a
              key={item.path}
              href={item.path}
              className={`landing-nav-link ${currentPath === item.path ? 'active' : ''}`}
              onClick={(e) => handleLinkClick(e, item.path)}
              aria-current={currentPath === item.path ? 'page' : undefined}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="landing-nav-actions">
          <a
            href={isAuthenticated ? ROUTES.DASHBOARD : ROUTES.LOGIN}
            className={`landing-nav-link landing-nav-login ${currentPath === (isAuthenticated ? ROUTES.DASHBOARD : ROUTES.LOGIN) ? 'active' : ''}`}
            onClick={(e) => handleLinkClick(e, isAuthenticated ? ROUTES.DASHBOARD : ROUTES.LOGIN)}
            aria-current={currentPath === (isAuthenticated ? ROUTES.DASHBOARD : ROUTES.LOGIN) ? 'page' : undefined}
          >
            {isAuthenticated ? 'Dashboard' : 'Login'}
          </a>

          {isAuthenticated ? (
            <button
              type="button"
              className="landing-btn-primary landing-btn-sm"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              <LogOut size={16} />
              <span>{loggingOut ? 'Signing out…' : 'Logout'}</span>
            </button>
          ) : (
            <a
              href={ROUTES.REGISTER}
              className="landing-btn-primary landing-btn-sm"
              onClick={(e) => handleLinkClick(e, ROUTES.REGISTER)}
              aria-current={currentPath === ROUTES.REGISTER ? 'page' : undefined}
            >
              <span>Get Started</span>
              <ArrowRight size={16} />
            </a>
          )}

          <button
            type="button"
            className="landing-mobile-toggle"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {logoutError && <p className="landing-navbar-error" role="alert">{logoutError}</p>}

      {mobileMenuOpen && (
        <div className="landing-mobile-menu">
          {PRIMARY_NAV_ITEMS.map((item) => (
            <a
              key={item.path}
              href={item.path}
              className={`landing-mobile-link ${currentPath === item.path ? 'active' : ''}`}
              onClick={(e) => handleLinkClick(e, item.path)}
              aria-current={currentPath === item.path ? 'page' : undefined}
            >
              {item.label}
            </a>
          ))}

          <a
            href={isAuthenticated ? ROUTES.DASHBOARD : ROUTES.LOGIN}
            className={`landing-mobile-link ${currentPath === (isAuthenticated ? ROUTES.DASHBOARD : ROUTES.LOGIN) ? 'active' : ''}`}
            onClick={(e) => handleLinkClick(e, isAuthenticated ? ROUTES.DASHBOARD : ROUTES.LOGIN)}
            aria-current={currentPath === (isAuthenticated ? ROUTES.DASHBOARD : ROUTES.LOGIN) ? 'page' : undefined}
          >
            {isAuthenticated ? 'Dashboard' : 'Login'}
          </a>

          {isAuthenticated ? (
            <button
              type="button"
              className="landing-btn-primary landing-btn-full"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              <LogOut size={16} />
              <span>{loggingOut ? 'Signing out…' : 'Logout'}</span>
            </button>
          ) : (
            <a
              href={ROUTES.REGISTER}
              className="landing-btn-primary landing-btn-full"
              onClick={(e) => handleLinkClick(e, ROUTES.REGISTER)}
            >
              <span>Get Started</span>
              <ArrowRight size={16} />
            </a>
          )}
        </div>
      )}
    </header>
  );
}