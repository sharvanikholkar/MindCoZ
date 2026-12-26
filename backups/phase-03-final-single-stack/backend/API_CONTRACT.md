# MindCoZ Backend API Contract

All endpoints use JSON. The routes do not include a trailing slash.

## Session authentication and CSRF

Chat and history require an authenticated Django session. User accounts must
currently be provisioned by an administrator; there is no public registration
endpoint. `POST /api/login` accepts `{"username": "...", "password": "..."}`;
`POST /api/logout` ends the current session. Invalid credentials return `401`.

Before login or another state-changing request, call `GET /api/csrf` and retain
the `csrftoken` cookie. Send its value in the `X-CSRFToken` header on
`POST /api/login`, `/api/logout`, and `/api/chat`, and include the session and
CSRF cookies in browser requests. The API currently assumes same-origin
frontend requests; cross-origin deployment has not been configured.

```json
{"status": "ok"}
```

## `GET /api/health`

Returns `200` when the Django application is responding:

```json
{"status": "ok", "llm_configured": false, "provider": "google-gemini", "model": "gemini-2.5-flash"}
```

This is an application availability check, not a hardware connectivity check.

## `POST /api/chat`

Submit a message as `{"message": "..."}`. Messages must be non-empty strings of
at most 2,000 characters. The backend sends up to 11 previous stored messages
plus the current message, with a combined context limit of 6,000 characters.
Both the submitted message and assistant reply are persisted in SQLite.

```json
{"response": "...", "llm_enabled": true, "provider": "google-gemini", "model": "gemini-2.5-flash", "safety_triggered": false, "mood": "stressed", "topic": "exam", "repeated_topic": null, "mood_is_estimate": true}
```

Invalid JSON, a missing/invalid message, or an oversized message returns `400`.
Gemini failures return a supportive fallback reply with `llm_enabled: false`.
Recognized English and Hindi self-harm phrases bypass Gemini and return
Tele-MANAS crisis guidance. Mood and topic labels are simple estimates, not
medical assessments.
`repeated_topic` is set when the same supported topic appeared in recent user
messages; it is a basic keyword signal, not a diagnosis.

Chat submission and history retrieval require authentication, and messages
are isolated to the authenticated user.

## `GET /api/history`

Returns the authenticated user's most recent 100 persisted chat messages in
chronological order:

```json
{
  "messages": [
    {"id": 1, "role": "user", "content": "Hello", "created_at": "2026-10-25T11:54:42Z"}
  ]
}
```

## `GET /api/sensor`

Returns the latest valid reading received by the backend. With no stored
reading:

```json
{"available": false, "status": "unavailable", "reading": null, "hardware_verified": false}
```

Every sensor response includes `hardware_verified: false`; accepted data does
not prove that physical hardware is connected or verified.

With a reading, `available` and `status` indicate that a valid reading has
previously been accepted; they do not assert that the device is currently
connected or the reading is fresh.

## `POST /api/sensor`

Requires `Authorization: Bearer <token>`, where the backend token is supplied
through the `MINDCOZ_SENSOR_API_TOKEN` environment variable. If no token is
configured, ingestion returns `503`; an invalid or missing token returns
`401`.

The JSON body is:

```json
{"heart_rate": 72, "spo2": 98}
```

`heart_rate` must be a finite number from 30 through 240 bpm, and `spo2` must
be a finite number from 70 through 100 percent. Accepted readings return `201`.
These values are backend validation limits, not a claim that physical hardware
has been connected or verified.
