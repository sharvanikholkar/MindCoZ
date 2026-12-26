import React, { useCallback, useEffect, useState } from 'react';
import LandingPage from './pages/LandingPage';
import AboutPage from './pages/AboutPage';
import FeaturesPage from './pages/FeaturesPage';
import HowItWorksPage from './pages/HowItWorksPage';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import DashboardPage from './pages/DashboardPage';
import ProfilePage from './pages/ProfilePage';
import BreathingActivityPage from './pages/BreathingActivityPage';
import AICompanionPage from './pages/AICompanionPage';
import DualSensorPage from './pages/DualSensorPage';
import Esp32CamPage from './pages/Esp32CamPage';
import SensorActivityPage from './pages/SensorActivityPage';
import MoodTrackingPage from './pages/MoodTrackingPage';
import EmotionalInsightsPage from './pages/EmotionalInsightsPage';
import { ROUTES, normalizePath } from './utils/routing';


export default function App() {
  const [currentPath, setCurrentPath] = useState(() => normalizePath(window.location.pathname));

  useEffect(() => {
    const handlePopState = () => setCurrentPath(normalizePath(window.location.pathname));
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((targetPath) => {
    const nextPath = normalizePath(targetPath);
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setCurrentPath(nextPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  if (currentPath === ROUTES.HOME) {
    return (
      <LandingPage
        currentPath={currentPath}
        onNavigate={navigate}
        onGetStarted={() => navigate(ROUTES.REGISTER)}
      />
    );
  }

  if (currentPath === ROUTES.ABOUT) {
    return <AboutPage currentPath={currentPath} onNavigate={navigate} />;
  }

  if (currentPath === ROUTES.FEATURES) {
    return <FeaturesPage currentPath={currentPath} onNavigate={navigate} />;
  }

  if (currentPath === ROUTES.HOW_IT_WORKS) {
    return <HowItWorksPage currentPath={currentPath} onNavigate={navigate} />;
  }

  if (currentPath === ROUTES.LOGIN) {
    return <LoginPage currentPath={currentPath} onNavigate={navigate} />;
  }

  if (currentPath === ROUTES.SIGNUP || currentPath === ROUTES.REGISTER) {
    return <SignupPage currentPath={currentPath} onNavigate={navigate} />;
  }

  if (currentPath === ROUTES.DASHBOARD) {
    return (
      <DashboardPage
        currentPath={currentPath}
        onNavigate={navigate}
      />
    );
  }

  if (currentPath === ROUTES.AI_COMPANION) {
    return <AICompanionPage onNavigate={navigate} />;
  }

  if (currentPath === ROUTES.DUAL_SENSOR) {
    return <DualSensorPage onNavigate={navigate} />;
  }

  if (currentPath === ROUTES.ESP32_CAM) {
    return <Esp32CamPage onNavigate={navigate} />;
  }

  if (currentPath === ROUTES.SENSOR_ACTIVITY) {
    return <SensorActivityPage onNavigate={navigate} />;
  }

  if (currentPath === ROUTES.MOOD_TRACKING) {
    return <MoodTrackingPage onNavigate={navigate} />;
  }

  if (currentPath === ROUTES.PROFILE) {
    return (
      <ProfilePage
        currentPath={currentPath}
        onNavigate={navigate}
      />
    );
  }

  if (currentPath === ROUTES.EMOTIONAL_INSIGHTS) {
    return <EmotionalInsightsPage onNavigate={navigate} />;
  }

  if (currentPath === ROUTES.BREATHING_ACTIVITY) {
    return (
      <BreathingActivityPage
        currentPath={currentPath}
        onNavigate={navigate}
      />
    );
  }

  return <DashboardPage currentPath={ROUTES.DASHBOARD} onNavigate={navigate} />;
}
