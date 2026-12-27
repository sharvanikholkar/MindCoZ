import logging

from django.conf import settings

logger = logging.getLogger(__name__)

MAX_CONTEXT_MESSAGES = 11
MAX_CONTEXT_CHARACTERS = 6000
FALLBACK_RESPONSE = (
    "I'm having trouble connecting to the AI service right now. You can try again "
    "shortly, or reach out to someone you trust for support."
)
CRISIS_RESPONSE = (
    "I'm really sorry you're going through this. You deserve immediate support. "
    "In India, call Tele-MANAS at 14416 or 1-800-891-4416. If you are in "
    "immediate danger, call local emergency services or go to someone you trust now."
)
CRISIS_PHRASES = (
    "suicide",
    "kill myself",
    "end my life",
    "want to die",
    "self harm",
    "self-harm",
    "hurt myself",
    "आत्महत्या",
    "खुदकुशी",
    "खुद को नुकसान",
    "जीने का मन नहीं",
    "मरना चाहता",
    "मरना चाहती",
)
SYSTEM_INSTRUCTION = (
    "You are MindCoZ, a warm, practical student-support AI. Reply in the user's "
    "language and use plain, respectful wording. Answer the actual question first; "
    "for multi-step problems, give clear, ordered actions and explain important "
    "trade-offs. Be specific and useful without repeating yourself or overwhelming "
    "the user. If key details are missing, ask one focused question; otherwise state "
    "reasonable assumptions. Be honest about uncertainty and never invent facts, "
    "sources, or guarantees. Support wellbeing without diagnosing, prescribing, or "
    "claiming to replace a qualified professional. For possible immediate danger, "
    "respond calmly and directly: encourage contacting local emergency services or "
    "a trusted person nearby, and offer India Tele-MANAS at 14416 when relevant. "
    "Do not claim that anyone has been contacted or disclose the user's information."
)


def assistant_status():
    api_key = _configured_api_key()
    return {
        "llm_configured": bool(api_key),
        "provider": "google-gemini",
        "model": getattr(settings, "GEMINI_MODEL", "gemini-3.5-flash-lite"),
    }


def _configured_api_key():
    api_key = getattr(settings, "GEMINI_API_KEY", "").strip()
    placeholders = ("your_gemini_api_key", "your_actual", "placeholder", "your_api_key")
    if not api_key or any(value in api_key.casefold() for value in placeholders):
        return ""
    return api_key


def is_crisis_message(message):
    normalized = message.casefold()
    return any(phrase in normalized for phrase in CRISIS_PHRASES)


def analyze_message(message):
    normalized = message.casefold()

    if any(word in normalized for word in ("stress", "stressed", "anxious", "तनाव", "चिंता")):
        mood = "stressed"
    elif any(word in normalized for word in ("sad", "lonely", "unhappy", "उदास", "अकेला")):
        mood = "sad"
    elif any(word in normalized for word in ("happy", "grateful", "hopeful", "खुश", "आभारी")):
        mood = "positive"
    else:
        mood = "neutral"

    if any(word in normalized for word in ("exam", "test", "revision", "परीक्षा")):
        topic = "exam"
    elif any(word in normalized for word in ("study", "assignment", "homework", "पढ़ाई")):
        topic = "study"
    elif any(word in normalized for word in ("sleep", "insomnia", "नींद")):
        topic = "sleep"
    elif any(word in normalized for word in ("worry", "worried", "चिंता")):
        topic = "worry"
    elif any(word in normalized for word in ("procrastinat", "focus", "productivity")):
        topic = "productivity"
    else:
        topic = "general"

    return mood, topic


def _repeated_topic(history, message):
    topic = analyze_message(message)[1]
    if topic not in {"study", "exam", "sleep", "worry"}:
        return None

    previous_user_topics = [
        analyze_message(item.get("content", ""))[1]
        for item in history
        if item.get("role") == "user" and item.get("content")
    ]
    return topic if topic in previous_user_topics else None


def _bounded_history(history, message):
    remaining = max(0, MAX_CONTEXT_CHARACTERS - len(message))
    bounded = []

    for item in reversed(history[-MAX_CONTEXT_MESSAGES:]):
        content = item.get("content", "")
        if not isinstance(content, str) or not content or remaining <= 0:
            continue
        content = content[-remaining:]
        bounded.append({"role": item.get("role", "user"), "content": content})
        remaining -= len(content)

    bounded.reverse()
    return bounded


