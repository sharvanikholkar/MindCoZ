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
    "You are MentaBot, an empathetic and practical student-support assistant. "
    "Help with academic pressure, study planning, procrastination, exam stress, "
    "and everyday student challenges. Be clear that you are an AI, not a therapist "
    "or doctor. Do not diagnose or prescribe treatment. Keep replies supportive, "
    "practical, and concise."
)


def assistant_status():
    api_key = _configured_api_key()
    return {
        "llm_configured": bool(api_key),
        "provider": "google-gemini",
        "model": getattr(settings, "GEMINI_MODEL", "gemini-2.5-flash"),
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
    return {
        "response": CRISIS_RESPONSE if safety_triggered else FALLBACK_RESPONSE,
        "llm_enabled": False,
        "safety_triggered": safety_triggered,
        "mood": mood,
        "topic": topic,
        "repeated_topic": _repeated_topic(history or [], message),
        "mood_is_estimate": True,
    }


def generate_reply(message, history):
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

        client = genai.Client(api_key=api_key)
        result = client.models.generate_content(
            model=getattr(settings, "GEMINI_MODEL", "gemini-2.5-flash"),
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_INSTRUCTION,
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
            "model": getattr(settings, "GEMINI_MODEL", "gemini-2.5-flash"),
            "safety_triggered": False,
            "mood": mood,
            "topic": topic,
            "repeated_topic": _repeated_topic(history, message),
            "mood_is_estimate": True,
        }
    except Exception:
        logger.exception("Gemini response generation failed")
        return _fallback_result(message, history=history)