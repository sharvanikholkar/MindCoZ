# Security & Safety Policy (SECURITY.md)

## 1. Credential Management & API Key Hygiene
- **Server-Side Isolation:** The Google Gemini API key (`GEMINI_API_KEY`) is stored strictly on the server side and loaded via environment variables using `python-dotenv`.
- **Zero Frontend Secret Leaks:** No secret keys or authentication tokens are embedded in frontend source code, environment variables prefixed with `VITE_`, or bundled assets.
- **Git Protection:** `.gitignore` explicitly prevents `.env`, `.env.*`, and private configuration files from being tracked or committed to version control. An `.env.example` file contains placeholders only.

## 2. Conversation Privacy & Data Minimization
- **Context Window Limiting:** Django sends at most 11 prior messages plus the current message, capped at 6,000 characters.
- **Private Persistence:** Chat messages are stored in SQLite and isolated by authenticated Django user. The most recent 100 messages are returned to that user.
- **Student Data Safety:** MentaBot does not collect personal identifiers (such as student ID numbers, phone numbers, home addresses, or financial data).

## 3. Input Validation & Abuse Mitigation
- **Length Constraints:** Incoming messages are capped at 2,000 characters to prevent prompt bloat and Denial of Service (DoS) attacks.
- **Payload Validation:** Strict JSON schema validation verifies message presence, rejects malformed payloads (`HTTP 400` / `415`), and rejects non-string types.
- **Provider Failures:** Missing or unavailable Gemini service returns an explicit supportive fallback and `llm_enabled: false`.

## 4. Ethical Boundaries & Non-Medical Disclaimer
- **AI Transparency:** MentaBot explicitly identifies itself as an artificial intelligence companion.
- **Medical Disclaimer:** MentaBot is not a physician, psychologist, or healthcare provider. It never provides medical diagnoses, psychiatric evaluations, or treatment plans.
- **Emergency / Crisis Protocol:** Recognized English and Hindi self-harm phrases bypass Gemini and return a compassionate Tele-MANAS referral (14416 / 1-800-891-4416) and local emergency guidance.
