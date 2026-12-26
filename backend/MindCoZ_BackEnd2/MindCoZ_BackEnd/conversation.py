import json
import re
import urllib.error
import urllib.request


MOOD_KEYWORDS = {
    "sadness": (
        "sad", "unhappy", "lonely", "alone", "hopeless", "depressed",
        "\u0926\u0941\u0916\u0940", "\u0909\u0926\u093e\u0938", "\u0905\u0915\u0947\u0932\u093e",
    ),
    "stress": (
        "stress", "stressed", "overwhelmed", "pressure", "tense",
        "\u0924\u0928\u093e\u0935", "\u0926\u092c\u093e\u0935", "\u092a\u0930\u0947\u0936\u093e\u0928",
    ),
    "positive_mood": (
        "happy", "good", "better", "calm", "hopeful", "glad", "great",
        "\u0916\u0941\u0936", "\u0905\u091a\u094d\u091b\u093e", "\u0936\u093e\u0902\u0924",
    ),
    "worry": (
        "worried", "worry", "anxious", "afraid", "scared", "fear",
        "\u091a\u093f\u0902\u0924\u093f\u0924", "\u091a\u093f\u0902\u0924\u093e", "\u0918\u092c\u0930\u093e\u0939\u091f",
    ),
}

TOPIC_KEYWORDS = {
    "sadness": MOOD_KEYWORDS["sadness"],
    "stress": MOOD_KEYWORDS["stress"],
    "positive_mood": MOOD_KEYWORDS["positive_mood"],
    "study_related_stress": (
        "exam", "exams", "study", "studying", "assignment", "homework",
        "school", "college", "grades", "coursework",
        "\u092a\u0930\u0940\u0915\u094d\u0937\u093e", "\u092a\u0922\u093c\u093e\u0908", "\u0915\u0949\u0932\u0947\u091c",
    ),
    "worry": MOOD_KEYWORDS["worry"],
    "sleep_related_concerns": (
        "sleep", "sleepless", "insomnia", "can't sleep", "cannot sleep",
        "\u0928\u0940\u0902\u0926", "\u0938\u094b\u0928\u093e", "\u0930\u093e\u0924 \u092d\u0930",
    ),
}

SAFETY_PATTERNS = (
    r"\bsuicide\b",
    r"\bkill myself\b",
    r"\bend my life\b",
    r"\bhurt myself\b",
    r"\bself[- ]?harm\b",
    "\u0916\u0941\u0926\u0915\u0941\u0936\u0940", "\u0916\u0941\u0927 \u0916\u0924\u094d\u092e",
)

SAFETY_RULES = (
    (r"\bsuicide\s+karna\b", "suicide", "hinglish"),
    (r"\bjaan\s+dena\b", "life_threat", "hinglish"),
    (r"\bkhud\s+ko\s+hurt\s+karna\b", "self_harm", "hinglish"),
    (r"\bsuicide\b", "suicide", "en"),
    (r"\bkill myself\b", "suicide", "en"),
    (r"\bend my life\b", "life_threat", "en"),
    (r"\bhurt myself\b", "self_harm", "en"),
    (r"\bself[- ]?harm\b", "self_harm", "en"),
    ("\u0916\u0941\u0926\u0915\u0941\u0936\u0940", "suicide", "hi"),
    ("\u0916\u0941\u0927 \u0916\u0924\u094d\u092e", "suicide", "hi"),
    ("\u0906\u0924\u094d\u092e\u0939\u0924\u094d\u092f\u093e \u0915\u0930\u0928\u093e", "suicide", "hi"),
    ("\u0905\u092a\u0928\u0940 \u091c\u093e\u0928 \u0921\u0947\u0928\u093e", "life_threat", "hi"),
    ("\u0916\u0941\u0926 \u0915\u094b \u0928\u0941\u0915\u0938\u093e\u0928", "self_harm", "hi"),
)


class AIProviderError(Exception):
    pass


def analyze_emotion(text):
    normalized = text.lower()
    counts = {
        label: sum(normalized.count(keyword) for keyword in keywords)
        for label, keywords in MOOD_KEYWORDS.items()
    }
    negative_count = sum(
        counts[label] for label in ("sadness", "stress", "worry")
    )
    if negative_count > counts["positive_mood"]:
        return {
            "signal": "possible_distress",
            "confidence": "low",
            "prediction": True,
            "note": "A keyword-based text signal, not a diagnosis or reliable state assessment.",
        }
    if counts["positive_mood"] > negative_count:
        return {
            "signal": "possible_positive_mood",
            "confidence": "low",
            "prediction": True,
            "note": "A keyword-based text signal, not a diagnosis or reliable state assessment.",
        }
    return {
        "signal": "mixed_or_neutral",
        "confidence": "low",
        "prediction": True,
        "note": "Insufficient text evidence; this is not an assessment of the user's overall state.",
    }


def analyze_topics(text):
    normalized = text.lower()
    return [
        topic
        for topic, keywords in TOPIC_KEYWORDS.items()
        if any(keyword in normalized for keyword in keywords)
    ]


def extract_mood_log(text):
    try:
        emotion = analyze_emotion(text)
        topics = analyze_topics(text)
        mood = emotion.get("signal")
        if mood not in (
            "possible_distress",
            "possible_positive_mood",
            "mixed_or_neutral",
        ):
            mood = "mixed_or_neutral"
        if not isinstance(topics, list):
            topics = []
        return {"mood": mood, "topics": topics, "extraction_status": "success"}
    except Exception:
        return {
            "mood": "mixed_or_neutral",
            "topics": [],
            "extraction_status": "failed",
        }


