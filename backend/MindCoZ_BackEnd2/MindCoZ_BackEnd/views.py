import hmac
import json
import math
from functools import wraps
from django.utils import timezone

from django.conf import settings
from django.contrib.auth import authenticate, get_user_model, login as auth_login, logout as auth_logout
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import IntegrityError, transaction
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import (
    require_GET,
    require_http_methods,
    require_POST,
)

from .assistant import assistant_status, generate_reply
from .models import (
    ChatConversation,
    ChatMessage,
    EmergencyContact,
    FaceExpression,
    MoodLog,
    SafetyEvent,
    SensorReading,
)


MAX_MESSAGE_LENGTH = 2000


def _chat_error(code, message, status):
    return JsonResponse(
        {
            "success": False,
            "response": "I'm having trouble processing your message right now.",
            "error": {
                "code": code,
                "message": message,
            },
            "timestamp": timezone.now().isoformat(),
        },
        status=status,
    )


def authenticated_api(view):
    @wraps(view)
    def wrapped(request, *args, **kwargs):
        if not request.user.is_authenticated:
            return JsonResponse({"error": "Authentication required"}, status=401)
        return view(request, *args, **kwargs)

    return wrapped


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


@require_GET
@ensure_csrf_cookie
def csrf_token(request):
    return JsonResponse({"status": "ok"})


@require_POST
def register(request):
    data, error = _json_object(request)
    if error:
        return error

    full_name = data.get("full_name", "")
    email = data.get("email", "")
    username = data.get("username", "")
    password = data.get("password", "")
    confirm_password = data.get("confirm_password", "")

    if not isinstance(full_name, str) or not full_name.strip():
        return JsonResponse({"error": "Student name is required"}, status=400)
    full_name = full_name.strip()
    if not isinstance(email, str):
        return JsonResponse({"error": "A valid email address is required"}, status=400)
    email = email.strip().lower()
    if not email or len(email) > 254:
        return JsonResponse({"error": "A valid email address is required"}, status=400)
    try:
        validate_email(email)
    except ValidationError:
        return JsonResponse({"error": "A valid email address is required"}, status=400)
    if not isinstance(username, str) or not username.strip():
        return JsonResponse({"error": "A valid username is required"}, status=400)
    username = username.strip()
    user_model = get_user_model()
    username_field = user_model._meta.get_field("username")
    try:
        username_field.clean(username, None)
    except ValidationError as validation_error:
        return JsonResponse(
            {"error": " ".join(validation_error.messages)},
            status=400,
        )
    name_parts = full_name.split(None, 1)
    if (
        len(name_parts[0]) > user_model._meta.get_field("first_name").max_length
        or (
            len(name_parts) > 1
            and len(name_parts[1]) > user_model._meta.get_field("last_name").max_length
        )
    ):
        return JsonResponse({"error": "Student name is too long"}, status=400)
    if not isinstance(password, str) or not password:
        return JsonResponse({"error": "Password is required"}, status=400)
    if password != confirm_password:
        return JsonResponse({"error": "Passwords do not match"}, status=400)

    user = user_model(
        username=username,
        email=email,
        first_name=name_parts[0],
        last_name=name_parts[1] if len(name_parts) > 1 else "",
    )
    try:
        validate_password(password, user=user)
    except ValidationError as validation_error:
        return JsonResponse(
            {"error": " ".join(validation_error.messages)},
            status=400,
        )

    try:
        with transaction.atomic():
            if user_model.objects.filter(username__iexact=username).exists():
                return JsonResponse(
                    {"error": "Username is already registered"},
                    status=409,
                )
            if user_model.objects.filter(email__iexact=email).exists():
                return JsonResponse({"error": "Email is already registered"}, status=409)
            user = user_model.objects.create_user(
                username=username,
                email=email,
                password=password,
                first_name=name_parts[0],
                last_name=name_parts[1] if len(name_parts) > 1 else "",
            )
    except IntegrityError:
        return JsonResponse(
            {"error": "Username or email is already registered"},
            status=409,
        )

    auth_login(request, user)
    return JsonResponse({"status": "registered", "username": user.username}, status=201)


@require_POST
def login(request):
    data, error = _json_object(request)
    if error:
        return error
    identifier = data.get("username", data.get("email", ""))
    password = data.get("password")
    if (
        not isinstance(identifier, str)
        or not identifier.strip()
        or len(identifier) > 150
        or not isinstance(password, str)
        or not password
        or len(password) > 1024
    ):
        return JsonResponse(
            {"error": "username and password must be non-empty strings"},
            status=400,
        )

    identifier = identifier.strip()
    username = identifier
    if "@" in identifier:
        user_model = get_user_model()
        matched_user = user_model.objects.filter(email__iexact=identifier).first()
        if matched_user:
            username = matched_user.username

    user = authenticate(request, username=username, password=password)
    if user is None:
        return JsonResponse({"error": "Invalid username or password"}, status=401)
    auth_login(request, user)
    return JsonResponse({"status": "authenticated", "username": user.username})


