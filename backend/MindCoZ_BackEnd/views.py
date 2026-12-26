import logging
import hmac
import hashlib
import json
import math
import time
from datetime import timedelta
from functools import wraps
from types import SimpleNamespace

from django.conf import settings
from django.core.cache import cache
from django.contrib.auth import authenticate, login as auth_login, logout as auth_logout
from django.db import transaction
from django.http import JsonResponse
from django.utils.dateparse import parse_datetime
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.csrf import ensure_csrf_cookie

from .conversation import (
    AIProviderError,
    analyze_emotion,
    analyze_safety,
    analyze_safety_detail,
    analyze_topics,
    build_context,
    detect_recurring_topics,
    gemini_reply,
    extract_mood_log,
    safety_response,
)
from .models import (
    ChatMessage,
    FaceExpression,
    MoodLog,
    RobotCommand,
    RobotDevice,
    SafetyEvent,
    SensorReading,
)

logger = logging.getLogger(__name__)

MAX_MESSAGE_LENGTH = 2000
CHAT_CONTEXT_MESSAGE_LIMIT = 12
FALLBACK_RESPONSE = (
    "The AI provider is currently unavailable. This is a fallback response, "
    "not an AI-generated answer. I can listen while you try again later."
)


def api_methods(*methods):
    def decorator(view):
        @wraps(view)
        def wrapped(request, *args, **kwargs):
            if request.method not in methods:
                return JsonResponse({"error": "Method not allowed"}, status=405)
            return view(request, *args, **kwargs)

        return wrapped

    return decorator


def csrf_failure(request, reason=""):
    return JsonResponse({"error": "CSRF verification failed"}, status=403)


def authenticated_api(view):
    @wraps(view)
    def wrapped(request, *args, **kwargs):
        if not request.user.is_authenticated:
            return JsonResponse({"error": "Authentication required"}, status=401)
        return view(request, *args, **kwargs)

    return wrapped


def rate_limit(limit_setting, window_setting, scope, identity_getter):
    def decorator(view):
        @wraps(view)
        def wrapped(request, *args, **kwargs):
            limit = getattr(settings, limit_setting)
            window = getattr(settings, window_setting)
            now = int(time.time())
            window_id = now // window
            identity = str(identity_getter(request))
            identity_hash = hashlib.sha256(
                identity.encode("utf-8")
            ).hexdigest()
            cache_key = (
                "mindcoz:rate:{}:{}:{}".format(
                    scope,
                    identity_hash,
                    window_id,
                )
            )

            if cache.add(cache_key, 1, timeout=window + 1):
                request_count = 1
            else:
                try:
                    request_count = cache.incr(cache_key)
                except ValueError:
                    if cache.add(cache_key, 1, timeout=window + 1):
                        request_count = 1
                    else:
                        request_count = cache.incr(cache_key)

            if request_count > limit:
                retry_after = max(1, window - (now % window))
                return JsonResponse(
                    {"error": "Rate limit exceeded"},
                    status=429,
                    headers={"Retry-After": str(retry_after)},
                )
            return view(request, *args, **kwargs)

        return wrapped

    return decorator


def _client_ip(request):
    return request.META.get("REMOTE_ADDR") or "unknown"


def _authenticated_user_id(request):
    return request.user.pk


def _json_object(request):
    if request.content_type != "application/json":
        return None, JsonResponse(
            {"error": "Content-Type must be application/json"}, status=415
        )
    try:
        data = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return None, JsonResponse({"error": "Invalid JSON body"}, status=400)
    if not isinstance(data, dict):
        return None, JsonResponse({"error": "JSON body must be an object"}, status=400)
    return data, None


@api_methods("GET")
@ensure_csrf_cookie
def csrf_token(request):
    return JsonResponse({"status": "ok"})


@api_methods("POST")
@rate_limit(
    "MINDCOZ_LOGIN_RATE_LIMIT",
    "MINDCOZ_LOGIN_RATE_WINDOW_SECONDS",
    "login",
    _client_ip,
)
def login(request):
    data, error = _json_object(request)
    if error:
        return error
    username = data.get("username")
    password = data.get("password")
    if (
        not isinstance(username, str)
        or not username
        or len(username) > 150
        or not isinstance(password, str)
        or not password
        or len(password) > 1024
    ):
        return JsonResponse(
            {"error": "username and password must be non-empty strings"},
            status=400,
        )

    user = authenticate(request, username=username, password=password)
    if user is None:
        return JsonResponse({"error": "Invalid username or password"}, status=401)
    auth_login(request, user)
    return JsonResponse({"status": "authenticated"})