def _fallback_result(message, safety_triggered=False, history=None):
    mood, topic = analyze_message(message)
    risk_level = "critical" if safety_triggered else _assess_risk(message)
    stress_level = _assess_stress(message, mood)
    return {
        "response": CRISIS_RESPONSE if safety_triggered else FALLBACK_RESPONSE,
        "llm_enabled": False,
        "safety_triggered": safety_triggered,
        "mood": mood,
        "topic": topic,
        "repeated_topic": _repeated_topic(history or [], message),
        "mood_is_estimate": True,
        "emotion": mood,
        "stress_level": stress_level,
        "risk_level": risk_level,
        "requires_escalation": risk_level in {"high", "critical"},
        "suggestions": _support_suggestions(risk_level, stress_level),
    }


def _assess_risk(message):
    normalized = message.casefold()
    high_risk_phrases = (
        "not sure i want to live",
        "don't want to live",
        "dont want to live",
        "wish i were dead",
        "wish i was dead",
        "can't go on",
        "cant go on",
        "nothing left to live",
        "जीने का मन नहीं",
    )
    if any(phrase in normalized for phrase in high_risk_phrases):
        return "high"

    mood, _ = analyze_message(message)
    if mood in {"sad", "stressed"}:
        return "moderate"
    return "low"


def _assess_stress(message, mood):
    normalized = message.casefold()
    repeated_pressure = (
        "overwhelmed",
        "can't cope",
        "cant cope",
        "exam",
        "exams",
        "तनाव",
        "परीक्षा",
        "चिंता",
    )
    if mood == "stressed" or any(phrase in normalized for phrase in repeated_pressure):
        return "moderate"
    if mood == "sad":
        return "moderate"
    return "low"


def _support_suggestions(risk_level, stress_level):
    if risk_level == "critical":
        return [
            "Move toward a trusted person or a safer place.",
            "Contact local emergency services if danger is immediate.",
            "In India, call Tele-MANAS at 14416.",
        ]
    if risk_level == "high":
        return [
            "Tell a trusted person you need support now.",
            "Consider immediate help from a qualified crisis or mental health service.",
            "In India, contact Tele-MANAS at 14416.",
        ]
    if stress_level == "moderate":
        return [
            "Take a short break and focus on slow breathing.",
            "Break the next step into one small, manageable task.",
            "Consider speaking with someone you trust.",
        ]
    return []


def generate_reply(message, history, voice_language=None):
    if is_crisis_message(message):
        return _fallback_result(message, safety_triggered=True, history=history)

    api_key = _configured_api_key()
    if not api_key:
        return _fallback_result(message, history=history)

    try:
        from google import genai
        from google.genai import types

        contents = []
        for item in _bounded_history(history, message):
            role = "model" if item["role"] == "assistant" else "user"
            contents.append(
                types.Content(
                    role=role,
                    parts=[types.Part.from_text(text=item["content"])],
                )
            )
        contents.append(
            types.Content(
                role="user",
                parts=[types.Part.from_text(text=message)],
            )
        )

        instruction = SYSTEM_INSTRUCTION
        if voice_language:
            language = "English in Latin script" if voice_language.startswith("en-") else "Hindi"
            instruction += (
                f" This is a voice call. Always answer in {language}, regardless of the "
                "language of earlier messages. Keep replies conversational, brief and easy to speak."
            )
        client = genai.Client(api_key=api_key)
        result = client.models.generate_content(
            model=getattr(settings, "GEMINI_MODEL", "gemini-3.5-flash-lite"),
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=instruction,
                temperature=0.7,
                max_output_tokens=1024,
            ),
        )
        response_text = (getattr(result, "text", "") or "").strip()
        if not response_text:
            return _fallback_result(message, history=history)

        mood, topic = analyze_message(message)
        return {
            "response": response_text,
            "llm_enabled": True,
            "provider": "google-gemini",
            "model": getattr(settings, "GEMINI_MODEL", "gemini-3.5-flash-lite"),
            "safety_triggered": False,
            "mood": mood,
            "topic": topic,
            "repeated_topic": _repeated_topic(history, message),
            "mood_is_estimate": True,
            "emotion": mood,
            "stress_level": _assess_stress(message, mood),
            "risk_level": _assess_risk(message),
            "requires_escalation": _assess_risk(message) in {"high", "critical"},
            "suggestions": _support_suggestions(
                _assess_risk(message),
                _assess_stress(message, mood),
            ),
        }
    except Exception:
        logger.exception("Gemini response generation failed")
        return _fallback_result(message, history=history)