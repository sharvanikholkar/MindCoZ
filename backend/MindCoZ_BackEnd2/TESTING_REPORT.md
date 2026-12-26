# MindCoZ Testing Report

## Verification after implementation
- Django system check: passed.
- Migration drift check: no changes detected.
- Django test suite: 30 tests passed.
- React production build: passed.
- React lint: passed with existing warnings in unrelated pages/components.
- Emergency-contact migration: applied successfully.

## Core scenarios covered
- Authentication and user-isolated history.
- New and existing conversation threads.
- Crisis phrase bypass.
- Mood/topic and high-risk chat fields.
- Context and character limits.
- Sensor validation and sensor history.
- Conversation persistence.
- Invalid and oversized messages.

## Remaining manual validation
- Live Gemini provider success/failure.
- Browser register/login/chat flow.
- Cross-origin deployment.
- Expression, sensor-history, profile deletion, and emergency-contact browser flows.
- ESP32 WebSocket authentication and command acknowledgement.