@api_methods("POST")
@authenticated_api
def logout(request):
    auth_logout(request)
    return JsonResponse({"status": "logged_out"})


@api_methods("GET")
def health(request):
    return JsonResponse({"status": "ok"})


@api_methods("POST")
@authenticated_api
@rate_limit(
    "MINDCOZ_CHAT_RATE_LIMIT",
    "MINDCOZ_CHAT_RATE_WINDOW_SECONDS",
    "chat",
    _authenticated_user_id,
)
def chat(request):
    data, error = _json_object(request)
    if error:
        return error

    client = data.get("client", "web")
    lang = data.get("lang", "en")
    input_mode = data.get("input_mode", "text")
    if client not in ("web", "robot"):
        return JsonResponse({"error": "client must be web or robot"}, status=400)
    if lang not in ("en", "hi"):
        return JsonResponse({"error": "lang must be en or hi"}, status=400)
    if input_mode not in ("text", "voice"):
        return JsonResponse({"error": "input_mode must be text or voice"}, status=400)

    message = data.get("message")
    if not isinstance(message, str) or not message.strip():
        return JsonResponse({"error": "message must be a non-empty string"}, status=400)
    message = message.strip()
    if len(message) > MAX_MESSAGE_LENGTH:
        return JsonResponse(
            {"error": f"message must be at most {MAX_MESSAGE_LENGTH} characters"},
            status=400,
        )

    emotion = analyze_emotion(message)
    topics = analyze_topics(message)

    safety_detail = analyze_safety_detail(message)
    if safety_detail["matched"]:
        response_text = safety_response()
        llm_enabled = False
        fallback = True
        provider_status = "safety_response"
        patterns = {"topics": [], "confidence": "low", "prediction": True,
                    "note": "Pattern analysis was not used to decide this safety response."}
    else:
        existing_history = list(
            ChatMessage.objects.filter(user=request.user)
            .order_by("-id")[:CHAT_CONTEXT_MESSAGE_LIMIT]
        )
        existing_history.reverse()
        context = build_context(existing_history)

        try:
            provider = getattr(settings, "MINDCOZ_AI_PROVIDER", "gemini")
            if provider != "gemini":
                raise AIProviderError("The configured AI provider is unsupported")
            provider_reply = gemini_reply(
                message,
                context,
                settings,
                lang=lang,
                client=client,
                input_mode=input_mode,
            )
        except AIProviderError:
            provider_reply = None

        if provider_reply:
            response_text = provider_reply
            llm_enabled = True
            fallback = False
            provider_status = "ai_generated"
        else:
            response_text = FALLBACK_RESPONSE
            llm_enabled = False
            fallback = True
            provider_status = "provider_unavailable"

        existing_history.append(
            SimpleNamespace(role="user", content=message)
        )
        patterns = detect_recurring_topics(existing_history)

    with transaction.atomic():
        user_message = ChatMessage.objects.create(
            user=request.user,
            role="user",
            content=message,
            input_mode=input_mode,
        )
        assistant_message = ChatMessage.objects.create(
            user=request.user,
            role="assistant",
            content=response_text,
            input_mode=input_mode,
        )
        if safety_detail["matched"]:
            SafetyEvent.objects.create(
                user=request.user,
                message=user_message,
                matched_category=safety_detail["matched_category"],
                language=safety_detail["language"],
            )

        try:
            with transaction.atomic():
                active_devices = RobotDevice.objects.filter(
                    user=request.user,
                    is_active=True,
                )
                for device in active_devices:
                    RobotCommand.objects.create(
                        device=device,
                        user=request.user,
                        text=assistant_message.content,
                        expression=None,
                        alert=False,
                        lang=lang,
                    )
        except Exception:
            logger.exception(
                "Failed to enqueue a robot command for the authenticated chat user"
            )

    response_data = {
        "response": response_text,
        "llm_enabled": llm_enabled,
        "fallback": fallback,
        "provider_status": provider_status,
        "emotion": emotion,
        "topics": topics,
        "patterns": patterns,
    }
    if any(field in data for field in ("client", "lang", "input_mode")):
        response_data.update(
            {
                "client": client,
                "lang": lang,
                "input_mode": input_mode,
            }
        )

    try:
        mood_data = extract_mood_log(message)
    except Exception:
        mood_data = {
            "mood": "mixed_or_neutral",
            "topics": [],
            "extraction_status": "failed",
        }
    try:
        MoodLog.objects.create(
            user=request.user,
            mood=mood_data["mood"],
            topics=mood_data["topics"],
            extraction_status=mood_data["extraction_status"],
        )
    except Exception:
        pass
    return JsonResponse(response_data, status=200)


