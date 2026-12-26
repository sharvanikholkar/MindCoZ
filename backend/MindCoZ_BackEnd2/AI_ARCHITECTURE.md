# MindCoZ AI Architecture

## Request pipeline
1. Validate authenticated session and JSON request.
2. Select or create an owned conversation.
3. Retrieve bounded recent messages.
4. Analyze text mood/topic signals.
5. Estimate stress and risk levels with explicit non-diagnostic boundaries.
6. Generate Gemini response or use a validated fallback.
7. Apply crisis and escalation response rules.
8. Persist the user/assistant exchange and mood/safety records.
9. Return a standardized JSON response.

## State fields
- `emotion`: simple text estimate.
- `stress_level`: `low` or `moderate` from available text signals.
- `risk_level`: `low`, `moderate`, `high`, or `critical`.
- `requires_escalation`: whether human-support guidance is required.
- `suggestions`: practical support actions; never a medical diagnosis.

## Safety boundaries
Critical phrases bypass normal provider generation and return immediate-safety guidance.
High-risk wording triggers escalation guidance and a trusted-person recommendation.
Moderate distress receives supportive, practical suggestions without family notification.
Ordinary sadness or stress does not create an emergency notification.

## Context and privacy
Conversation context is limited to recent messages and characters.
Chat and history remain scoped to the authenticated user.
Profile deletion removes private conversation, mood, and expression records and anonymizes retained sensor/safety data.
