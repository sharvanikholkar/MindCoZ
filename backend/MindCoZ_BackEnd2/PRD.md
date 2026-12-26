# MindCoZ Product Scope

## Goal

Provide students with a private, supportive space for academic and everyday wellbeing conversations, plus visibility into available pulse-sensor readings.

## Implemented

- React and Vite frontend with the existing MindCoZ pages, chat, pulse, and ESP32-CAM viewing panels.
- Django API with SQLite, administrator-provisioned accounts, CSRF-protected session login/logout, private chat history, and health checks.
- Gemini student-support replies, explicit fallback replies when Gemini is unavailable, and English/Hindi self-harm keyword routing to Tele-MANAS guidance.
- Basic mood/topic keyword estimates, explicitly not medical assessments.
- Token-protected sensor ingestion and public latest-reading view. Readings are not hardware-verified.

## Not Implemented

- Public student registration.
- Voice recognition or speech generation.
- Camera emotion detection or video analysis.
- Robot display/movement control.
- User-specific sensor ownership, stress scoring, or clinical recommendations.

## Constraints

- Chat requests are at most 2,000 characters; Gemini receives no more than 12 messages and 6,000 characters including the current message.
- Chat/history require an authenticated Django session; chat and assistant replies are saved per user.
- Only health, CSRF bootstrap, login, and sensor reading are public. Sensor writes require the configured bearer token.
- All sensor responses state `hardware_verified: false`.