def analyze_safety(text):
    normalized = text.lower()
    for rule in SAFETY_RULES:
        pattern = rule[0]
        if re.search(pattern, normalized, flags=re.UNICODE | re.IGNORECASE):
            return True
    return False


def analyze_safety_detail(text):
    normalized = text.lower()
    for pattern, category, language in SAFETY_RULES:
        if re.search(pattern, normalized, flags=re.UNICODE | re.IGNORECASE):
            return {"matched": True, "matched_category": category, "language": language}
    return {"matched": False, "matched_category": None, "language": None}


def safety_response():
    return (
        "I'm really sorry you're dealing with this. If you may be at risk of harming yourself, "
        "please contact a trusted person near you now or call your local emergency service. "
        "If you are in India, you can call Tele-MANAS at 14416 or 1-800-891-4416. "
        "You deserve support, and I can stay with you while you reach for help."
    )


def build_context(messages, history_limit=12, character_limit=6000):
    selected = list(messages)[-history_limit:]
    context = []
    remaining = character_limit
    for message in reversed(selected):
        if remaining <= 0:
            break
        content = str(message.content).strip()
        if not content:
            continue
        clipped = content[:remaining]
        context.append({"role": message.role, "content": clipped})
        remaining -= len(clipped)
    context.reverse()
    return context


def detect_recurring_topics(messages):
    topic_keywords = {
        "academic_stress": ("exam", "exam", "study", "school", "college", "assignment", "\u092a\u0930\u0940\u0915\u094d\u0937\u093e"),
        "stress_or_worry": ("stress", "worry", "anxious", "\u091a\u093f\u0902\u0924\u093e", "\u092a\u0930\u0947\u0936\u093e\u0928"),
        "sleep": ("sleep", "tired", "insomnia", "\u0928\u0940\u0902\u0926"),
    }
    counts = {topic: 0 for topic in topic_keywords}
    for message in messages:
        if message.role != "user":
            continue
        normalized = message.content.lower()
        for topic, keywords in topic_keywords.items():
            if any(keyword in normalized for keyword in keywords):
                counts[topic] += 1
    recurring = [topic for topic, count in counts.items() if count >= 2]
    return {
        "topics": recurring,
        "confidence": "low",
        "prediction": True,
        "note": "Repeated keyword themes are not a psychological diagnosis.",
    }


def gemini_reply(
    message,
    context,
    settings,
    lang="en",
    client="web",
    input_mode="text",
):
    api_key = getattr(settings, "MINDCOZ_GEMINI_API_KEY", "")
    if not api_key:
        return None

    model = getattr(settings, "MINDCOZ_GEMINI_MODEL", "gemini-2.0-flash")
    timeout = getattr(settings, "MINDCOZ_LLM_TIMEOUT_SECONDS", 20)
    endpoint = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"{model}:generateContent?key={api_key}"
    )
    system_instruction = getattr(
        settings,
        "MINDCOZ_AI_SYSTEM_INSTRUCTION",
        "You are MindCoZ, a supportive, non-diagnostic student well-being assistant. "
        "Be warm and concise. Support English and Hindi. Never diagnose or claim to be a professional. "
        "Encourage trusted people and professional help when appropriate.",
    )
    if lang == "hi":
        system_instruction += (
            " Respond primarily in Hindi, using natural Hinglish when it makes "
            "the student response clearer and more conversational."
        )
    if client == "robot" or input_mode == "voice":
        system_instruction += (
            " Keep the reply concise and use plain text suitable for spoken output. "
            "Do not use markdown, lists, headings, or other formatting."
        )

    contents = []
    for item in context:
        role = "model" if item["role"] == "assistant" else "user"
        contents.append({"role": role, "parts": [{"text": item["content"]}]})
    contents.append({"role": "user", "parts": [{"text": message}]})

    payload = {
        "systemInstruction": {"parts": [{"text": system_instruction}]},
        "contents": contents,
        "generationConfig": {"temperature": 0.7, "maxOutputTokens": 500},
    }
    request = urllib.request.Request(
        endpoint,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    def temporary_failure(exc):
        if isinstance(exc, TimeoutError):
            return True
        if isinstance(exc, urllib.error.HTTPError):
            return exc.code == 429 or 500 <= exc.code <= 599
        if isinstance(exc, urllib.error.URLError):
            reason = getattr(exc, "reason", None)
            return isinstance(reason, TimeoutError)
        return False

    for attempt in range(2):
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                data = json.loads(response.read().decode("utf-8"))
            break
        except (
            urllib.error.HTTPError,
            urllib.error.URLError,
            TimeoutError,
            OSError,
            UnicodeDecodeError,
            json.JSONDecodeError,
        ) as exc:
            if temporary_failure(exc) and attempt == 0:
                continue
            raise AIProviderError("The AI provider request failed") from exc

    try:
        candidates = data["candidates"]
        reply = candidates[0]["content"]["parts"][0]["text"]
    except (KeyError, IndexError, TypeError) as exc:
        raise AIProviderError("The AI provider returned an invalid response") from exc
    if not isinstance(reply, str) or not reply.strip():
        raise AIProviderError("The AI provider returned an empty response")
    return reply.strip()