@api_methods("GET")
@authenticated_api
def history(request):
    messages = list(
        ChatMessage.objects.filter(user=request.user).order_by("-id")[:100]
    )
    messages.reverse()
    return JsonResponse(
        {
            "messages": [
                {
                    "id": message.id,
                    "role": message.role,
                    "content": message.content,
                    "created_at": message.created_at,
                }
                for message in messages
            ]
        }
    )


@api_methods("GET")
@authenticated_api
def profile(request):
    user = request.user
    display_name = user.get_full_name().strip() or None
    devices = RobotDevice.objects.filter(user=user).order_by("id")
    return JsonResponse(
        {
            "student": {
                "id": user.pk,
                "username": user.get_username(),
                "display_name": display_name,
            },
            "linked_devices": [
                {
                    "device_id": str(device.pk),
                    "active": device.is_active,
                }
                for device in devices
            ],
        }
    )


@api_methods("DELETE")
@authenticated_api
def delete_profile_data(request):
    user = request.user

    with transaction.atomic():
        owned_safety_events = SafetyEvent.objects.filter(user=user)
        anonymized_safety_events = owned_safety_events.count()
        owned_safety_events.update(user=None, message=None)

        pending_commands = RobotCommand.objects.filter(
            user=user,
            device__user=user,
            state="pending",
        )
        deleted_counts = {
            "chat_messages": ChatMessage.objects.filter(user=user).count(),
            "mood_logs": MoodLog.objects.filter(user=user).count(),
            "face_expressions": FaceExpression.objects.filter(user=user).count(),
            "sensor_readings": SensorReading.objects.filter(user=user).count(),
            "pending_robot_commands": pending_commands.count(),
        }

        ChatMessage.objects.filter(user=user).delete()
        MoodLog.objects.filter(user=user).delete()
        FaceExpression.objects.filter(user=user).delete()
        SensorReading.objects.filter(user=user).delete()
        pending_commands.delete()

    return JsonResponse(
        {
            "status": "deleted",
            "deleted": deleted_counts,
            "anonymized": {
                "safety_events": anonymized_safety_events,
            },
        }
    )


@api_methods("GET")
def safety_events(request):
    if not request.user.is_authenticated:
        return JsonResponse({"error": "Authentication required"}, status=401)
    if not request.user.is_staff:
        return JsonResponse({"error": "Staff access required"}, status=403)

    limit = request.GET.get("limit", "50")
    try:
        limit = int(limit)
    except (TypeError, ValueError):
        return JsonResponse({"error": "limit must be an integer from 1 to 100"}, status=400)
    if limit < 1 or limit > 100:
        return JsonResponse({"error": "limit must be an integer from 1 to 100"}, status=400)

    events = SafetyEvent.objects.all()
    since = request.GET.get("since")
    if since:
        since_datetime = parse_datetime(since)
        if since_datetime is None:
            return JsonResponse({"error": "since must be an ISO 8601 timestamp"}, status=400)
        events = events.filter(created_at__gte=since_datetime)

    events = list(events.order_by("-created_at", "-id")[:limit])
    events.reverse()
    return JsonResponse(
        {
            "events": [
                {
                    "matched_category": event.matched_category,
                    "language": event.language,
                    "created_at": event.created_at,
                }
                for event in events
            ]
        }
    )


