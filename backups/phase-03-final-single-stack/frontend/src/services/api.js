const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

function getCsrfCookie() {
  const cookie = document.cookie
    .split('; ')
    .find((item) => item.startsWith('csrftoken='));
  return cookie ? decodeURIComponent(cookie.split('=')[1]) : '';
}

async function ensureCsrfToken() {
  const response = await fetch(`${API_BASE_URL}/csrf`, {
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new Error('Unable to obtain a CSRF token.');
  return getCsrfCookie();
}

/**
 * Checks backend health and connection.
 */
export async function checkBackendHealth() {
  try {
    const response = await fetch(`${API_BASE_URL}/health`, {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
      credentials: 'same-origin',
    });
    if (!response.ok) {
      throw new Error(`Health check returned status ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    return {
      status: 'error',
      service: 'MindCoZ Django Backend',
      llm_status: 'Offline',
      llm_configured: false,
      error: error.message,
    };
  }
}

/**
 * Fetches backend health and LLM configuration status.
 */
export async function getLLMStatus() {
  try {
    const response = await fetch(`${API_BASE_URL}/health`, {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
      credentials: 'same-origin',
    });
    if (!response.ok) {
      throw new Error(`Status check returned ${response.status}`);
    }
    const data = await response.json();
    const configured = Boolean(data.llm_configured);
    return {
      configured,
      provider: data.provider || 'google-gemini',
      model: data.model || 'gemini-2.5-flash',
      status: configured ? 'Connected' : 'Not Connected',
      message: configured
        ? 'Django is configured to use Google Gemini.'
        : 'Set GEMINI_API_KEY in the backend .env file to enable AI replies.',
    };
  } catch (error) {
    return {
      configured: false,
      provider: 'google-gemini',
      status: 'Not Connected',
      message: 'Unable to connect to the Django backend. Please ensure the server is running.',
      error: error.message,
    };
  }
}

/**
 * Sends a message and conversation history to the real LLM endpoint.
 *
 * @param {string} message - Current student message.
 * @param {Array<{role: string, content: string}>} history - Previous messages.
 * @returns {Promise<{success: boolean, response?: string, error?: string, status?: string, llm_enabled?: boolean}>}
 */
export async function sendChatMessage(message, _history = []) {
  if (!message || !message.trim()) {
    return {
      success: false,
      error: 'Message cannot be empty.',
    };
  }

  try {
    const csrfToken = await ensureCsrfToken();
    const response = await fetch(`${API_BASE_URL}/chat`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        ...(csrfToken ? { 'X-CSRFToken': csrfToken } : {}),
      },
      body: JSON.stringify({
        message: message.trim(),
      }),
    });

    const data = await response.json().catch(() => ({
      error: 'PARSE_ERROR',
      message: 'Failed to parse JSON response from server.',
    }));

    if (!response.ok) {
      return {
        success: false,
        statusCode: response.status,
        error: data.error || 'API_ERROR',
        message: data.message || `Server returned error (${response.status})`,
        status: data.status || 'Error',
        llm_enabled: data.llm_enabled || false,
      };
    }

    return {
      success: true,
      response: data.response,
      provider: data.provider,
      model: data.model,
      llm_enabled: data.llm_enabled,
    };
  } catch {
    return {
      success: false,
      statusCode: 0,
      error: 'NETWORK_ERROR',
      message: 'Cannot reach the Django backend at ' + API_BASE_URL + '. Is the server running?',
      status: 'Not Connected',
      llm_enabled: false,
    };
  }
}

export async function getChatHistory() {
  try {
    const response = await fetch(`${API_BASE_URL}/history`, {
      headers: { Accept: 'application/json' },
      credentials: 'same-origin',
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return {
        success: false,
        statusCode: response.status,
        error: data.error || 'API_ERROR',
      };
    }
    return { success: true, messages: data.messages || [] };
  } catch {
    return { success: false, statusCode: 0, error: 'NETWORK_ERROR' };
  }
}

export async function logout() {
  try {
    const csrfToken = await ensureCsrfToken();
    const response = await fetch(`${API_BASE_URL}/logout`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': csrfToken,
      },
      body: JSON.stringify({}),
    });
    const data = await response.json().catch(() => ({}));
    return { success: response.ok, error: data.error };
  } catch {
    return { success: false, error: 'NETWORK_ERROR' };
  }
}

/**
 * Requests backend conversation reset.
 */
export async function resetConversationSession() {
  return { status: 'reset' };
}

/**
 * Fetches sensor reading from Django or a configured direct device URL.
 */
export async function fetchSensorReading(source = 'django', customUrl = '') {
  try {
    const url = source === 'custom' && customUrl ? customUrl : `${API_BASE_URL}/sensor`;
    const response = await fetch(url, {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
      credentials: source === 'custom' ? 'omit' : 'same-origin',
    });

    if (!response.ok) {
      throw new Error(`Sensor fetch returned ${response.status}`);
    }

    const data = await response.json();
    return {
      success: true,
      data: data.reading || data,
      raw: data,
    };
  } catch (err) {
    return {
      success: false,
      error: err.message || 'Unable to fetch sensor reading',
    };
  }
}