@require_POST
@authenticated_api
def logout(request):
    auth_logout(request)
    return JsonResponse({"status": "logged_out"})


@require_GET
def health(request):
    return JsonResponse({"status": "ok", **assistant_status()})


@require_POST
@authenticated_api
def chat(request):
    data, error = _json_object(request)
    if error:
        code = "INVALID_REQUEST" if error.status_code == 400 else "INVALID_CONTENT_TYPE"
        message = "The request body could not be processed."
        if error.status_code == 415:
            message = "Content-Type must be application/json"
        return _chat_error(code, message, error.status_code)

    message = data.get("message")
    if not isinstance(message, str) or not message.strip():
        return _chat_error(
            "INVALID_MESSAGE",
            "message must be a non-empty string",
            400,
        )
    message = message.strip()
    if len(message) > MAX_MESSAGE_LENGTH:
        return _chat_error(
            "MESSAGE_TOO_LONG",
            f"message must be at most {MAX_MESSAGE_LENGTH} characters",
            400,
        )

    conversation_id = data.get("conversation_id")
    if conversation_id is not None and (
        isinstance(conversation_id, bool)
        or not isinstance(conversation_id, int)
        or conversation_id < 1
    ):
        return _chat_error(
            "INVALID_CONVERSATION",
            "conversation_id must be a positive integer",
            400,
        )
    new_conversation = data.get("new_conversation", False)
    if not isinstance(new_conversation, bool):
        return _chat_error(
            "INVALID_REQUEST",
            "new_conversation must be a boolean",
            400,
        )

    with transaction.atomic():
        if conversation_id is not None:
            conversation = ChatConversation.objects.filter(
                id=conversation_id,
                user=request.user,
            ).first()
            if conversation is None:
                return JsonResponse({"error": "Conversation not found"}, status=404)
        elif new_conversation:
            conversation = ChatConversation.objects.create(user=request.user)
        else:
            conversation = ChatConversation.objects.filter(
                user=request.user
            ).first()
            if conversation is None:
                conversation = ChatConversation.objects.create(user=request.user)

    history = list(
        ChatMessage.objects.filter(
            user=request.user,
            conversation=conversation,
        )
        .order_by("-id")
        .values("role", "content")[:11]
    )
    history.reverse()
    result = generate_reply(message, history)

    with transaction.atomic():
        if not conversation.messages.filter(role="user").exists():
            conversation.title = message[:100]
        conversation.save(update_fields=["title", "updated_at"])
        user_message = ChatMessage.objects.create(
            user=request.user,
            conversation=conversation,
            role="user",
            content=message,
        )
        ChatMessage.objects.create(
            user=request.user,
            conversation=conversation,
            role="assistant",
            content=result["response"],
        )
        risk_level = result.get("risk_level", "low")
        mood = result.get("mood", "neutral")
        MoodLog.objects.create(
            user=request.user,
            mood={
                "possible_distress": "possible_distress",
                "possible_positive_mood": "possible_positive_mood",
                "mixed_or_neutral": "mixed_or_neutral",
            }.get(
                "possible_distress"
                if risk_level in {"moderate", "high", "critical"}
                else "possible_positive_mood"
                if mood == "positive"
                else "mixed_or_neutral",
                "mixed_or_neutral",
            ),
            topics=[
                result["topic"]
            ] if result.get("topic", "general") != "general" else [],
            extraction_status="success",
        )
        if result.get("safety_triggered", False):
            SafetyEvent.objects.get_or_create(
                message=user_message,
                defaults={
                    "user": request.user,
                    "matched_category": "possible_self_harm",
                    "language": "hi"
                    if any(char in message for char in "अआइईउऊएऐओऔ")
                    else "en",
                },
            )

    return JsonResponse(
        {
            **result,
            "success": True,
            "conversation_id": conversation.id,
            "conversation_title": conversation.title,
            "timestamp": timezone.now().isoformat(),
        },
        status=200,
    )


