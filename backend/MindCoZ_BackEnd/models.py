from django.conf import settings
from django.db import models
from django.core.exceptions import ValidationError
import math
import uuid


class ChatMessage(models.Model):
    ROLE_CHOICES = [
        ("user", "User"),
        ("assistant", "Assistant"),
    ]
    INPUT_MODE_CHOICES = [
        ("text", "Text"),
        ("voice", "Voice"),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="chat_messages",
    )
    role = models.CharField(max_length=9, choices=ROLE_CHOICES)
    content = models.TextField()
    input_mode = models.CharField(
        max_length=5,
        choices=INPUT_MODE_CHOICES,
        default="text",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]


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
        null=True,
        blank=True,
    )
    message = models.ForeignKey(
        ChatMessage,
        on_delete=models.SET_NULL,
        related_name="safety_events",
        null=True,
        blank=True,
    )
    matched_category = models.CharField(max_length=32)
    language = models.CharField(max_length=9, choices=LANGUAGE_CHOICES)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["message"],
                name="unique_safety_event_per_chat_message",
            )
        ]


class RobotDevice(models.Model):
    name = models.CharField(max_length=100)
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="robot_device",
    )
    token_hash = models.CharField(max_length=64, editable=False)
    is_active = models.BooleanField(default=True)
    last_seen = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name", "id"]

    def __str__(self):
        return self.name


class SensorReading(models.Model):
    SOURCE_CHOICES = [
        ("unspecified", "Unspecified"),
        ("simulated", "Simulated"),
        ("physical", "Physical source, not hardware-verified"),
    ]

    heart_rate = models.FloatField()
    spo2 = models.FloatField()
    source = models.CharField(max_length=12, choices=SOURCE_CHOICES, default="unspecified")
    device = models.ForeignKey(
        "RobotDevice",
        on_delete=models.SET_NULL,
        related_name="sensor_readings",
        null=True,
        blank=True,
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="sensor_readings",
        null=True,
        blank=True,
    )
    received_at = models.DateTimeField(auto_now_add=True)

    def clean(self):
        super().clean()
        if self.device_id is not None:
            if self.user_id is None:
                raise ValidationError({"user": "Device-linked readings require a user."})
            if self.device.user_id != self.user_id:
                raise ValidationError({
                    "user": "SensorReading.user must match SensorReading.device.user.",
                })

    def save(self, *args, **kwargs):
        # Device-linked readings use normal save/full_clean validation.
        # bulk_create, bulk_update, and raw SQL bypass this method and must
        # perform equivalent ownership validation before writing.
        self.full_clean()
        super().save(*args, **kwargs)

    class Meta:
        ordering = ["-id"]


class FaceExpression(models.Model):
    LABEL_CHOICES = [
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
    confidence = models.FloatField()
    source = models.CharField(max_length=9, choices=SOURCE_CHOICES)
    created_at = models.DateTimeField(auto_now_add=True)

    def clean(self):
        super().clean()
        if isinstance(self.confidence, bool):
            raise ValidationError({"confidence": "Confidence must be between 0 and 1."})
        if not isinstance(self.confidence, (int, float)):
            raise ValidationError({"confidence": "Confidence must be between 0 and 1."})
        numeric_confidence = float(self.confidence)
        if not math.isfinite(numeric_confidence) or not (0 <= numeric_confidence <= 1):
            raise ValidationError({"confidence": "Confidence must be between 0 and 1."})

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)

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
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]


class RobotCommand(models.Model):
    STATE_CHOICES = [
        ("pending", "Pending"),
        ("delivered", "Delivered"),
        ("received", "Received"),
    ]
    EXPRESSION_CHOICES = [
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
    LANG_CHOICES = [
        ("en", "English"),
        ("hi", "Hindi"),
    ]

    command_id = models.UUIDField(default=uuid.uuid4, editable=False, unique=True)
    device = models.ForeignKey(
        "RobotDevice",
        on_delete=models.PROTECT,
        related_name="robot_commands",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="robot_commands",
    )
    text = models.TextField(null=True, blank=True)
    expression = models.CharField(
        max_length=9,
        choices=EXPRESSION_CHOICES,
        null=True,
        blank=True,
    )
    alert = models.BooleanField(default=False)
    lang = models.CharField(
        max_length=9,
        choices=LANG_CHOICES,
        default="en",
    )
    state = models.CharField(
        max_length=9,
        choices=STATE_CHOICES,
        default="pending",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    received_at = models.DateTimeField(null=True, blank=True)

    def clean(self):
        super().clean()

        if self.device_id is not None:
            if self.user_id is None:
                raise ValidationError({
                    "user": "A RobotCommand requires a student user.",
                })
            if self.device.user_id != self.user_id:
                raise ValidationError({
                    "user": "RobotCommand.user must match RobotCommand.device.user.",
                })

        if self.state == "received" and self.received_at is None:
            raise ValidationError({
                "received_at": "A received command must have received_at.",
            })

        if self.state != "received" and self.received_at is not None:
            raise ValidationError({
                "received_at": "Only received commands may have received_at.",
            })

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)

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
                condition=models.Q(
                    state__in=["pending", "delivered", "received"]
                ),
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
