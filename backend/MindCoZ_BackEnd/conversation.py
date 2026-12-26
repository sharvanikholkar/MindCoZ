import json
import re
import urllib.error
import urllib.request


class AIProviderError(Exception):
    pass


FALLBACK_RESPONSE = (
    "The AI provider is currently unavailable. This is a fallback response, "
    "not an AI-generated answer. I can listen while you try again later."
)

_TOPIC_PATTERNS = (
    ("sadness", re.compile(r"\b(sad|lonely|unhappy|down)\b|उदास|दुखी|अकेला", re.I)),
    ("stress", re.compile(r"\b(stress|stressed|anxious|overwhelmed)\b|तनाव", re.I)),
    ("positive_mood", re.compile(r"\b(happy|grateful|hopeful|good)\b|खुश|आभारी", re.I)),
    ("study_related_stress", re.compile(r"\b(exams?|tests?|revision|assignments?|homework)\b|परीक्षा|पढ़ाई", re.I)),
    ("worry", re.compile(r"\b(worry|worried|worrying)\b|चिंता", re.I)),
    ("sleep_related_concerns", re.compile(r"\b(sleep|insomnia|can't sleep|cannot sleep)\b|नींद", re.I)),
)

_SAFETY_PATTERNS = (
    ("suicide", "hi", re.compile(r"आत्महत्या|खुदकुशी")),
    ("life_threat", "hi", re.compile(r"जीने का मन नहीं|अपनी जान [दड]ेना|जान [दड]ेना|मरना चाहता|मरना चाहती")),
    ("self_harm", "hi", re.compile(r"खुद को नुकसान")),
    ("suicide", "hinglish", re.compile(r"\b(?:suicide|khudkushi)\b|suicide karna", re.I)),
    ("life_threat", "hinglish", re.compile(r"\bjaan dena\b|\bmarna chahta(?: hoon)?\b", re.I)),
    ("self_harm", "hinglish", re.compile(r"\bkhud ko (?:hurt|harm|nuksan)\b", re.I)),
    ("suicide", "en", re.compile(r"\b(?:suicide|kill myself|end my life|want to die)\b", re.I)),
    ("self_harm", "en", re.compile(r"\b(?:self[- ]harm|hurt myself)\b", re.I)),
)


def analyze_safety_detail(message):
    for category, language, pattern in _SAFETY_PATTERNS:
        if pattern.search(message):
            return {
                "matched": True,
                "matched_category": category,
                "language": language,
            }
    return {"matched": False, "matched_category": None, "language": "en"}


def analyze_safety(message):
    return analyze_safety_detail(message)["matched"]


def analyze_topics(message):
    return [topic for topic, pattern in _TOPIC_PATTERNS if pattern.search(message)]


def analyze_emotion(message):
    topics = analyze_topics(message)
    if "positive_mood" in topics:
        signal = "possible_positive_mood"
    elif any(topic in topics for topic in ("sadness", "stress", "worry")):
        signal = "possible_distress"
    else:
        signal = "mixed_or_neutral"
    return {
        "signal": signal,
        "confidence": "low",
        "prediction": True,
        "note": "A keyword-based text signal, not a diagnosis or reliable state assessment.",
    }


def extract_mood_log(message):
    try:
        emotion = analyze_emotion(message)
        return {
            "mood": emotion["signal"],
            "topics": analyze_topics(message),
            "extraction_status": "success",
        }
    except Exception:
        return {
            "mood": "mixed_or_neutral",
            "topics": [],
            "extraction_status": "failed",
        }


def safety_response():
    return (
        "I'm sorry you're going through this. You deserve immediate support. "
        "In India, call Tele-MANAS at 14416 or 1-800-891-4416. If you may be "
        "in immediate danger, contact local emergency services and reach out "
        "to a trusted person now."
    )


def build_context(messages, max_messages=12, max_characters=6000):
    context = []
    remaining = max_characters
    for message in reversed(list(messages)[-max_messages:]):
        content = message.content if hasattr(message, "content") else message.get("content", "")
        role = message.role if hasattr(message, "role") else message.get("role", "user")
        if not isinstance(content, str) or not content or remaining <= 0:
            continue
        content = content[-remaining:]
        context.append({"role": role, "content": content})
        remaining -= len(content)
    return list(reversed(context))


def detect_recurring_topics(messages):
    counts = {}
    for message in messages:
        content = message.content if hasattr(message, "content") else message.get("content", "")
        role = message.role if hasattr(message, "role") else message.get("role", "user")
        if role != "user":
            continue
        for topic in analyze_topics(content):
            counts[topic] = counts.get(topic, 0) + 1
    recurring = sorted(topic for topic, count in counts.items() if count > 1)
    return {
        "topics": recurring,
        "confidence": "low",
        "prediction": True,
        "note": "Repeated keyword themes are not a psychological diagnosis.",
    }


def gemini_reply(message, history, provider_settings, lang="en", client="web", input_mode="text"):
    api_key = getattr(provider_settings, "MINDCOZ_GEMINI_API_KEY", "").strip()
    if not api_key:
        raise AIProviderError("Gemini API key is not configured")

    model = getattr(provider_settings, "MINDCOZ_GEMINI_MODEL", "gemini-2.0-flash")
    timeout = getattr(provider_settings, "MINDCOZ_LLM_TIMEOUT_SECONDS", 20)
    instruction = getattr(
        provider_settings,
        "MINDCOZ_AI_SYSTEM_INSTRUCTION",
        "You are a supportive, non-diagnostic student wellbeing assistant.",
    )
    if lang == "hi":
        instruction += " Respond primarily in Hindi and use natural Hinglish when appropriate."
    if client == "robot" or input_mode == "voice":
        instruction += " Use plain text suitable for spoken output."

    contents = []
    for item in history:
        role = item.role if hasattr(item, "role") else item.get("role", "user")
        content = item.content if hasattr(item, "content") else item.get("content", "")
        contents.append({
            "role": "model" if role == "assistant" else "user",
            "parts": [{"text": content}],
        })
    contents.append({"role": "user", "parts": [{"text": message}]})

    payload = json.dumps({
        "systemInstruction": {"parts": [{"text": instruction}]},
        "contents": contents,
        "generationConfig": {"temperature": 0.7, "maxOutputTokens": 1024},
    }).encode("utf-8")
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    request = urllib.request.Request(
        url,
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    for attempt in range(2):
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                body = json.loads(response.read().decode("utf-8"))
            candidates = body.get("candidates") or []
            parts = candidates[0].get("content", {}).get("parts", []) if candidates else []
            result = "".join(
                part.get("text", "") for part in parts if isinstance(part.get("text"), str)
            ).strip()
            if not result:
                raise AIProviderError("Gemini returned an empty response")
            return result
        except urllib.error.HTTPError as error:
            if attempt == 0 and (error.code == 429 or error.code >= 500):
                continue
            raise AIProviderError("Gemini request failed") from error
        except (TimeoutError, urllib.error.URLError) as error:
            if attempt == 0:
                continue
            raise AIProviderError("Gemini request failed") from error
        except (json.JSONDecodeError, UnicodeDecodeError, KeyError, TypeError, IndexError) as error:
            raise AIProviderError("Gemini returned an invalid response") from error

    raise AIProviderError("Gemini request failed")
