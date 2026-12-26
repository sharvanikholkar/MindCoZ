import asyncio
import io
import json
import hashlib
import os
import re
import subprocess
import sys
import urllib.error
import uuid
from datetime import timedelta
from unittest.mock import patch

from asgiref.sync import async_to_sync, sync_to_async
from channels.testing import WebsocketCommunicator
from django.contrib.auth import get_user_model
from django.contrib.messages import get_messages
from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.db import DatabaseError, connection
from django.db.migrations.executor import MigrationExecutor
from django.db.models.query import QuerySet
from django.test import Client, TestCase, TransactionTestCase, override_settings
from django.urls import reverse
from django.utils import timezone

from .conversation import (
    AIProviderError,
    analyze_safety,
    analyze_safety_detail,
    analyze_topics,
    gemini_reply,
)
from .models import (
    ChatMessage,
    FaceExpression,
    MoodLog,
    RobotDevice,
    RobotCommand,
    SafetyEvent,
    SensorReading,
)


class SensorReadingMigrationCompatibilityTests(TransactionTestCase):
    migrate_from = ("MindCoZ_BackEnd", "0004_safetyevent")
    migrate_to = ("MindCoZ_BackEnd", "0005_sensorreading_user_robotdevice_sensorreading_device")

    def setUp(self):
        super().setUp()
        executor = MigrationExecutor(connection)
        executor.migrate([self.migrate_from])
        old_apps = executor.loader.project_state([self.migrate_from]).apps
        HistoricalSensorReading = old_apps.get_model(
            "MindCoZ_BackEnd",
            "SensorReading",
        )
        HistoricalSensorReading.objects.create(
            heart_rate=72,
            spo2=98,
            source="simulated",
        )
        self.legacy_reading_id = HistoricalSensorReading.objects.get(
            heart_rate=72,
            spo2=98,
        ).pk

    def test_migration_0005_preserves_legacy_sensor_reading_as_unlinked(self):
        executor = MigrationExecutor(connection)
        executor.migrate([self.migrate_to])
        new_apps = executor.loader.project_state([self.migrate_to]).apps
        SensorReading = new_apps.get_model("MindCoZ_BackEnd", "SensorReading")
        reading = SensorReading.objects.get(pk=self.legacy_reading_id)

        self.assertEqual(reading.heart_rate, 72)
        self.assertEqual(reading.spo2, 98)
        self.assertEqual(reading.source, "simulated")
        self.assertIsNone(reading.device_id)
        self.assertIsNone(reading.user_id)

    def tearDown(self):
        executor = MigrationExecutor(connection)
        executor.migrate([("MindCoZ_BackEnd", "0008_robotcommand")])
        super().tearDown()

