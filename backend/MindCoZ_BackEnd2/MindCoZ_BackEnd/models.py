import uuid

from django.conf import settings
from django.db import models


class ChatConversation(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="chat_conversations",
    )
    title = models.CharField(max_length=100, default="New conversation")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at", "-id"]


class ChatMessage(models.Model):
    ROLE_CHOICES = [
        ("user", "User"),
        ("assistant", "Assistant"),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="chat_messages",
    )
    conversation = models.ForeignKey(
        ChatConversation,
        on_delete=models.CASCADE,
        related_name="messages",
    )
    role = models.CharField(max_length=9, choices=ROLE_CHOICES)
    content = models.TextField()
    input_mode = models.CharField(
        max_length=5,
        choices=[("text", "Text"), ("voice", "Voice")],
        default="text",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]


class SensorReading(models.Model):
    SOURCE_CHOICES = [
        ("unspecified", "Unspecified"),
        ("simulated", "Simulated"),
        ("physical", "Physical source, not hardware-verified"),
    ]

    heart_rate = models.FloatField()
    spo2 = models.FloatField()
    received_at = models.DateTimeField(auto_now_add=True)
    source = models.CharField(
        max_length=12,
        choices=SOURCE_CHOICES,
        default="unspecified",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="sensor_readings",
        blank=True,
        null=True,
    )
    device = models.ForeignKey(
        "RobotDevice",
        on_delete=models.SET_NULL,
        related_name="sensor_readings",
        blank=True,
        null=True,
    )

    class Meta:
        ordering = ["-id"]


class SafetyEvent(models.Model):
    LANGUAGE_CHOICES = [
        ("en", "English"),
        ("hi", "Hindi"),
        ("hinglish", "Hinglish"),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        related_name="safety_events",
        blank=True,
        null=True,
    )
    message = models.ForeignKey(
        ChatMessage,
        on_delete=models.SET_NULL,
        related_name="safety_events",
        blank=True,
        null=True,
    )
    matched_category = models.CharField(max_length=32)
    language = models.CharField(max_length=9, choices=LANGUAGE_CHOICES)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=("message",),
                name="unique_safety_event_per_chat_message",
            )
        ]


class FaceExpression(models.Model):
    LABEL_CHOICES = [
        ("DISGUST", "Disgust"),
        ("HAPPY", "Happy"),
        ("SAD", "Sad"),
        ("ANGRY", "Angry"),
        ("STRESSED", "Stressed"),
        ("NEUTRAL", "Neutral"),
        ("SURPRISED", "Surprised"),
        ("FEARFUL", "Fearful"),
        ("CONFUSED", "Confused"),
        ("CALM", "Calm"),
        ("EXCITED", "Excited"),
    ]
    SOURCE_CHOICES = [
        ("webcam", "Webcam"),
        ("esp32cam", "ESP32-CAM"),
        ("simulated", "Simulated"),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="face_expressions",
    )
    label = models.CharField(max_length=9, choices=LABEL_CHOICES)
    confidence = models.FloatField(null=True, blank=True)
    source = models.CharField(max_length=9, choices=SOURCE_CHOICES)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at", "-id"]


class MoodLog(models.Model):
    MOOD_CHOICES = [
        ("possible_distress", "Possible distress"),
        ("possible_positive_mood", "Possible positive mood"),
        ("mixed_or_neutral", "Mixed or neutral"),
    ]
    EXTRACTION_STATUS_CHOICES = [
        ("success", "Success"),
        ("failed", "Failed"),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="mood_logs",
    )
    mood = models.CharField(max_length=23, choices=MOOD_CHOICES)
    topics = models.JSONField(default=list)
    extraction_status = models.CharField(
        max_length=7,
        choices=EXTRACTION_STATUS_CHOICES,
        default="success",
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at", "-id"]


class RobotDevice(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="robot_device",
    )
    name = models.CharField(max_length=100)
    token_hash = models.CharField(max_length=64, editable=False)
    is_active = models.BooleanField(default=True)
    last_seen = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name", "id"]


class RobotCommand(models.Model):
    EXPRESSION_CHOICES = FaceExpression.LABEL_CHOICES
    STATE_CHOICES = [
        ("pending", "Pending"),
        ("delivered", "Delivered"),
        ("received", "Received"),
    ]
    LANG_CHOICES = [
        ("en", "English"),
        ("hi", "Hindi"),
    ]

    device = models.ForeignKey(
        RobotDevice,
        on_delete=models.PROTECT,
        related_name="robot_commands",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="robot_commands",
    )
    command_id = models.UUIDField(default=uuid.uuid4, editable=False, unique=True)
    text = models.TextField(blank=True, null=True)
    expression = models.CharField(
        max_length=9,
        choices=EXPRESSION_CHOICES,
        blank=True,
        null=True,
    )
    alert = models.BooleanField(default=False)
    lang = models.CharField(max_length=9, choices=LANG_CHOICES, default="en")
    state = models.CharField(max_length=9, choices=STATE_CHOICES, default="pending")
    created_at = models.DateTimeField(auto_now_add=True)
    delivered_at = models.DateTimeField(blank=True, null=True)
    received_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        ordering = ["created_at", "id"]
        indexes = [
            models.Index(
                fields=["device", "state", "created_at", "id"],
                name="rc_device_state_created",
            ),
            models.Index(
                fields=["device", "created_at", "id"],
                name="rc_device_created",
            ),
            models.Index(
                fields=["user", "created_at", "id"],
                name="rc_user_created",
            ),
        ]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(state__in=["pending", "delivered", "received"]),
                name="robot_command_valid_state",
            ),
            models.CheckConstraint(
                condition=(
                    models.Q(state="received", received_at__isnull=False)
                    | ~models.Q(state="received")
                ),
                name="robot_command_received_timestamp",
            ),
        ]


class EmergencyContact(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="emergency_contact",
    )
    name = models.CharField(max_length=100)
    relationship = models.CharField(max_length=50)
    phone = models.CharField(max_length=30)
    email = models.EmailField(blank=True)
    enabled = models.BooleanField(default=False)
    consent_confirmed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class SafetyNotificationLog(models.Model):
    STATUS_CHOICES = [
        ("not_sent", "Not sent"),
        ("queued", "Queued"),
        ("delivered", "Delivered"),
        ("failed", "Failed"),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="safety_notification_logs",
    )
    risk_level = models.CharField(max_length=9)
    status = models.CharField(max_length=9, choices=STATUS_CHOICES, default="not_sent")
    detail = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]


class CheckIn(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    mood = models.CharField(max_length=16)
    note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    mood_date = models.DateField(null=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user", "mood_date"], name="one_daily_checkin")
        ]


class AccountDetails(models.Model):
    phone = models.CharField(max_length=10, blank=True, default="")
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    birth_date = models.DateField(null=True, blank=True)
    role = models.CharField(max_length=80, blank=True)
    field = models.CharField(max_length=100, blank=True)


class ContactRequest(models.Model):
    name = models.CharField(max_length=100)
    email = models.EmailField()
    message = models.TextField(max_length=2000)
    created_at = models.DateTimeField(auto_now_add=True)
    resolved = models.BooleanField(default=False)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"MC-{self.pk} from {self.name}"


class SignupCode(models.Model):
    email = models.EmailField()
    secret = models.CharField(max_length=128)
    attempts = models.PositiveSmallIntegerField(default=0)
    expires_at = models.DateTimeField(db_index=True)
