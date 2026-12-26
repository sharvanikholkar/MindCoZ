export const ROUTES = {
  HOME: '/',
  ABOUT: '/about',
  FEATURES: '/features',
  HOW_IT_WORKS: '/how-it-works',
  LOGIN: '/login',
  SIGNUP: '/signup',
  REGISTER: '/register',
  DASHBOARD: '/dashboard',
  AI_COMPANION: '/ai-companion',
  DUAL_SENSOR: '/dual-sensor',
  ESP32_CAM: '/esp32-cam',
  SENSOR_ACTIVITY: '/sensor-activity',
  MOOD_TRACKING: '/mood-tracking',
  PROFILE: '/profile',
  EMOTIONAL_INSIGHTS: '/emotional-insights',
  BREATHING_ACTIVITY: '/breathing-activity',
};

const VALID_ROUTES = new Set(Object.values(ROUTES));
const LEGACY_ALIASES = new Map([
  ['/chat', '/ai-companion'],
  ['/sensor', '/dual-sensor'],
  ['/camera', '/esp32-cam'],
  ['/workspace', '/dashboard'],
]);

/**
 * Normalizes a browser pathname to a known MindCoZ route.
 */
export function normalizePath(pathname) {
  if (!pathname || pathname === '/') {
    return ROUTES.HOME;
  }

  const trimmed = pathname.replace(/\/+$/, '') || '/';

  if (LEGACY_ALIASES.has(trimmed)) {
    return LEGACY_ALIASES.get(trimmed);
  }

  return VALID_ROUTES.has(trimmed) ? trimmed : ROUTES.HOME;
}

/**
 * Returns true when a click event uses modifier keys or non-primary button.
 */
export function isModifiedEvent(event) {
  return (
    event.metaKey ||
    event.altKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.button !== 0
  );
}
