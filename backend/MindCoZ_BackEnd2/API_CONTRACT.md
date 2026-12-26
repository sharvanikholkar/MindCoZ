# MindCoZ Backend API Contract

All endpoints use JSON. The routes do not include a trailing slash.

## Session authentication and CSRF

Chat and history require an authenticated Django session. `POST /api/register`
creates a student account and signs it in; `POST /api/login` accepts
`{"username": "...", "password": "..."}`; `POST /api/logout` ends the current
session. Invalid credentials return `401`.

Before login or another state-changing request, call `GET /api/csrf` and retain
the `csrftoken` cookie. Send its value in the `X-CSRFToken` header on
`POST /api/register`, `/api/login`, `/api/logout`, and `/api/chat`, and include
the session and CSRF cookies in browser requests. The API currently assumes
same-origin frontend requests; cross-origin deployment has not been configured.

```json
{"status": "ok"}
```

## `POST /api/register`

Create a student account and start an authenticated session:

```json
{
  "full_name": "New Student",
  "email": "student@example.com",
  "username": "newstudent",
  "password": "a-strong-password",
  "confirm_password": "a-strong-password"
}
```

Successful registration returns `201` with the username. Invalid input,
including invalid email addresses and passwords rejected by Django's configured
password validators, returns `400`. A username or email already in use returns
`409`. Registration requires the CSRF cookie and header described above.

## `GET /api/health`

Returns `200` when the Django application is responding:

```json
{"status": "ok", "llm_configured": false, "provider": "google-gemini", "model": "gemini-2.5-flash"}
```

This is an application availability check, not a hardware connectivity check.

## `POST /api/chat`

Submit a message as `{"message": "..."}`. Messages must be non-empty strings of
at most 2,000 characters. An optional positive `conversation_id` selects an
existing conversation owned by the authenticated user. Set
`"new_conversation": true` to start a separate conversation. When neither is
provided, the API continues the user's most recently updated conversation (or
creates one if none exists). The backend sends up to 11 previous messages from
that conversation plus the current message, with a combined context limit of
6,000 characters. Both the submitted message and assistant reply are persisted
in SQLite.

```json
{"response": "...", "conversation_id": 1, "conversation_title": "Exam stress", "llm_enabled": true, "provider": "google-gemini", "model": "gemini-2.5-flash", "safety_triggered": false, "mood": "stressed", "topic": "exam", "repeated_topic": null, "mood_is_estimate": true}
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

Successful chat replies include:

```json
{
  "success": true,
  "emotion": "stressed",
  "stress_level": "moderate",
  "risk_level": "moderate",
  "requires_escalation": false,
  "suggestions": ["Take a short break and focus on slow breathing."],
  "timestamp": "2026-12-14T16:24:14+05:30"
}
```

Malformed or invalid chat requests return `success: false` with a stable
`error.code`, `error.message`, a fallback response, and an ISO-8601 timestamp.

## `GET /api/history`

Returns the authenticated user's conversations, ordered by most recently
updated. Messages for the most recent conversation are returned by default;
pass `?conversation_id=<id>` to load a different conversation. Each conversation
returns its most recent 100 messages in chronological order:

```json
{
  "messages": [
    {"id": 1, "conversation_id": 1, "role": "user", "content": "Hello", "created_at": "2026-10-25T11:54:42Z"}
  ],
  "conversations": [
    {"id": 1, "title": "Hello", "created_at": "2026-10-25T11:54:42Z", "updated_at": "2026-10-25T11:55:02Z"}
  ]
}
```

Existing messages are migrated into one conversation per user and remain
available in chat history.

## `GET /api/sensor`

Returns the latest valid reading and up to 24 recent readings in chronological
order for plotting a trend. With no stored reading:

```json
{"available": false, "status": "unavailable", "reading": null, "history": [], "hardware_verified": false}
```

Every sensor response includes `hardware_verified: false`; accepted data does
not prove that physical hardware is connected or verified.

With a reading, `available` and `status` indicate that a valid reading has
previously been accepted; they do not assert that the device is currently
connected or the reading is fresh.
`history` is limited to the latest 24 accepted records and includes their
`received_at` timestamps; it is historical database data, not a live stream.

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
