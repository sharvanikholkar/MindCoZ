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


class RateLimitTests(TestCase):
    def setUp(self):
        cache.clear()
        self.user = get_user_model().objects.create_user(
            username="rate-limit-user",
            password="test-password",
        )

    def _login(self, client, remote_addr="192.0.2.10", **extra):
        return client.post(
            "/api/login",
            data=json.dumps({
                "username": "rate-limit-user",
                "password": "test-password",
            }),
            content_type="application/json",
            REMOTE_ADDR=remote_addr,
            **extra
        )

    @override_settings(
        MINDCOZ_LOGIN_RATE_LIMIT=2,
        MINDCOZ_LOGIN_RATE_WINDOW_SECONDS=60,
    )
    def test_login_allows_configured_requests_then_returns_429(self):
        first = self._login(Client())
        second = self._login(Client())
        limited = self._login(Client())

        self.assertEqual(first.status_code, 200)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(limited.status_code, 429)
        self.assertEqual(limited.json(), {"error": "Rate limit exceeded"})
        self.assertGreaterEqual(int(limited["Retry-After"]), 1)

    @override_settings(
        MINDCOZ_LOGIN_RATE_LIMIT=1,
        MINDCOZ_LOGIN_RATE_WINDOW_SECONDS=60,
    )
    def test_login_limit_uses_remote_address_not_forwarded_header(self):
        first = self._login(Client(), HTTP_X_FORWARDED_FOR="198.51.100.1")
        same_ip = self._login(Client(), HTTP_X_FORWARDED_FOR="198.51.100.2")
        other_ip = self._login(Client(), remote_addr="192.0.2.11")

        self.assertEqual(first.status_code, 200)
        self.assertEqual(same_ip.status_code, 429)
        self.assertEqual(other_ip.status_code, 200)

    @override_settings(
        MINDCOZ_CHAT_RATE_LIMIT=2,
        MINDCOZ_CHAT_RATE_WINDOW_SECONDS=60,
    )
    @patch("MindCoZ_BackEnd.views.gemini_reply", return_value="Rate-limited reply")
    def test_chat_allows_configured_requests_then_returns_429(self, provider):
        client = Client()
        client.force_login(self.user)
        payload = json.dumps({"message": "Hello"})

        first = client.post(
            "/api/chat",
            data=payload,
            content_type="application/json",
        )
        second = client.post(
            "/api/chat",
            data=payload,
            content_type="application/json",
        )
        limited = client.post(
            "/api/chat",
            data=payload,
            content_type="application/json",
        )

        self.assertEqual(first.status_code, 200)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(limited.status_code, 429)
        self.assertEqual(provider.call_count, 2)

    @override_settings(
        MINDCOZ_CHAT_RATE_LIMIT=1,
        MINDCOZ_CHAT_RATE_WINDOW_SECONDS=60,
    )
    @patch("MindCoZ_BackEnd.views.gemini_reply", return_value="Isolated reply")
    def test_chat_rate_limit_is_per_authenticated_user(self, provider):
        first_client = Client()
        first_client.force_login(self.user)
        other_user = get_user_model().objects.create_user(
            username="another-rate-limit-user",
            password="test-password",
        )
        second_client = Client()
        second_client.force_login(other_user)
        payload = json.dumps({"message": "Hello"})

        first_user_request = first_client.post(
            "/api/chat",
            data=payload,
            content_type="application/json",
        )
        other_user_request = second_client.post(
            "/api/chat",
            data=payload,
            content_type="application/json",
        )
        limited = first_client.post(
            "/api/chat",
            data=payload,
            content_type="application/json",
        )

        self.assertEqual(first_user_request.status_code, 200)
        self.assertEqual(other_user_request.status_code, 200)
        self.assertEqual(limited.status_code, 429)
        self.assertEqual(provider.call_count, 2)

class ProfileAndDataDeletionTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(
            username="profile-student-a",
            password="test-password",
            first_name="Student",
            last_name="A",
        )
        self.other_user = get_user_model().objects.create_user(
            username="profile-student-b",
            password="test-password",
            first_name="Student",
            last_name="B",
        )
        self.client.force_login(self.user)

    def _create_device(self, user, name, token):
        return RobotDevice.objects.create(
            name=name,
            user=user,
            token_hash=hashlib.sha256(token.encode("utf-8")).hexdigest(),
            is_active=True,
        )

    def _create_student_records(self, user, suffix):
        device = self._create_device(
            user,
            "Robot {}".format(suffix),
            "{}-device-token".format(suffix),
        )
        message = ChatMessage.objects.create(
            user=user,
            role="user",
            content="Private chat {}".format(suffix),
        )
        event = SafetyEvent.objects.create(
            user=user,
            message=message,
            matched_category="self_harm",
            language="en",
        )
        mood = MoodLog.objects.create(
            user=user,
            mood="possible_distress",
            topics=["worry"],
        )
        expression = FaceExpression.objects.create(
            user=user,
            label="CALM",
            confidence=0.8,
            source="simulated",
        )
        reading = SensorReading.objects.create(
            heart_rate=72,
            spo2=98,
            source="simulated",
            device=device,
            user=user,
        )
        pending_command = RobotCommand.objects.create(
            device=device,
            user=user,
            text="Pending {}".format(suffix),
            state="pending",
        )
        delivered_command = RobotCommand.objects.create(
            device=device,
            user=user,
            text="Delivered {}".format(suffix),
            state="delivered",
            delivered_at=timezone.now(),
        )
        return {
            "device": device,
            "message": message,
            "event": event,
            "mood": mood,
            "expression": expression,
            "reading": reading,
            "pending_command": pending_command,
            "delivered_command": delivered_command,
        }

    def test_profile_requires_session_authentication(self):
        response = Client().get("/api/profile")

        self.assertEqual(response.status_code, 401)

    def test_profile_returns_only_current_students_information(self):
        own_device = self._create_device(
            self.user,
            "A's device",
            "profile-a-token",
        )
        other_device = self._create_device(
            self.other_user,
            "B's device",
            "profile-b-token",
        )

        response = self.client.get("/api/profile")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {
            "student": {
                "id": self.user.pk,
                "username": "profile-student-a",
                "display_name": "Student A",
            },
            "linked_devices": [
                {"device_id": str(own_device.pk), "active": True},
            ],
        })
        self.assertNotIn(str(self.other_user.pk), response.content.decode("utf-8"))
        self.assertNotIn(str(other_device.pk), response.content.decode("utf-8"))

    def test_data_deletion_requires_session_authentication(self):
        response = Client().delete("/api/profile/data")

        self.assertEqual(response.status_code, 401)

    def test_data_deletion_requires_csrf_token(self):
        strict_client = Client(enforce_csrf_checks=True)
        strict_client.force_login(self.user)

        rejected = strict_client.delete("/api/profile/data")
        self.assertEqual(rejected.status_code, 403)

        strict_client.get("/api/csrf")
        csrf_token = strict_client.cookies["csrftoken"].value
        accepted = strict_client.delete(
            "/api/profile/data",
            HTTP_X_CSRFTOKEN=csrf_token,
        )
        self.assertEqual(accepted.status_code, 200)

    def test_deletion_anonymizes_events_and_preserves_account_device_and_other_data(
        self,
    ):
        own = self._create_student_records(self.user, "a")
        other = self._create_student_records(self.other_user, "b")

        response = self.client.delete("/api/profile/data")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {
            "status": "deleted",
            "deleted": {
                "chat_messages": 1,
                "mood_logs": 1,
                "face_expressions": 1,
                "sensor_readings": 1,
                "pending_robot_commands": 1,
            },
            "anonymized": {"safety_events": 1},
        })
        self.assertTrue(get_user_model().objects.filter(pk=self.user.pk).exists())
        self.assertTrue(RobotDevice.objects.filter(pk=own["device"].pk).exists())
        self.assertFalse(ChatMessage.objects.filter(user=self.user).exists())
        self.assertFalse(MoodLog.objects.filter(user=self.user).exists())
        self.assertFalse(FaceExpression.objects.filter(user=self.user).exists())
        self.assertFalse(SensorReading.objects.filter(user=self.user).exists())
        self.assertFalse(
            RobotCommand.objects.filter(
                user=self.user,
                state="pending",
            ).exists()
        )
        self.assertTrue(
            RobotCommand.objects.filter(
                pk=own["delivered_command"].pk,
                state="delivered",
            ).exists()
        )

        own_event = SafetyEvent.objects.get(pk=own["event"].pk)
        self.assertIsNone(own_event.user_id)
        self.assertIsNone(own_event.message_id)
        self.assertTrue(get_user_model().objects.filter(pk=self.other_user.pk).exists())
        self.assertTrue(RobotDevice.objects.filter(pk=other["device"].pk).exists())
        self.assertTrue(ChatMessage.objects.filter(pk=other["message"].pk).exists())
        self.assertTrue(SafetyEvent.objects.filter(
            pk=other["event"].pk,
            user=self.other_user,
            message=other["message"],
        ).exists())
        self.assertTrue(MoodLog.objects.filter(pk=other["mood"].pk).exists())
        self.assertTrue(FaceExpression.objects.filter(pk=other["expression"].pk).exists())
        self.assertTrue(SensorReading.objects.filter(pk=other["reading"].pk).exists())
        self.assertTrue(RobotCommand.objects.filter(
            pk=other["pending_command"].pk,
            state="pending",
        ).exists())
        self.assertTrue(RobotCommand.objects.filter(
            pk=other["delivered_command"].pk,
            state="delivered",
        ).exists())

    def test_repeated_data_deletion_is_safe_and_reports_zero_counts(self):
        own = self._create_student_records(self.user, "repeat")
        first = self.client.delete("/api/profile/data")
        second = self.client.delete("/api/profile/data")

        self.assertEqual(first.status_code, 200)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(second.json(), {
            "status": "deleted",
            "deleted": {
                "chat_messages": 0,
                "mood_logs": 0,
                "face_expressions": 0,
                "sensor_readings": 0,
                "pending_robot_commands": 0,
            },
            "anonymized": {"safety_events": 0},
        })
        self.assertTrue(RobotDevice.objects.filter(pk=own["device"].pk).exists())
        self.assertTrue(SafetyEvent.objects.filter(
            pk=own["event"].pk,
            user__isnull=True,
            message__isnull=True,
        ).exists())

    def test_deletion_transaction_rolls_back_partial_changes(self):
        own = self._create_student_records(self.user, "rollback")
        original_delete = QuerySet.delete

        def fail_on_mood_log(queryset):
            if queryset.model is MoodLog:
                raise DatabaseError("simulated mood deletion failure")
            return original_delete(queryset)

        with patch.object(QuerySet, "delete", new=fail_on_mood_log):
            with self.assertRaises(DatabaseError):
                self.client.delete("/api/profile/data")

        self.assertTrue(ChatMessage.objects.filter(pk=own["message"].pk).exists())
        self.assertTrue(MoodLog.objects.filter(pk=own["mood"].pk).exists())
        self.assertTrue(FaceExpression.objects.filter(pk=own["expression"].pk).exists())
        self.assertTrue(SensorReading.objects.filter(pk=own["reading"].pk).exists())
        self.assertTrue(RobotCommand.objects.filter(
            pk=own["pending_command"].pk,
            state="pending",
        ).exists())
        event = SafetyEvent.objects.get(pk=own["event"].pk)
        self.assertEqual(event.user_id, self.user.pk)
        self.assertEqual(event.message_id, own["message"].pk)

