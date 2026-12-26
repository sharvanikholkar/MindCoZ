# MindCoZ Implementation Plan

## Existing implementation
- React/Vite frontend with Django session authentication and SQLite.
- Google Gemini replies in Django.
- Persisted user-specific conversation threads.
- Keyword-based mood/topic estimates and crisis phrase bypass.
- Sensor ingestion and public/latest-reading display.
- Existing face-expression, mood-log, safety-event, robot-device, and robot-command models.
- Existing WebSocket robot authentication/command/ACK implementation.

## Problems found
- The Django model definitions and migrations had drifted; three sensor tests failed against an undeclared database `source` field.
- The chat response did not have a complete standardized success/error contract.
- Crisis handling was a phrase bypass rather than a structured risk assessment.
- Advanced routes existed in frontend documentation but not in the Django URL configuration.
- Emergency-contact consent/settings had no model or API.
- ASGI settings and channels dependencies were not active in the current project settings.

## Implemented
- Repaired model/migration alignment and applied the local migration.
- Added success/error chat metadata: emotion, stress level, risk level, escalation flag, suggestions, and timestamp.
- Added legacy-compatible chat persistence for mocked and provider-driven replies.
- Added mood, expression, profile, profile deletion, sensor-history, and emergency-contact APIs.
- Added emergency-contact and notification-log models.
- Activated Django Channels/Daphne ASGI configuration.
- Updated the React chat client and companion UI metadata display.

## Remaining operational limits
- Live provider availability depends on Gemini credentials and quota.
- Notification delivery is not sent until a reviewed provider and escalation policy are configured.
- Facial data is only accepted when supplied; no live camera inference is performed.
- WebSocket delivery remains a single-process prototype without distributed coordination.
- No claim is made that sensor or expression signals are medical diagnoses.
