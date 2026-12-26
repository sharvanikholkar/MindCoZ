import React from 'react';
import { ArrowLeft, LayoutDashboard, LogIn, LogOut } from 'lucide-react';
import mindcozLogo from '../assets/mindcoz-logo-transparent.png2.jpeg';
import { ROUTES } from '../utils/routing';
import './ModuleHeader.css';

export default function ModuleHeader({
  title,
  onNavigate,
  isAuthenticated = false,
  onLogout,
}) {
  const goBack = () => {
    if (window.history.length > 1) {
      window.history.back();
      return;
    }
    onNavigate?.(ROUTES.DASHBOARD);
  };

  return (
    <header className="module-header">
      <div className="module-header-inner">
        <button type="button" className="module-brand" onClick={() => onNavigate?.(ROUTES.DASHBOARD)}>
          <img src={mindcozLogo} alt="MindCoZ" />
        </button>

        <div className="module-header-actions">
          <button type="button" className="module-nav-button" onClick={goBack}>
            <ArrowLeft size={17} />
            <span>Back</span>
          </button>
          <button type="button" className="module-nav-button module-nav-primary" onClick={() => onNavigate?.(ROUTES.DASHBOARD)}>
            <LayoutDashboard size={17} />
            <span>Dashboard</span>
          </button>
          {isAuthenticated ? (
            <button type="button" className="module-nav-button" onClick={onLogout}>
              <LogOut size={17} />
              <span>Sign Out</span>
            </button>
          ) : (
            <button type="button" className="module-nav-button" onClick={() => onNavigate?.(ROUTES.LOGIN)}>
              <LogIn size={17} />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </div>
      {title && <div className="module-header-title">{title}</div>}
    </header>
  );
}