def _sensor_reading_data(reading):
    age_seconds = max(
        0,
        int((timezone.now() - reading.received_at).total_seconds()),
    )
    return {
        "heart_rate": reading.heart_rate,
        "spo2": reading.spo2,
        "source": reading.source,
        "hardware_verified": False,
        "received_at": reading.received_at,
        "stale": age_seconds > 30,
        "age_seconds": age_seconds,
    }


def _valid_measurement(value, minimum, maximum):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return False
    try:
        numeric_value = float(value)
    except OverflowError:
        return False
    return math.isfinite(numeric_value) and minimum <= numeric_value <= maximum


@csrf_exempt
@api_methods("GET", "POST")
def sensor(request):
    if request.method == "GET":
        if not request.user.is_authenticated:
            return JsonResponse({"error": "Authentication required"}, status=401)
        reading = (
            SensorReading.objects.filter(user=request.user)
            .order_by("-received_at", "-id")
            .first()
        )
        if reading is None:
            return JsonResponse(
                {"available": False, "status": "unavailable", "reading": None}
            )
        return JsonResponse(
            {
                "available": True,
                "status": "available",
                "reading": _sensor_reading_data(reading),
            }
        )

    authorization = request.headers.get("Authorization", "")
    if authorization.startswith("Bearer ") and authorization != "Bearer ":
        raw_token = authorization[len("Bearer ") :]
        incoming_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
        matched_device = None
        for device in RobotDevice.objects.all():
            if hmac.compare_digest(device.token_hash, incoming_hash):
                matched_device = device
                break
        if matched_device is not None:
            if not matched_device.is_active:
                return JsonResponse({"error": "Robot device is revoked or inactive"}, status=403)

            data, error = _json_object(request)
            if error:
                return error
            heart_rate = data.get("heart_rate")
            spo2 = data.get("spo2")
            if not _valid_measurement(heart_rate, 30, 240):
                return JsonResponse(
                    {"error": "heart_rate must be a finite number from 30 to 240 bpm"},
                    status=400,
                )
            if not _valid_measurement(spo2, 70, 100):
                return JsonResponse(
                    {"error": "spo2 must be a finite number from 70 to 100 percent"},
                    status=400,
                )
            source = data.get("source", "unspecified")
            if source not in ("unspecified", "simulated", "physical"):
                return JsonResponse(
                    {"error": "source must be unspecified, simulated, or physical"},
                    status=400,
                )
            reading = SensorReading.objects.create(
                heart_rate=heart_rate,
                spo2=spo2,
                source=source,
                device=matched_device,
                user=matched_device.user,
            )
            matched_device.last_seen = timezone.now()
            matched_device.save(update_fields=["last_seen"])
            return JsonResponse(
                {
                    "status": "accepted",
                    "auth_path": "robot_device",
                    "reading": _sensor_reading_data(reading),
                },
                status=201,
            )

    configured_token = getattr(settings, "MINDCOZ_SENSOR_API_TOKEN", "")
    if not configured_token:
        if authorization.startswith("Bearer ") and authorization != "Bearer ":
            return JsonResponse({"error": "Unauthorized"}, status=401)
        return JsonResponse({"error": "Sensor ingestion is not configured"}, status=503)
    if not hmac.compare_digest(authorization, f"Bearer {configured_token}"):
        return JsonResponse({"error": "Unauthorized"}, status=401)

    data, error = _json_object(request)
    if error:
        return error
    heart_rate = data.get("heart_rate")
    spo2 = data.get("spo2")
    if not _valid_measurement(heart_rate, 30, 240):
        return JsonResponse(
            {"error": "heart_rate must be a finite number from 30 to 240 bpm"},
            status=400,
        )
    if not _valid_measurement(spo2, 70, 100):
        return JsonResponse(
            {"error": "spo2 must be a finite number from 70 to 100 percent"},
            status=400,
        )

    source = data.get("source", "unspecified")
    if source not in ("unspecified", "simulated", "physical"):
        return JsonResponse(
            {"error": "source must be unspecified, simulated, or physical"},
            status=400,
        )

    reading = SensorReading.objects.create(
        heart_rate=heart_rate,
        spo2=spo2,
        source=source,
        device=None,
        user=None,
    )
    return JsonResponse(
        {
            "status": "accepted",
            "auth_path": "legacy_sensor_token",
            "reading": _sensor_reading_data(reading),
        },
        status=201,
    )