class ProductionSettingsTests(TestCase):
    SETTINGS_PROBE = (
        "import json; from MindCoZ import settings; "
        "print(json.dumps({"
        "'debug': settings.DEBUG, "
        "'secret_key_configured': bool(settings.SECRET_KEY), "
        "'allowed_hosts': settings.ALLOWED_HOSTS, "
        "'session_cookie_secure': getattr(settings, 'SESSION_COOKIE_SECURE', False), "
        "'csrf_cookie_secure': getattr(settings, 'CSRF_COOKIE_SECURE', False), "
        "'login_limit': settings.MINDCOZ_LOGIN_RATE_LIMIT, "
        "'login_window': settings.MINDCOZ_LOGIN_RATE_WINDOW_SECONDS, "
        "'chat_limit': settings.MINDCOZ_CHAT_RATE_LIMIT, "
        "'chat_window': settings.MINDCOZ_CHAT_RATE_WINDOW_SECONDS"
        "}))"
    )

    def _environment(self):
        environment = os.environ.copy()
        for name in (
            "DJANGO_SECRET_KEY",
            "DJANGO_ALLOWED_HOSTS",
            "MINDCOZ_PRODUCTION",
            "MINDCOZ_LOGIN_RATE_LIMIT",
            "MINDCOZ_LOGIN_RATE_WINDOW_SECONDS",
            "MINDCOZ_CHAT_RATE_LIMIT",
            "MINDCOZ_CHAT_RATE_WINDOW_SECONDS",
        ):
            environment.pop(name, None)
        environment["PYTHONDONTWRITEBYTECODE"] = "1"
        project_root = os.path.abspath(
            os.path.join(os.path.dirname(__file__), "..")
        )
        current_pythonpath = environment.get("PYTHONPATH", "")
        environment["PYTHONPATH"] = os.pathsep.join(
            value for value in (project_root, current_pythonpath) if value
        )
        return environment, project_root

    def _run_probe(self, environment):
        _, project_root = self._environment()
        return subprocess.run(
            [sys.executable, "-c", self.SETTINGS_PROBE],
            cwd=project_root,
            env=environment,
            capture_output=True,
            text=True,
            check=False,
        )

    def test_production_settings_require_secret_and_explicit_hosts(self):
        environment, _ = self._environment()
        environment.update({
            "MINDCOZ_PRODUCTION": "1",
            "DJANGO_ALLOWED_HOSTS": "api.example.test",
        })
        missing_secret = self._run_probe(environment)
        self.assertNotEqual(missing_secret.returncode, 0)
        self.assertIn(
            "DJANGO_SECRET_KEY must be configured",
            missing_secret.stderr,
        )

        environment["DJANGO_SECRET_KEY"] = "settings-test-secret"
        environment.pop("DJANGO_ALLOWED_HOSTS")
        missing_hosts = self._run_probe(environment)
        self.assertNotEqual(missing_hosts.returncode, 0)
        self.assertIn(
            "DJANGO_ALLOWED_HOSTS must be explicitly configured",
            missing_hosts.stderr,
        )
        self.assertNotIn("settings-test-secret", missing_hosts.stdout)
        self.assertNotIn("settings-test-secret", missing_hosts.stderr)

        environment["DJANGO_ALLOWED_HOSTS"] = "*"
        wildcard_hosts = self._run_probe(environment)
        self.assertNotEqual(wildcard_hosts.returncode, 0)
        self.assertIn(
            "DJANGO_ALLOWED_HOSTS must not contain a wildcard",
            wildcard_hosts.stderr,
        )

    def test_production_configuration_disables_debug_and_secures_cookies(self):
        environment, _ = self._environment()
        test_secret = "settings-test-secret-not-for-output"
        environment.update({
            "MINDCOZ_PRODUCTION": "1",
            "DJANGO_SECRET_KEY": test_secret,
            "DJANGO_ALLOWED_HOSTS": "api.example.test,admin.example.test",
            "MINDCOZ_LOGIN_RATE_LIMIT": "4",
            "MINDCOZ_LOGIN_RATE_WINDOW_SECONDS": "75",
            "MINDCOZ_CHAT_RATE_LIMIT": "12",
            "MINDCOZ_CHAT_RATE_WINDOW_SECONDS": "90",
        })

        result = self._run_probe(environment)

        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertNotIn(test_secret, result.stdout)
        self.assertNotIn(test_secret, result.stderr)
        configured = json.loads(result.stdout.strip())
        self.assertFalse(configured["debug"])
        self.assertTrue(configured["secret_key_configured"])
        self.assertEqual(
            configured["allowed_hosts"],
            ["api.example.test", "admin.example.test"],
        )
        self.assertTrue(configured["session_cookie_secure"])
        self.assertTrue(configured["csrf_cookie_secure"])
        self.assertEqual(configured["login_limit"], 4)
        self.assertEqual(configured["login_window"], 75)
        self.assertEqual(configured["chat_limit"], 12)
        self.assertEqual(configured["chat_window"], 90)

    def test_development_settings_remain_usable(self):
        environment, _ = self._environment()
        environment["MINDCOZ_PRODUCTION"] = "0"

        result = self._run_probe(environment)

        self.assertEqual(result.returncode, 0, result.stderr)
        configured = json.loads(result.stdout.strip())
        self.assertTrue(configured["debug"])
        self.assertTrue(configured["secret_key_configured"])
        self.assertEqual(
            configured["allowed_hosts"],
            ["127.0.0.1", "localhost"],
        )
        self.assertFalse(configured["session_cookie_secure"])
        self.assertFalse(configured["csrf_cookie_secure"])

    def test_invalid_rate_limit_environment_value_fails_configuration(self):
        environment, _ = self._environment()
        environment["MINDCOZ_CHAT_RATE_LIMIT"] = "0"

        result = self._run_probe(environment)

        self.assertNotEqual(result.returncode, 0)
        self.assertIn(
            "MINDCOZ_CHAT_RATE_LIMIT must be a positive integer",
            result.stderr,
        )