@require_GET
@authenticated_api
def history(request):
    conversation_id = request.GET.get("conversation_id")
    if conversation_id is not None:
        try:
            conversation_id = int(conversation_id)
        except (TypeError, ValueError):
            return JsonResponse(
                {"error": "conversation_id must be a positive integer"},
                status=400,
            )
        if conversation_id < 1:
            return JsonResponse(
                {"error": "conversation_id must be a positive integer"},
                status=400,
            )

    conversations = list(
        ChatConversation.objects.filter(user=request.user).values(
            "id", "title", "created_at", "updated_at"
        )
    )
    selected_conversation_id = conversation_id
    if selected_conversation_id is None and conversations:
        selected_conversation_id = conversations[0]["id"]

    if selected_conversation_id is not None:
        if not ChatConversation.objects.filter(
            id=selected_conversation_id,
            user=request.user,
        ).exists():
            return JsonResponse({"error": "Conversation not found"}, status=404)
        messages = list(
            ChatMessage.objects.filter(
                user=request.user,
                conversation_id=selected_conversation_id,
            ).order_by("-id")[:100]
        )
        messages.reverse()
    else:
        messages = []

    return JsonResponse(
        {
            "messages": [
                {
                    "id": message.id,
                    "conversation_id": message.conversation_id,
                    "role": message.role,
                    "content": message.content,
                    "created_at": message.created_at,
                }
                for message in messages
            ],
            "conversations": conversations,
        }
    )


@require_GET
@authenticated_api
def mood(request):
    entries = list(
        MoodLog.objects.filter(user=request.user).order_by("-created_at", "-id")[:100]
    )
    return JsonResponse(
        {
            "entries": [
                {
                    "id": entry.id,
                    "mood": entry.mood,
                    "topics": entry.topics,
                    "extraction_status": entry.extraction_status,
                    "created_at": entry.created_at,
                }
                for entry in entries
            ],
            "recurring_topics": [],
        }
    )


@require_http_methods(["GET", "POST"])
@authenticated_api
def expression(request):
    if request.method == "GET":
        latest = FaceExpression.objects.filter(user=request.user).first()
        if latest is None:
            return JsonResponse({"available": False, "expression": None})
        return JsonResponse(
            {
                "available": True,
                "expression": {
                    "label": latest.label,
                    "confidence": latest.confidence,
                    "source": latest.source,
                    "created_at": latest.created_at,
                },
            }
        )

    data, error = _json_object(request)
    if error:
        return error
    label = data.get("label")
    confidence = data.get("confidence")
    source = data.get("source")
    valid_labels = {choice[0] for choice in FaceExpression.LABEL_CHOICES}
    valid_sources = {"webcam", "esp32cam", "simulated"}
    if label not in valid_labels:
        return JsonResponse({"error": "Invalid expression label"}, status=400)
    if (
        isinstance(confidence, bool)
        or not isinstance(confidence, (int, float))
        or not math.isfinite(float(confidence))
        or not 0 <= float(confidence) <= 1
    ):
        return JsonResponse(
            {"error": "confidence must be a finite number from 0 to 1"},
            status=400,
        )
    if source not in valid_sources:
        return JsonResponse({"error": "Invalid expression source"}, status=400)

    expression = FaceExpression.objects.create(
        user=request.user,
        label=label,
        confidence=float(confidence),
        source=source,
    )
    return JsonResponse(
        {
            "status": "accepted",
            "expression": {
                "label": expression.label,
                "confidence": expression.confidence,
                "source": expression.source,
                "created_at": expression.created_at,
            },
        },
        status=201,
    )


@require_GET
@authenticated_api
def profile(request):
    return JsonResponse(
        {
            "username": request.user.username,
            "email": request.user.email,
            "full_name": request.user.get_full_name(),
        }
    )


@require_http_methods(["DELETE"])
@authenticated_api
def delete_profile_data(request):
    conversation_ids = list(
        ChatConversation.objects.filter(user=request.user).values_list("id", flat=True)
    )
    deleted_messages = ChatMessage.objects.filter(user=request.user).count()
    deleted_conversations = len(conversation_ids)
    ChatConversation.objects.filter(user=request.user).delete()
    ChatMessage.objects.filter(user=request.user).delete()
    MoodLog.objects.filter(user=request.user).delete()
    FaceExpression.objects.filter(user=request.user).delete()
    SensorReading.objects.filter(user=request.user).update(
        user=None,
        source="unspecified",
    )
    SafetyEvent.objects.filter(user=request.user).update(user=None)
    return JsonResponse(
        {
            "deleted": {
                "conversations": deleted_conversations,
                "messages": deleted_messages,
            },
            "anonymized": True,
        }
    )


