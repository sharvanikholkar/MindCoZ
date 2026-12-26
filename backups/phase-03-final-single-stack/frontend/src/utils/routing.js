export const ROUTES = {
  HOME: '/',
  ABOUT: '/about',
  FEATURES: '/features',
  HOW_IT_WORKS: '/how-it-works',
  LOGIN: '/login',
  SIGNUP: '/signup',
  DASHBOARD: '/dashboard',
  WORKSPACE: '/workspace',
  MOOD_TRACKING: '/mood-tracking',
  PROFILE: '/profile',
  EMOTIONAL_INSIGHTS: '/emotional-insights',
  BREATHING_ACTIVITY: '/breathing-activity',
};

const VALID_ROUTES = new Set(Object.values(ROUTES));
const WORKSPACE_ALIASES = new Set(['/chat', '/sensor', '/camera']);

/**
 * Normalizes a browser pathname to a known MindCoZ route.
 */
export function normalizePath(pathname) {
  if (!pathname || pathname === '/') {
    return ROUTES.HOME;
  }

  const trimmed = pathname.replace(/\/+$/, '') || '/';

  if (WORKSPACE_ALIASES.has(trimmed)) {
    return ROUTES.WORKSPACE;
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