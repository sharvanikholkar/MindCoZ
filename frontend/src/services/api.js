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

export async function registerAccount({ fullName, otp, phone, email, username, password, confirmPassword }) {
  try {
    const csrfToken = await ensureCsrfToken();
    const response = await fetch(`${API_BASE_URL}/register`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(csrfToken ? { 'X-CSRFToken': csrfToken } : {}),
      },
      body: JSON.stringify({
        phone,
        otp,
        full_name: fullName,
        email,
        username,
        password,
        confirm_password: confirmPassword,
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return {
        success: false,
        statusCode: response.status,
        error: data.error || `Registration failed (${response.status}).`,
      };
    }
    return { success: true, username: data.username };
  } catch {
    return {
      success: false,
      statusCode: 0,
      error: 'Unable to reach the Django backend. Check that the server is running and try again.',
    };
  }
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
    return {
      configured: null,
      provider: 'google-gemini',
      status: 'Backend Connected',
      message: 'Django is reachable. AI provider readiness is reported with each chat response.',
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
 * Sends one message to the session-authenticated Django chat endpoint.
 *
 * @param {string} message - Current student message.
 * @returns {Promise<{success: boolean, response?: string, error?: string, status?: string, llm_enabled?: boolean}>}
 */
export async function sendChatMessage(message, id, voiceLanguage) {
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
        voice_language: voiceLanguage,
        ...(id ? { conversation_id: id } : { new_conversation: true }),
      }),
    });

    let data;
    try {
      data = await response.json();
    } catch {
      return {
        success: false,
        statusCode: response.status,
        error: 'INVALID_RESPONSE',
        message: response.status >= 500
          ? 'The chat service encountered a server error. Please try again; if it continues, contact support.'
          : `The chat service returned an unexpected response (${response.status}). Please try again.`,
      };
    }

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

    if (typeof data.response !== 'string' || !data.response.trim()) {
      return {
        success: false,
        statusCode: response.status,
        error: 'INVALID_RESPONSE',
        message: 'The chat service returned an empty reply. Please try again.',
      };
    }

    return {
      success: true,
      response: data.response,
      llm_enabled: data.llm_enabled,
      emotion: data.emotion || data.mood || null,
      stress_level: data.stress_level || null,
      risk_level: data.risk_level || null,
      requires_escalation: Boolean(data.requires_escalation),
      suggestions: Array.isArray(data.suggestions) ? data.suggestions : [],
      safety_triggered: Boolean(data.safety_triggered),
      conversation_id: data.conversation_id,
      timestamp: data.timestamp,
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

export async function getChatHistory(id) {
  try {
    const response = await fetch(`${API_BASE_URL}/history${id ? "?conversation_id=" + id : ""}`, {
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
    return {
      success: true,
      messages: data.messages || [],
      conversations: data.conversations || [],
    };
  } catch {
    return { success: false, statusCode: 0, error: 'NETWORK_ERROR' };
  }
}

async function getJsonEndpoint(path) {
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      headers: { Accept: 'application/json' },
      credentials: 'same-origin',
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return {
        success: false,
        statusCode: response.status,
        error: data.error || `Request failed (${response.status}).`,
      };
    }
    return { success: true, data };
  } catch {
    return { success: false, statusCode: 0, error: 'NETWORK_ERROR' };
  }
}

export async function getProfile() {
  const result = await getJsonEndpoint('/profile');
  return result.success
    ? { success: true, profile: result.data }
    : result;
}

export async function getMoodHistory() {
  const result = await getJsonEndpoint('/mood');
  return result.success
    ? {
      success: true,
      entries: result.data.entries || [],
      recurringTopics: result.data.recurring_topics || [],
    }
    : result;
}

export async function getSensorHistory(limit = 50) {
  const result = await getJsonEndpoint(`/sensor/history?limit=${encodeURIComponent(limit)}`);
  return result.success
    ? { success: true, readings: result.data.readings || [] }
    : result;
}

export async function getLatestExpression() {
  const result = await getJsonEndpoint('/expression/latest');
  return result.success
    ? {
      success: true,
      available: Boolean(result.data.available),
      expression: result.data.expression || null,
    }
    : result;
}

export async function saveExpression({ label, confidence, source }) {
  try {
    const csrfToken = await ensureCsrfToken();
    const response = await fetch(`${API_BASE_URL}/expression`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(csrfToken ? { 'X-CSRFToken': csrfToken } : {}),
      },
      body: JSON.stringify({ label, confidence, source }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return {
        success: false,
        statusCode: response.status,
        error: data.error || `Request failed (${response.status}).`,
      };
    }
    return { success: true, expression: data.expression };
  } catch {
    return { success: false, statusCode: 0, error: 'NETWORK_ERROR' };
  }
}

export async function deleteProfileData() {
  try {
    const csrfToken = await ensureCsrfToken();
    const response = await fetch(`${API_BASE_URL}/profile/data`, {
      method: 'DELETE',
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        ...(csrfToken ? { 'X-CSRFToken': csrfToken } : {}),
      },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return {
        success: false,
        statusCode: response.status,
        error: data.error || `Request failed (${response.status}).`,
      };
    }
    return { success: true, deleted: data.deleted, anonymized: data.anonymized };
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
    return {
      success: response.ok,
      statusCode: response.status,
      error: data.error,
    };
  } catch {
    return { success: false, statusCode: 0, error: 'NETWORK_ERROR' };
  }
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

export async function studentRequest(path, method = 'GET', body) {
  try {
    const headers = { Accept: 'application/json' }
    if (method !== 'GET') {
      headers['X-CSRFToken'] = await ensureCsrfToken()
      headers['Content-Type'] = 'application/json'
    }
    const response = await fetch(API_BASE_URL + path, { method, headers, body: JSON.stringify(body) })
    const data = await response.json()
    return response.ok ? data : {statusCode:response.status,error: data.error || 'Request failed. Please sign in again.'}
  } catch {
    return {error: 'Cannot reach MindCoZ. Check your connection.'}
  }
}

// Use the browser calendar zone, including daylight-saving transitions.
export function wellbeingRequest(path, body) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  return studentRequest('/' + path + '?tz=' + encodeURIComponent(zone), body ? 'POST' : 'GET', body)
}

export async function requestSinging(payload,signal){
  const token=await ensureCsrfToken()
  const response=await fetch(API_BASE_URL+'/sing',{method:'POST',signal,
    headers:{'Content-Type':'application/json','X-CSRFToken':token},body:JSON.stringify(payload)})
  if(!response.ok){
    const data=await response.json().catch(()=>({}))
    throw new Error(data.error||'The singing service is unavailable.')
  }
  return response.blob()
}
export async function fetchSpeech(text,voice,signal){
  const csrf = await ensureCsrfToken()
  const response = await fetch(API_BASE_URL + '/speech',{
    method:'POST',signal,headers:{'Content-Type':'application/json','X-CSRFToken':csrf},
    body:JSON.stringify({text,voice})
  })
  if(!response.ok || !response.headers.get('content-type')?.includes('audio/wav'))throw Error('Audio unavailable')
  return response.blob()
}