@api_methods("GET")
@authenticated_api
def sensor_history(request):
    limit_value = request.GET.get("limit", "50")
    try:
        limit = int(limit_value)
    except (TypeError, ValueError):
        return JsonResponse(
            {"error": "limit must be an integer from 1 to 200"},
            status=400,
        )
    if limit < 1 or limit > 200:
        return JsonResponse(
            {"error": "limit must be an integer from 1 to 200"},
            status=400,
        )

    readings = list(
        SensorReading.objects.filter(user=request.user)
        .order_by("-received_at", "-id")[:limit]
    )
    readings.reverse()
    return JsonResponse(
        {
            "readings": [
                _sensor_reading_data(reading)
                for reading in readings
            ]
        }
    )


EXPRESSION_LABELS = (
    "HAPPY",
    "SAD",
    "ANGRY",
    "STRESSED",
    "NEUTRAL",
    "SURPRISED",
    "FEARFUL",
    "CONFUSED",
    "CALM",
    "EXCITED",
)
EXPRESSION_SOURCES = ("webcam", "esp32cam", "simulated")


def _expression_data(expression):
    age_seconds = max(
        0,
        int((timezone.now() - expression.created_at).total_seconds()),
    )
    return {
        "label": expression.label,
        "confidence": expression.confidence,
        "source": expression.source,
        "created_at": expression.created_at,
        "age_seconds": age_seconds,
        "stale": age_seconds > 30,
    }


def _valid_confidence(value):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return False
    try:
        numeric_value = float(value)
    except (TypeError, ValueError, OverflowError):
        return False
    return math.isfinite(numeric_value) and 0 <= numeric_value <= 1


@api_methods("POST")
@authenticated_api
def expression(request):
    data, error = _json_object(request)
    if error:
        return error

    label = data.get("label")
    confidence = data.get("confidence")
    source = data.get("source")

    if label not in EXPRESSION_LABELS:
        return JsonResponse(
            {"error": "label must be one of the supported expression labels"},
            status=400,
        )
    if not _valid_confidence(confidence):
        return JsonResponse(
            {"error": "confidence must be a finite number from 0 to 1"},
            status=400,
        )
    if source not in EXPRESSION_SOURCES:
        return JsonResponse(
            {"error": "source must be webcam, esp32cam, or simulated"},
            status=400,
        )

    face_expression = FaceExpression.objects.create(
        user=request.user,
        label=label,
        confidence=float(confidence),
        source=source,
    )
    return JsonResponse(
        {
            "status": "accepted",
            "expression": _expression_data(face_expression),
        },
        status=201,
    )


@api_methods("GET")
@authenticated_api
def expression_latest(request):
    face_expression = (
        FaceExpression.objects.filter(user=request.user)
        .order_by("-created_at", "-id")
        .first()
    )
    if face_expression is None:
        return JsonResponse(
            {"available": False, "expression": None},
            status=200,
        )
    return JsonResponse(
        {
            "available": True,
            "expression": _expression_data(face_expression),
        },
        status=200,
    )


@api_methods("GET")
@authenticated_api
def mood(request):
    cutoff = timezone.now() - timedelta(days=30)
    mood_logs = MoodLog.objects.filter(
        user=request.user,
        created_at__gte=cutoff,
    ).order_by("-created_at", "-id")

    now = timezone.now()
    entries = []
    for mood_log in mood_logs:
        age_seconds = max(
            0,
            int((now - mood_log.created_at).total_seconds()),
        )
        entries.append({
            "mood": mood_log.mood,
            "topics": mood_log.topics,
            "created_at": mood_log.created_at,
            "extraction_status": mood_log.extraction_status,
            "age_seconds": age_seconds,
            "stale": age_seconds > 30,
        })

    topic_counts = {}
    for mood_log in mood_logs:
        for topic in mood_log.topics:
            if isinstance(topic, str) and topic:
                topic_counts[topic] = topic_counts.get(topic, 0) + 1
    recurring_topics = [
        {"topic": topic, "count": count}
        for topic, count in sorted(
            topic_counts.items(),
            key=lambda item: (-item[1], item[0]),
        )
    ]

    return JsonResponse(
        {
            "entries": entries,
            "recurring_topics": recurring_topics,
        },
        status=200,
    )
