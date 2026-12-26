import React, { useState } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';
import { ROUTES, isModifiedEvent } from '../utils/routing';
import mindcozLogo from '../assets/mindcoz-logo-transparent.png2.jpeg';
const PRIMARY_NAV_ITEMS = [
  { label: 'Home', path: ROUTES.HOME },
  { label: 'About', path: ROUTES.ABOUT },
  { label: 'Features', path: ROUTES.FEATURES },
  { label: 'How It Works', path: ROUTES.HOW_IT_WORKS },
];

export default function PublicNavbar({ currentPath, onNavigate }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
            href={ROUTES.LOGIN}
            className={`landing-nav-link landing-nav-login ${currentPath === ROUTES.LOGIN ? 'active' : ''}`}
            onClick={(e) => handleLinkClick(e, ROUTES.LOGIN)}
            aria-current={currentPath === ROUTES.LOGIN ? 'page' : undefined}
          >
            Login
          </a>

          <a
            href={ROUTES.SIGNUP}
            className="landing-btn-primary landing-btn-sm"
            onClick={(e) => handleLinkClick(e, ROUTES.SIGNUP)}
            aria-current={currentPath === ROUTES.SIGNUP ? 'page' : undefined}
          >
            <span>Get Started</span>
            <ArrowRight size={16} />
          </a>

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
            href={ROUTES.LOGIN}
            className={`landing-mobile-link ${currentPath === ROUTES.LOGIN ? 'active' : ''}`}
            onClick={(e) => handleLinkClick(e, ROUTES.LOGIN)}
            aria-current={currentPath === ROUTES.LOGIN ? 'page' : undefined}
          >
            Login
          </a>

          <a
            href={ROUTES.SIGNUP}
            className="landing-btn-primary landing-btn-full"
            onClick={(e) => handleLinkClick(e, ROUTES.SIGNUP)}
          >
            <span>Get Started</span>
            <ArrowRight size={16} />
          </a>
        </div>
      )}
    </header>
  );
}