@require_http_methods(["GET", "POST", "DELETE"])
@authenticated_api
def emergency_contact(request):
    contact = EmergencyContact.objects.filter(user=request.user).first()

    if request.method == "GET":
        if contact is None:
            return JsonResponse({"configured": False, "enabled": False, "consent_confirmed": False})
        return JsonResponse(
            {
                "configured": True,
                "enabled": contact.enabled,
                "consent_confirmed": contact.consent_confirmed,
                "name": contact.name,
                "relationship": contact.relationship,
                "phone": contact.phone,
                "email": contact.email,
            }
        )

    if request.method == "DELETE":
        if contact is not None:
            contact.delete()
        return JsonResponse({"configured": False, "enabled": False, "consent_confirmed": False})

    data, error = _json_object(request)
    if error:
        return error
    name = data.get("name", "").strip() if isinstance(data.get("name"), str) else ""
    relationship = data.get("relationship", "").strip() if isinstance(data.get("relationship"), str) else ""
    phone = data.get("phone", "").strip() if isinstance(data.get("phone"), str) else ""
    email = data.get("email", "").strip() if isinstance(data.get("email"), str) else ""
    enabled = data.get("enabled", False)
    consent_confirmed = data.get("consent_confirmed", False)

    if not name or len(name) > 100:
        return JsonResponse({"error": "name must be 1 to 100 characters"}, status=400)
    if not relationship or len(relationship) > 50:
        return JsonResponse({"error": "relationship must be 1 to 50 characters"}, status=400)
    if not phone or len(phone) > 30:
        return JsonResponse({"error": "phone must be 1 to 30 characters"}, status=400)
    if not isinstance(enabled, bool) or not isinstance(consent_confirmed, bool):
        return JsonResponse({"error": "enabled and consent_confirmed must be booleans"}, status=400)
    if enabled and not consent_confirmed:
        return JsonResponse(
            {"error": "Consent must be confirmed before enabling emergency contact"},
            status=400,
        )
    if email:
        try:
            validate_email(email)
        except ValidationError:
            return JsonResponse({"error": "A valid email address is required"}, status=400)

    contact, _ = EmergencyContact.objects.update_or_create(
        user=request.user,
        defaults={
            "name": name,
            "relationship": relationship,
            "phone": phone,
            "email": email,
            "enabled": enabled,
            "consent_confirmed": consent_confirmed,
        },
    )
    return JsonResponse(
        {
            "configured": True,
            "enabled": contact.enabled,
            "consent_confirmed": contact.consent_confirmed,
            "name": contact.name,
            "relationship": contact.relationship,
            "phone": contact.phone,
            "email": contact.email,
        },
        status=200,
    )


def _sensor_reading_data(reading):
    return {
        "heart_rate": reading.heart_rate,
        "spo2": reading.spo2,
        "received_at": reading.received_at,
        "source": reading.source,
        "hardware_verified": False,
    }


def _valid_measurement(value, minimum, maximum):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return False
    try:
        numeric_value = float(value)
    except OverflowError:
        return False
    return math.isfinite(numeric_value) and minimum <= numeric_value <= maximum


@require_GET
@authenticated_api
def sensor_history(request):
    try:
        limit = int(request.GET.get("limit", "50"))
    except (TypeError, ValueError):
        limit = 50
    limit = max(1, min(limit, 100))
    readings = list(
        SensorReading.objects.filter(
            user=request.user,
        ).order_by("-id")[:limit]
    )
    readings.reverse()
    return JsonResponse(
        {
            "readings": [
                {
                    "heart_rate": reading.heart_rate,
                    "spo2": reading.spo2,
                    "received_at": reading.received_at,
                    "source": reading.source,
                    "hardware_verified": False,
                }
                for reading in readings
            ]
        }
    )


@csrf_exempt
@require_http_methods(["GET", "POST"])
def sensor(request):
    if request.method == "GET":
        recent_readings = list(SensorReading.objects.all()[:24])
        reading = recent_readings[0] if recent_readings else None
        history = [
            _sensor_reading_data(item) for item in reversed(recent_readings)
        ]
        if reading is None:
            return JsonResponse(
                {
                    "available": False,
                    "status": "unavailable",
                    "reading": None,
                    "history": [],
                    "hardware_verified": False,
                }
            )
        return JsonResponse(
            {
                "available": True,
                "status": "available",
                "reading": _sensor_reading_data(reading),
                "history": history,
                "hardware_verified": False,
            }
        )

    configured_token = getattr(settings, "MINDCOZ_SENSOR_API_TOKEN", "")
    if not configured_token:
        return JsonResponse(
            {"error": "Sensor ingestion is not configured"}, status=503
        )
    authorization = request.headers.get("Authorization", "")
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

    reading = SensorReading.objects.create(
        heart_rate=heart_rate,
        spo2=spo2,
        source="physical",
    )
    return JsonResponse(
        {
            "status": "accepted",
            "reading": _sensor_reading_data(reading),
            "hardware_verified": False,
        },
        status=201,
    )