class Task6MigrationCompatibilityTests(TransactionTestCase):
    migrate_from = ("MindCoZ_BackEnd", "0005_sensorreading_user_robotdevice_sensorreading_device")
    migrate_to = ("MindCoZ_BackEnd", "0006_faceexpression_moodlog")
    latest_migration = ("MindCoZ_BackEnd", "0008_robotcommand")

    def test_migration_0006_creates_expression_and_mood_models(self):
        executor = MigrationExecutor(connection)
        executor.migrate([self.migrate_from])
        executor = MigrationExecutor(connection)
        executor.migrate([self.migrate_to])
        apps = executor.loader.project_state([self.migrate_to]).apps
        FaceExpression = apps.get_model("MindCoZ_BackEnd", "FaceExpression")
        MoodLog = apps.get_model("MindCoZ_BackEnd", "MoodLog")
        User = apps.get_model("auth", "User")

        self.assertIsNotNone(FaceExpression)
        self.assertIsNotNone(MoodLog)

        user = User.objects.create(username="migration-task6-user")
        face_expression = FaceExpression.objects.create(
            user_id=user.pk,
            label="HAPPY",
            confidence=0.75,
            source="simulated",
        )
        mood_log = MoodLog.objects.create(
            user_id=user.pk,
            mood="possible_positive_mood",
            topics=["positive_mood"],
        )

        retrieved_expression = FaceExpression.objects.get(pk=face_expression.pk)
        retrieved_mood = MoodLog.objects.get(pk=mood_log.pk)
        self.assertEqual(retrieved_expression.user_id, user.pk)
        self.assertEqual(retrieved_expression.label, "HAPPY")
        self.assertEqual(retrieved_expression.confidence, 0.75)
        self.assertEqual(retrieved_expression.source, "simulated")
        self.assertEqual(retrieved_mood.user_id, user.pk)
        self.assertEqual(retrieved_mood.mood, "possible_positive_mood")
        self.assertEqual(retrieved_mood.topics, ["positive_mood"])

    def test_migration_0007_defaults_existing_mood_rows_to_success(self):
        executor = MigrationExecutor(connection)
        executor.migrate([self.migrate_to])
        old_apps = executor.loader.project_state([self.migrate_to]).apps
        User = old_apps.get_model("auth", "User")
        MoodLog = old_apps.get_model("MindCoZ_BackEnd", "MoodLog")
        user = User.objects.create(username="migration-mood-user")
        MoodLog.objects.create(
            user_id=user.pk,
            mood="mixed_or_neutral",
            topics=[],
        )

        executor = MigrationExecutor(connection)
        executor.migrate([self.latest_migration])
        new_apps = executor.loader.project_state([self.latest_migration]).apps
        NewMoodLog = new_apps.get_model("MindCoZ_BackEnd", "MoodLog")
        mood_log = NewMoodLog.objects.get()
        self.assertEqual(mood_log.extraction_status, "success")

    def tearDown(self):
        executor = MigrationExecutor(connection)
        executor.migrate([self.latest_migration])
        super().tearDown()

class RobotCommandMigrationCompatibilityTests(TransactionTestCase):
    migrate_from = ("MindCoZ_BackEnd", "0007_moodlog_extraction_status")
    latest_migration = (
        "MindCoZ_BackEnd",
        "0009_alter_safetyevent_message_alter_safetyevent_user",
    )

    def test_migrations_create_robot_command_and_allow_safety_anonymization(self):
        executor = MigrationExecutor(connection)
        executor.migrate([self.migrate_from])
        executor = MigrationExecutor(connection)
        executor.migrate([self.latest_migration])
        apps = executor.loader.project_state([self.latest_migration]).apps
        RobotCommand = apps.get_model("MindCoZ_BackEnd", "RobotCommand")
        SafetyEvent = apps.get_model("MindCoZ_BackEnd", "SafetyEvent")
        ChatMessage = apps.get_model("MindCoZ_BackEnd", "ChatMessage")
        User = apps.get_model("auth", "User")
        RobotDevice = apps.get_model("MindCoZ_BackEnd", "RobotDevice")

        user = User.objects.create(username="migration-command-user")
        device = RobotDevice.objects.create(
            name="Migration Command Device",
            user_id=user.pk,
            token_hash="migration-only-not-used",
            is_active=True,
        )
        command = RobotCommand.objects.create(
            device_id=device.pk,
            user_id=user.pk,
            text="Migration command",
            expression="HAPPY",
            alert=False,
            lang="en",
            state="pending",
        )

        retrieved = RobotCommand.objects.get(pk=command.pk)
        self.assertEqual(retrieved.device_id, device.pk)
        self.assertEqual(retrieved.user_id, user.pk)
        self.assertEqual(retrieved.text, "Migration command")
        self.assertEqual(retrieved.expression, "HAPPY")
        self.assertEqual(retrieved.state, "pending")
        self.assertIsNone(retrieved.delivered_at)
        self.assertIsNone(retrieved.received_at)

        chat_message = ChatMessage.objects.create(
            user_id=user.pk,
            role="user",
            content="Safety migration check",
            input_mode="text",
        )
        event = SafetyEvent.objects.create(
            user_id=user.pk,
            message_id=chat_message.pk,
            matched_category="self_harm",
            language="en",
        )
        SafetyEvent.objects.filter(pk=event.pk).update(
            user_id=None,
            message_id=None,
        )
        event.refresh_from_db()
        self.assertIsNone(event.user_id)
        self.assertIsNone(event.message_id)

    def tearDown(self):
        executor = MigrationExecutor(connection)
        executor.migrate([self.latest_migration])
        super().tearDown()
