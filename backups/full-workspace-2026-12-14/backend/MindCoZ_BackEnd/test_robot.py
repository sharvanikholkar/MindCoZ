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


class RobotCommandChatCreationTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(
            username="chat-command-owner",
            password="test-password",
        )
        self.client.force_login(self.user)

    def _create_device(self, user, name, token):
        return RobotDevice.objects.create(
            name=name,
            user=user,
            token_hash=hashlib.sha256(token.encode("utf-8")).hexdigest(),
            is_active=True,
        )

    @patch("MindCoZ_BackEnd.views.gemini_reply", return_value="Robot response")
    def test_chat_creates_pending_command_for_authenticated_users_active_device(
        self, provider
    ):
        device = self._create_device(self.user, "Chat robot", "chat-robot-token")

        response = self.client.post(
            "/api/chat",
            data=json.dumps({"message": "Hello", "lang": "hi"}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        command = RobotCommand.objects.get()
        self.assertEqual(command.device, device)
        self.assertEqual(command.user, self.user)
        self.assertEqual(command.text, response.json()["response"])
        self.assertEqual(command.text, "Robot response")
        self.assertEqual(command.state, "pending")
        self.assertEqual(command.lang, "hi")
        self.assertIsNone(command.expression)
        self.assertFalse(command.alert)
        provider.assert_called_once()

    @patch("MindCoZ_BackEnd.views.gemini_reply", return_value="Private reply")
    def test_chat_command_is_scoped_to_authenticated_users_device(self, provider):
        own_device = self._create_device(
            self.user,
            "Own robot",
            "own-chat-robot-token",
        )
        other_user = get_user_model().objects.create_user(
            username="other-chat-command-owner",
            password="test-password",
        )
        self._create_device(
            other_user,
            "Other robot",
            "other-chat-robot-token",
        )

        response = self.client.post(
            "/api/chat",
            data=json.dumps({"message": "Hello"}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        commands = list(RobotCommand.objects.all())
        self.assertEqual(len(commands), 1)
        self.assertEqual(commands[0].device, own_device)
        self.assertEqual(commands[0].user, self.user)
        provider.assert_called_once()

    @patch("MindCoZ_BackEnd.views.gemini_reply", return_value="Saved reply")
    def test_chat_without_robot_device_succeeds_without_command(self, provider):
        response = self.client.post(
            "/api/chat",
            data=json.dumps({"message": "Hello"}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(ChatMessage.objects.filter(user=self.user).count(), 2)
        self.assertEqual(
            ChatMessage.objects.get(user=self.user, role="assistant").content,
            "Saved reply",
        )
        self.assertEqual(RobotCommand.objects.count(), 0)
        provider.assert_called_once()

    @patch("MindCoZ_BackEnd.views.gemini_reply", return_value="Saved reply")
    def test_chat_with_only_inactive_device_succeeds_without_command(self, provider):
        RobotDevice.objects.create(
            name="Inactive robot",
            user=self.user,
            token_hash=hashlib.sha256(b"inactive-chat-robot").hexdigest(),
            is_active=False,
        )

        response = self.client.post(
            "/api/chat",
            data=json.dumps({"message": "Hello"}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(ChatMessage.objects.filter(user=self.user).count(), 2)
        self.assertEqual(RobotCommand.objects.count(), 0)
        provider.assert_called_once()

    def test_unauthenticated_chat_does_not_create_robot_command(self):
        self._create_device(self.user, "Chat robot", "unauthenticated-chat-token")
        self.client.logout()

        response = self.client.post(
            "/api/chat",
            data=json.dumps({"message": "Hello"}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 401)
        self.assertEqual(ChatMessage.objects.count(), 0)
        self.assertEqual(RobotCommand.objects.count(), 0)

    @patch("MindCoZ_BackEnd.views.gemini_reply")
    def test_safety_response_command_contains_only_user_facing_response(self, provider):
        self._create_device(self.user, "Safety robot", "safety-chat-robot-token")

        response = self.client.post(
            "/api/chat",
            data=json.dumps({"message": "I want to hurt myself"}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        command = RobotCommand.objects.get()
        self.assertEqual(command.text, response.json()["response"])
        self.assertNotIn("I want to hurt myself", command.text)
        self.assertNotIn("self_harm", command.text)
        self.assertFalse(command.alert)
        provider.assert_not_called()

    @patch(
        "MindCoZ_BackEnd.views.RobotCommand.save",
        side_effect=DatabaseError("command write failed"),
    )
    @patch("MindCoZ_BackEnd.views.gemini_reply", return_value="Persisted reply")
    def test_command_creation_failure_preserves_saved_chat_response(
        self, provider, command_save
    ):
        self._create_device(self.user, "Failing robot", "failing-chat-robot-token")

        with self.assertLogs("MindCoZ_BackEnd.views", level="ERROR"):
            response = self.client.post(
                "/api/chat",
                data=json.dumps({"message": "Hello"}),
                content_type="application/json",
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(ChatMessage.objects.filter(user=self.user).count(), 2)
        self.assertEqual(
            ChatMessage.objects.get(user=self.user, role="assistant").content,
            "Persisted reply",
        )
        self.assertEqual(RobotCommand.objects.count(), 0)
        provider.assert_called_once()
        command_save.assert_called_once()

class RobotCommandModelTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(
            username="robot-command-user",
            password="test-password",
        )
        self.device = RobotDevice.objects.create(
            name="Command Test Device",
            user=self.user,
            token_hash=hashlib.sha256(b"command-test-token").hexdigest(),
            is_active=True,
        )

    def test_robot_command_defaults_and_unique_command_id(self):
        first = RobotCommand.objects.create(
            device=self.device,
            user=self.user,
            text="Hello",
        )
        second = RobotCommand.objects.create(
            device=self.device,
            user=self.user,
            text="Second command",
        )

        self.assertNotEqual(first.command_id, second.command_id)
        self.assertEqual(first.state, "pending")
        self.assertFalse(first.alert)
        self.assertEqual(first.lang, "en")
        self.assertIsNone(first.expression)
        self.assertIsNone(first.delivered_at)
        self.assertIsNone(first.received_at)
        self.assertEqual(RobotCommand.objects.filter(device=self.device).count(), 2)

    def test_robot_command_rejects_mismatched_device_and_student(self):
        other_user = get_user_model().objects.create_user(
            username="other-command-student",
            password="test-password",
        )

        with self.assertRaises(ValidationError):
            RobotCommand.objects.create(
                device=self.device,
                user=other_user,
                text="Wrong owner",
            )

    def test_robot_command_accepts_all_expression_labels_and_nullable_expression(self):
        for label in (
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
        ):
            with self.subTest(label=label):
                command = RobotCommand.objects.create(
                    device=self.device,
                    user=self.user,
                    text="Label test",
                    expression=label,
                )
                self.assertEqual(command.expression, label)

        nullable = RobotCommand.objects.create(
            device=self.device,
            user=self.user,
            text="No expression",
            expression=None,
        )
        self.assertIsNone(nullable.expression)

    def test_robot_command_rejects_unknown_expression_and_language(self):
        with self.assertRaises(ValidationError):
            RobotCommand.objects.create(
                device=self.device,
                user=self.user,
                text="Invalid expression",
                expression="HAPPY_JOY",
            )
        with self.assertRaises(ValidationError):
            RobotCommand.objects.create(
                device=self.device,
                user=self.user,
                text="Invalid language",
                lang="fr",
            )

    def test_robot_command_received_timestamp_rules(self):
        now = timezone.now()
        with self.assertRaises(ValidationError):
            RobotCommand.objects.create(
                device=self.device,
                user=self.user,
                text="Received without timestamp",
                state="received",
            )
        with self.assertRaises(ValidationError):
            RobotCommand.objects.create(
                device=self.device,
                user=self.user,
                text="Pending with received timestamp",
                state="pending",
                received_at=now,
            )

        received = RobotCommand.objects.create(
            device=self.device,
            user=self.user,
            text="Valid received command",
            state="received",
            received_at=now,
        )
        self.assertEqual(received.received_at, now)

class RobotAuthenticationWebSocketTests(TransactionTestCase):
    def setUp(self):
        super().setUp()
        self.user = get_user_model().objects.create_user(
            username="websocket-auth-user",
            password="test-password",
        )
        self.raw_token = "stage3-valid-token"
        self.device = RobotDevice.objects.create(
            name="Stage 3 Robot",
            user=self.user,
            token_hash=hashlib.sha256(
                self.raw_token.encode("utf-8")
            ).hexdigest(),
            is_active=True,
        )
        from .consumers import _active_connections, _generation_counter
        _active_connections.clear()
        _generation_counter.clear()

    def tearDown(self):
        from .consumers import _active_connections, _generation_counter
        _active_connections.clear()
        _generation_counter.clear()
        super().tearDown()

    def test_device_identifier_mapping_rejects_duplicates_and_malformed_entries(self):
        from .consumers import parse_device_identifier_mapping

        self.assertEqual(
            parse_device_identifier_mapping(
                "1:MINDCOZ_ESP32_01"
            ),
            {1: "MINDCOZ_ESP32_01"},
        )
        self.assertEqual(
            parse_device_identifier_mapping(
                "1:MINDCOZ_ESP32_01,1:MINDCOZ_ESP32_02"
            ),
            {},
        )
        self.assertEqual(
            parse_device_identifier_mapping(
                "1:MINDCOZ_ESP32_01,2:MINDCOZ_ESP32_01"
            ),
            {},
        )
        self.assertEqual(
            parse_device_identifier_mapping("invalid-mapping"),
            {},
        )

    @override_settings(
        MINDCOZ_ROBOT_DEVICE_IDENTIFIERS="1:MINDCOZ_ESP32_01"
    )
    def test_valid_authentication_and_configuration_mapping(self):
        if self.device.pk != 1:
            self.override = override_settings(
                MINDCOZ_ROBOT_DEVICE_IDENTIFIERS=(
                    f"{self.device.pk}:MINDCOZ_ESP32_01"
                )
            )
            self.override.enable()
            self.addCleanup(self.override.disable)

        async_to_sync(self._exercise_valid_authentication)()

    async def _exercise_valid_authentication(self):
        from MindCoZ.asgi import application

        communicator = WebsocketCommunicator(
            application,
            "/ws/robot/",
        )
        connected, _ = await communicator.connect()
        self.assertTrue(connected)
        await communicator.send_json_to({
            "type": "authenticate",
            "device_id": "MINDCOZ_ESP32_01",
            "token": self.raw_token,
        })
        response = await communicator.receive_json_from(timeout=1)
        self.assertEqual(response, {
            "type": "authenticated",
            "status": "success",
            "device_id": "MINDCOZ_ESP32_01",
        })
        await communicator.disconnect()

    def test_post_authentication_unsupported_frames_do_no_hardware_actions(self):
        async_to_sync(self._exercise_unsupported_post_auth_frames)()

    async def _exercise_unsupported_post_auth_frames(self):
        from MindCoZ.asgi import application
        mapping = (
            "1:MINDCOZ_ESP32_01"
            if self.device.pk == 1
            else f"{self.device.pk}:MINDCOZ_ESP32_01"
        )
        with override_settings(MINDCOZ_ROBOT_DEVICE_IDENTIFIERS=mapping):
            communicator = WebsocketCommunicator(application, "/ws/robot/")
            connected, _ = await communicator.connect()
            self.assertTrue(connected)
            await communicator.send_json_to({
                "type": "authenticate",
                "device_id": "MINDCOZ_ESP32_01",
                "token": self.raw_token,
            })
            await communicator.receive_json_from(timeout=1)

            for payload in (
                {"type": "heartbeat"},
                {"type": "command", "command_id": "unsupported"},
                {"type": "sensor", "heart_rate": 72},
            ):
                await communicator.send_json_to(payload)
                response = await communicator.receive_json_from(timeout=1)
                self.assertEqual(response["error"], "authentication_complete")
            await communicator.disconnect()

    @override_settings(
        MINDCOZ_ROBOT_DEVICE_IDENTIFIERS="1:MINDCOZ_ESP32_01"
    )
    def test_invalid_token_inactive_and_identifier_mismatch(self):
        if self.device.pk != 1:
            self.override = override_settings(
                MINDCOZ_ROBOT_DEVICE_IDENTIFIERS=(
                    f"{self.device.pk}:MINDCOZ_ESP32_01"
                )
            )
            self.override.enable()
            self.addCleanup(self.override.disable)

        async_to_sync(self._exercise_invalid_authentication)()

    async def _exercise_invalid_authentication(self):
        from MindCoZ.asgi import application

        invalid_cases = (
            ("wrong-token", "MINDCOZ_ESP32_01"),
            (self.raw_token, "MINDCOZ_ESP32_WRONG"),
        )
        for token, device_id in invalid_cases:
            communicator = WebsocketCommunicator(application, "/ws/robot/")
            connected, _ = await communicator.connect()
            self.assertTrue(connected)
            await communicator.send_json_to({
                "type": "authenticate",
                "device_id": device_id,
                "token": token,
            })
            try:
                output = await communicator.receive_output(timeout=1)
                if output["type"] == "websocket.send":
                    response = json.loads(output["text"])
                    self.assertEqual(response["type"], "auth_error")
                else:
                    self.assertEqual(output["type"], "websocket.close")
            except asyncio.TimeoutError:
                self.fail("Authentication rejection did not return within timeout")
            await communicator.disconnect()

        self.device.is_active = False
        await sync_to_async(self.device.save, thread_sensitive=True)(
            update_fields=["is_active"]
        )
        communicator = WebsocketCommunicator(application, "/ws/robot/")
        connected, _ = await communicator.connect()
        self.assertTrue(connected)
        await communicator.send_json_to({
            "type": "authenticate",
            "device_id": "MINDCOZ_ESP32_01",
            "token": self.raw_token,
        })
        from .consumers import _active_connections
        self.assertNotIn(self.device.pk, _active_connections)
        await communicator.disconnect()

    def test_authentication_timeout_and_cleanup(self):
        async_to_sync(self._exercise_authentication_timeout)()

    async def _exercise_authentication_timeout(self):
        from MindCoZ.asgi import application
        from .consumers import RobotAuthenticationConsumer

        communicator = WebsocketCommunicator(application, "/ws/robot/")
        original_timeout = RobotAuthenticationConsumer.AUTHENTICATION_TIMEOUT_SECONDS
        RobotAuthenticationConsumer.AUTHENTICATION_TIMEOUT_SECONDS = 0.05
        try:
            connected, _ = await communicator.connect()
            self.assertTrue(connected)
            output = await communicator.receive_output(timeout=1)
            self.assertEqual(output["type"], "websocket.close")
        finally:
            RobotAuthenticationConsumer.AUTHENTICATION_TIMEOUT_SECONDS = original_timeout
            await communicator.disconnect()

    def test_successful_authentication_cancels_and_clears_timeout_task(self):
        async_to_sync(self._exercise_successful_authentication_timeout_cleanup)()

    async def _exercise_successful_authentication_timeout_cleanup(self):
        from .consumers import RobotAuthenticationConsumer
        import asyncio

        consumer = RobotAuthenticationConsumer()
        timeout_task = asyncio.create_task(asyncio.sleep(10))
        consumer.auth_timeout_task = timeout_task

        await consumer._cancel_authentication_timeout()

        self.assertTrue(timeout_task.done())
        self.assertTrue(timeout_task.cancelled())
        self.assertIsNone(consumer.auth_timeout_task)

    def test_lookup_completing_after_timeout_does_not_register_connection(self):
        async_to_sync(self._exercise_lookup_timeout_race)()

    async def _exercise_lookup_timeout_race(self):
        from MindCoZ.asgi import application
        from .consumers import _active_connections, _generation_counter
        from .consumers import RobotAuthenticationConsumer, authenticate_robot_device

        mapping = (
            "1:MINDCOZ_ESP32_01"
            if self.device.pk == 1
            else f"{self.device.pk}:MINDCOZ_ESP32_01"
        )
        communicator = WebsocketCommunicator(application, "/ws/robot/")
        import asyncio
        from .consumers import authenticate_robot_device

        original = authenticate_robot_device
        async def delayed_lookup(raw_token, supplied_device_id):
            await asyncio.sleep(0.2)
            return await original(raw_token, supplied_device_id)

        original_timeout = RobotAuthenticationConsumer.AUTHENTICATION_TIMEOUT_SECONDS
        RobotAuthenticationConsumer.AUTHENTICATION_TIMEOUT_SECONDS = 0.05
        try:
            with override_settings(MINDCOZ_ROBOT_DEVICE_IDENTIFIERS=mapping):
                connected, _ = await communicator.connect()
                self.assertTrue(connected)
                with patch(
                    "MindCoZ_BackEnd.consumers.authenticate_robot_device",
                    delayed_lookup,
                ):
                    await communicator.send_json_to({
                        "type": "authenticate",
                        "device_id": "MINDCOZ_ESP32_01",
                        "token": self.raw_token,
                    })
                    output = await communicator.receive_output(timeout=1)
                    self.assertEqual(output["type"], "websocket.close")

            self.assertNotIn(self.device.pk, _active_connections)
            self.assertNotIn(self.device.pk, _generation_counter)
        finally:
            RobotAuthenticationConsumer.AUTHENTICATION_TIMEOUT_SECONDS = original_timeout

    def test_two_simultaneous_authentication_attempts_keep_only_newest(self):
        async_to_sync(self._exercise_simultaneous_authentication)()

    async def _exercise_simultaneous_authentication(self):
        from MindCoZ.asgi import application
        from .consumers import _active_connections, _generation_counter

        mapping = (
            "1:MINDCOZ_ESP32_01"
            if self.device.pk == 1
            else f"{self.device.pk}:MINDCOZ_ESP32_01"
        )
        with override_settings(MINDCOZ_ROBOT_DEVICE_IDENTIFIERS=mapping):
            first = WebsocketCommunicator(application, "/ws/robot/")
            second = WebsocketCommunicator(application, "/ws/robot/")
            await first.connect()
            await second.connect()

            import asyncio
            await asyncio.gather(
                first.send_json_to({
                    "type": "authenticate",
                    "device_id": "MINDCOZ_ESP32_01",
                    "token": self.raw_token,
                }),
                second.send_json_to({
                    "type": "authenticate",
                    "device_id": "MINDCOZ_ESP32_01",
                    "token": self.raw_token,
                }),
            )

            for communicator in (first, second):
                output = await communicator.receive_output(timeout=1)
                if output["type"] == "websocket.close":
                    continue
                self.assertEqual(output["type"], "websocket.send")

            active = _active_connections.get(self.device.pk)
            self.assertIsNotNone(active)
            self.assertEqual(
                _generation_counter.get(self.device.pk),
                active.generation,
            )

            await first.disconnect()
            await second.disconnect()

    def test_old_disconnect_cannot_remove_replacement(self):
        async_to_sync(self._exercise_old_disconnect_cleanup)()

    async def _exercise_old_disconnect_cleanup(self):
        from MindCoZ.asgi import application
        from .consumers import _active_connections, _generation_counter
        mapping = (
            "1:MINDCOZ_ESP32_01"
            if self.device.pk == 1
            else f"{self.device.pk}:MINDCOZ_ESP32_01"
        )
        with override_settings(MINDCOZ_ROBOT_DEVICE_IDENTIFIERS=mapping):
            first = WebsocketCommunicator(application, "/ws/robot/")
            second = WebsocketCommunicator(application, "/ws/robot/")
            await first.connect()
            await second.connect()

            await first.send_json_to({
                "type": "authenticate",
                "device_id": "MINDCOZ_ESP32_01",
                "token": self.raw_token,
            })
            await first.receive_json_from(timeout=1)
            await second.send_json_to({
                "type": "authenticate",
                "device_id": "MINDCOZ_ESP32_01",
                "token": self.raw_token,
            })
            await second.receive_json_from(timeout=1)

            await first.disconnect()
            active = _active_connections.get(self.device.pk)
            self.assertIsNotNone(active)
            self.assertEqual(
                _generation_counter.get(self.device.pk),
                active.generation,
            )
            await second.disconnect()

    def test_stale_consumer_cannot_send_after_replacement(self):
        async_to_sync(self._exercise_stale_consumer)()

    async def _exercise_stale_consumer(self):
        from MindCoZ.asgi import application
        mapping = (
            "1:MINDCOZ_ESP32_01"
            if self.device.pk == 1
            else f"{self.device.pk}:MINDCOZ_ESP32_01"
        )
        with override_settings(MINDCOZ_ROBOT_DEVICE_IDENTIFIERS=mapping):
            first = WebsocketCommunicator(application, "/ws/robot/")
            second = WebsocketCommunicator(application, "/ws/robot/")
            await first.connect()
            await second.connect()

            for communicator in (first, second):
                await communicator.send_json_to({
                    "type": "authenticate",
                    "device_id": "MINDCOZ_ESP32_01",
                    "token": self.raw_token,
                })
                await communicator.receive_json_from(timeout=1)

            await first.send_json_to({"type": "unsupported"})
            old_output = await first.receive_output(timeout=1)
            self.assertEqual(old_output["type"], "websocket.close")

            await first.disconnect()
            await second.disconnect()

    def test_replacement_closes_old_generation_and_disconnect_cleanup(self):
        async_to_sync(self._exercise_replacement)()

    async def _exercise_replacement(self):
        from MindCoZ.asgi import application
        if self.device.pk != 1:
            mapping = f"{self.device.pk}:MINDCOZ_ESP32_01"
            with override_settings(MINDCOZ_ROBOT_DEVICE_IDENTIFIERS=mapping):
                await self._exercise_replacement_inner(application)
        else:
            await self._exercise_replacement_inner(application)

    async def _exercise_replacement_inner(self, application):
        first = WebsocketCommunicator(application, "/ws/robot/")
        first_connected, _ = await first.connect()
        self.assertTrue(first_connected)
        await first.send_json_to({
            "type": "authenticate",
            "device_id": "MINDCOZ_ESP32_01",
            "token": self.raw_token,
        })
        await first.receive_json_from(timeout=1)

        second = WebsocketCommunicator(application, "/ws/robot/")
        second_connected, _ = await second.connect()
        self.assertTrue(second_connected)
        await second.send_json_to({
            "type": "authenticate",
            "device_id": "MINDCOZ_ESP32_01",
            "token": self.raw_token,
        })
        await second.receive_json_from(timeout=1)

        await first.send_json_to({"type": "heartbeat"})
        old_output = await first.receive_output(timeout=1)
        self.assertEqual(old_output["type"], "websocket.close")

        await first.disconnect()

        await second.disconnect()

class RobotCommandDeliveryWebSocketTests(TransactionTestCase):
    def setUp(self):
        super().setUp()
        self.user = get_user_model().objects.create_user(
            username="websocket-command-user",
            password="test-password",
        )
        self.raw_token = "stage4-valid-token"
        self.device = RobotDevice.objects.create(
            name="Stage 4 Robot",
            user=self.user,
            token_hash=hashlib.sha256(
                self.raw_token.encode("utf-8")
            ).hexdigest(),
            is_active=True,
        )
        from .consumers import _active_connections, _generation_counter
        _active_connections.clear()
        _generation_counter.clear()

    def tearDown(self):
        from .consumers import _active_connections, _generation_counter
        _active_connections.clear()
        _generation_counter.clear()
        super().tearDown()

    def _device_mapping(self):
        return f"{self.device.pk}:MINDCOZ_ESP32_01"

    def _create_command(self, **kwargs):
        return RobotCommand.objects.create(
            device=self.device,
            user=self.user,
            **kwargs,
        )

    async def _connect_and_authenticate(self, application):
        communicator = WebsocketCommunicator(application, "/ws/robot/")
        connected, _ = await communicator.connect()
        self.assertTrue(connected)
        await communicator.send_json_to({
            "type": "authenticate",
            "device_id": "MINDCOZ_ESP32_01",
            "token": self.raw_token,
        })
        self.assertEqual(
            await communicator.receive_json_from(timeout=1),
            {
                "type": "authenticated",
                "status": "success",
                "device_id": "MINDCOZ_ESP32_01",
            },
        )
        return communicator

    def test_authenticated_device_receives_own_pending_command(self):
        command = self._create_command(
            text="Hello",
            expression="HAPPY",
            alert=True,
            lang="hi",
        )
        with override_settings(
            MINDCOZ_ROBOT_DEVICE_IDENTIFIERS=self._device_mapping()
        ):
            async_to_sync(self._receive_own_command)(str(command.command_id))

        command.refresh_from_db()
        self.assertEqual(command.state, "delivered")
        self.assertIsNotNone(command.delivered_at)
        self.assertGreaterEqual(command.delivered_at, command.created_at)

    async def _receive_own_command(self, command_id):
        from MindCoZ.asgi import application

        communicator = await self._connect_and_authenticate(application)
        command = await communicator.receive_json_from(timeout=1)
        self.assertEqual(command, {
            "type": "command",
            "command_id": command_id,
            "text": "Hello",
            "expression": "HAPPY",
            "alert": True,
            "lang": "hi",
        })
        await communicator.disconnect()

    def test_multiple_pending_commands_are_delivered_in_order(self):
        first = self._create_command(text="First")
        second = self._create_command(text="Second")
        with override_settings(
            MINDCOZ_ROBOT_DEVICE_IDENTIFIERS=self._device_mapping()
        ):
            async_to_sync(self._receive_multiple_commands)()

        first.refresh_from_db()
        second.refresh_from_db()
        self.assertEqual((first.state, second.state), ("delivered", "delivered"))
        self.assertIsNotNone(first.delivered_at)
        self.assertIsNotNone(second.delivered_at)

    async def _receive_multiple_commands(self):
        from MindCoZ.asgi import application

        communicator = await self._connect_and_authenticate(application)
        messages = [
            await communicator.receive_json_from(timeout=1),
            await communicator.receive_json_from(timeout=1),
        ]
        self.assertEqual([message["text"] for message in messages], ["First", "Second"])
        self.assertTrue(all(message["type"] == "command" for message in messages))
        await communicator.disconnect()

    def test_other_users_and_devices_commands_are_not_delivered(self):
        other_user = get_user_model().objects.create_user(
            username="other-websocket-command-user",
            password="test-password",
        )
        other_device = RobotDevice.objects.create(
            name="Other Stage 4 Robot",
            user=other_user,
            token_hash=hashlib.sha256(b"other-stage4-token").hexdigest(),
            is_active=True,
        )
        other_device_command = RobotCommand.objects.create(
            device=other_device,
            user=other_user,
            text="Other owner's command",
        )
        mismatched_user_command = RobotCommand(
            device=self.device,
            user=other_user,
            text="Mismatched user",
        )
        mismatched_device_command = RobotCommand(
            device=other_device,
            user=self.user,
            text="Mismatched device",
        )
        RobotCommand.objects.bulk_create([
            mismatched_user_command,
            mismatched_device_command,
        ])

        with override_settings(
            MINDCOZ_ROBOT_DEVICE_IDENTIFIERS=self._device_mapping()
        ):
            async_to_sync(self._verify_no_foreign_commands)()

        for command in (
            other_device_command,
            mismatched_user_command,
            mismatched_device_command,
        ):
            command.refresh_from_db()
            self.assertEqual(command.state, "pending")
            self.assertIsNone(command.delivered_at)

    async def _verify_no_foreign_commands(self):
        from MindCoZ.asgi import application

        communicator = await self._connect_and_authenticate(application)
        await asyncio.sleep(0.05)
        self.assertTrue(communicator.output_queue.empty())
        await communicator.disconnect()

    def test_unauthenticated_connection_cannot_receive_pending_command(self):
        command = self._create_command(text="Private command")
        with override_settings(
            MINDCOZ_ROBOT_DEVICE_IDENTIFIERS=self._device_mapping()
        ):
            async_to_sync(self._verify_unauthenticated_connection)()

        command.refresh_from_db()
        self.assertEqual(command.state, "pending")
        self.assertIsNone(command.delivered_at)

    async def _verify_unauthenticated_connection(self):
        from MindCoZ.asgi import application

        communicator = WebsocketCommunicator(application, "/ws/robot/")
        connected, _ = await communicator.connect()
        self.assertTrue(connected)
        await communicator.send_json_to({"type": "command"})
        response = await communicator.receive_json_from(timeout=1)
        self.assertEqual(response["type"], "auth_error")
        self.assertNotEqual(response.get("type"), "command")
        await communicator.disconnect()

    def test_stale_connection_cannot_deliver_commands(self):
        with override_settings(
            MINDCOZ_ROBOT_DEVICE_IDENTIFIERS=self._device_mapping()
        ):
            async_to_sync(self._verify_stale_connection)()
        command = RobotCommand.objects.get(text="Only current connection")
        self.assertEqual(command.state, "pending")
        self.assertIsNone(command.delivered_at)

    async def _verify_stale_connection(self):
        from MindCoZ.asgi import application
        from .consumers import _active_connections

        old_communicator = await self._connect_and_authenticate(application)
        stale_consumer = _active_connections[self.device.pk]
        current_communicator = await self._connect_and_authenticate(application)
        await sync_to_async(
            RobotCommand.objects.create,
            thread_sensitive=True,
        )(
            device_id=self.device.pk,
            user_id=self.user.pk,
            text="Only current connection",
        )

        await stale_consumer._deliver_pending_commands()
        await old_communicator.disconnect()
        await current_communicator.disconnect()

    def test_inactive_device_does_not_receive_pending_commands(self):
        with override_settings(
            MINDCOZ_ROBOT_DEVICE_IDENTIFIERS=self._device_mapping()
        ):
            command_pk = async_to_sync(self._verify_inactive_device)()

        command = RobotCommand.objects.get(pk=command_pk)
        command.refresh_from_db()
        self.assertEqual(command.state, "pending")
        self.assertIsNone(command.delivered_at)

    async def _verify_inactive_device(self):
        from MindCoZ.asgi import application
        from .consumers import _active_connections

        communicator = await self._connect_and_authenticate(application)
        consumer = _active_connections[self.device.pk]
        await sync_to_async(
            RobotDevice.objects.filter(pk=self.device.pk).update,
            thread_sensitive=True,
        )(is_active=False)
        command = await sync_to_async(
            RobotCommand.objects.create,
            thread_sensitive=True,
        )(
            device_id=self.device.pk,
            user_id=self.user.pk,
            text="Inactive device command",
        )
        await consumer._deliver_pending_commands()
        self.assertTrue(communicator.output_queue.empty())
        await communicator.disconnect()
        return command.pk

    def test_failed_send_retries_once_after_reconnection(self):
        command = self._create_command(text="Retry this command")
        with override_settings(
            MINDCOZ_ROBOT_DEVICE_IDENTIFIERS=self._device_mapping()
        ):
            async_to_sync(self._verify_failed_send_and_reconnect)()

        command.refresh_from_db()
        self.assertEqual(command.state, "delivered")
        self.assertIsNotNone(command.delivered_at)

    async def _verify_failed_send_and_reconnect(self):
        from MindCoZ.asgi import application
        from .consumers import RobotAuthenticationConsumer

        original_send = RobotAuthenticationConsumer.send

        async def fail_command_send(consumer, *args, **kwargs):
            text_data = kwargs.get("text_data")
            if text_data is not None and json.loads(text_data).get("type") == "command":
                raise OSError("simulated websocket send failure")
            return await original_send(consumer, *args, **kwargs)

        first = WebsocketCommunicator(application, "/ws/robot/")
        with patch.object(RobotAuthenticationConsumer, "send", fail_command_send):
            connected, _ = await first.connect()
            self.assertTrue(connected)
            await first.send_json_to({
                "type": "authenticate",
                "device_id": "MINDCOZ_ESP32_01",
                "token": self.raw_token,
            })
            await first.receive_json_from(timeout=1)
            close = await first.receive_output(timeout=1)
            self.assertEqual(close["type"], "websocket.close")
            self.assertEqual(close["code"], 1011)
        command = await sync_to_async(
            RobotCommand.objects.get,
            thread_sensitive=True,
        )()
        self.assertEqual(command.state, "pending")
        self.assertIsNone(command.delivered_at)
        await first.disconnect()

        second = await self._connect_and_authenticate(application)
        delivered = await second.receive_json_from(timeout=1)
        self.assertEqual(delivered["command_id"], str(command.command_id))
        await second.disconnect()

        third = await self._connect_and_authenticate(application)
        await asyncio.sleep(0.05)
        self.assertTrue(third.output_queue.empty())
        await third.disconnect()

class RobotCommandAcknowledgementWebSocketTests(TransactionTestCase):
    def setUp(self):
        super().setUp()
        self.user = get_user_model().objects.create_user(
            username="websocket-ack-user",
            password="test-password",
        )
        self.raw_token = "stage5-valid-token"
        self.device = RobotDevice.objects.create(
            name="Stage 5 Robot",
            user=self.user,
            token_hash=hashlib.sha256(
                self.raw_token.encode("utf-8")
            ).hexdigest(),
            is_active=True,
        )
        from .consumers import _active_connections, _generation_counter
        _active_connections.clear()
        _generation_counter.clear()

    def tearDown(self):
        from .consumers import _active_connections, _generation_counter
        _active_connections.clear()
        _generation_counter.clear()
        super().tearDown()

    def _device_mapping(self):
        return f"{self.device.pk}:MINDCOZ_ESP32_01"

    def _create_delivered_command(self, **kwargs):
        return RobotCommand.objects.create(
            device=self.device,
            user=self.user,
            state="delivered",
            delivered_at=timezone.now(),
            **kwargs,
        )

    def _run_ack(self, payload):
        with override_settings(
            MINDCOZ_ROBOT_DEVICE_IDENTIFIERS=self._device_mapping()
        ):
            return async_to_sync(self._send_ack)(payload)

    async def _connect_and_authenticate(self, application):
        communicator = WebsocketCommunicator(application, "/ws/robot/")
        connected, _ = await communicator.connect()
        self.assertTrue(connected)
        await communicator.send_json_to({
            "type": "authenticate",
            "device_id": "MINDCOZ_ESP32_01",
            "token": self.raw_token,
        })
        self.assertEqual(
            await communicator.receive_json_from(timeout=1),
            {
                "type": "authenticated",
                "status": "success",
                "device_id": "MINDCOZ_ESP32_01",
            },
        )
        return communicator

    async def _send_ack(self, payload):
        from MindCoZ.asgi import application

        communicator = await self._connect_and_authenticate(application)
        await communicator.send_json_to(payload)
        result = await communicator.receive_json_from(timeout=1)
        await communicator.disconnect()
        return result

    def test_valid_ack_updates_delivered_command_and_sets_received_at(self):
        command = self._create_delivered_command(text="Delivered")
        other_user = get_user_model().objects.create_user(
            username="spoofed-ack-user",
            password="test-password",
        )
        result = self._run_ack({
            "type": "ack",
            "command_id": str(command.command_id),
            "status": "received",
            "user_id": other_user.pk,
            "device_id": 999999,
        })

        command.refresh_from_db()
        self.assertEqual(result, {
            "type": "ack_result",
            "status": "accepted",
            "command_id": str(command.command_id),
        })
        self.assertEqual(command.state, "received")
        self.assertIsNotNone(command.received_at)
        self.assertGreaterEqual(command.received_at, command.delivered_at)

    def test_duplicate_ack_does_not_change_received_at(self):
        command = self._create_delivered_command(text="Acknowledge once")
        with override_settings(
            MINDCOZ_ROBOT_DEVICE_IDENTIFIERS=self._device_mapping()
        ):
            first_result, first_received_at, second_result, second_received_at = (
                async_to_sync(self._send_duplicate_ack)(command.pk, command.command_id)
            )

        self.assertEqual(first_result["status"], "accepted")
        self.assertEqual(second_result, {
            "type": "ack_result",
            "status": "rejected",
            "error": "invalid_ack",
        })
        self.assertIsNotNone(first_received_at)
        self.assertEqual(second_received_at, first_received_at)

    async def _send_duplicate_ack(self, command_pk, command_id):
        from MindCoZ.asgi import application

        communicator = await self._connect_and_authenticate(application)
        payload = {
            "type": "ack",
            "command_id": str(command_id),
            "status": "received",
        }
        await communicator.send_json_to(payload)
        first_result = await communicator.receive_json_from(timeout=1)
        command = await sync_to_async(
            RobotCommand.objects.get,
            thread_sensitive=True,
        )(pk=command_pk)
        first_received_at = command.received_at

        await communicator.send_json_to(payload)
        second_result = await communicator.receive_json_from(timeout=1)
        command = await sync_to_async(
            RobotCommand.objects.get,
            thread_sensitive=True,
        )(pk=command_pk)
        second_received_at = command.received_at
        await communicator.disconnect()
        return first_result, first_received_at, second_result, second_received_at

    def test_unknown_command_id_is_rejected_without_state_changes(self):
        unrelated = self._create_delivered_command(text="Unrelated")
        unknown_id = uuid.uuid4()
        result = self._run_ack({
            "type": "ack",
            "command_id": str(unknown_id),
            "status": "received",
        })

        unrelated.refresh_from_db()
        self.assertEqual(result, {
            "type": "ack_result",
            "status": "rejected",
            "error": "invalid_ack",
        })
        self.assertEqual(unrelated.state, "delivered")
        self.assertIsNone(unrelated.received_at)

    def test_malformed_uuid_is_rejected(self):
        command = self._create_delivered_command(text="Malformed ID target")
        result = self._run_ack({
            "type": "ack",
            "command_id": "not-a-uuid",
            "status": "received",
        })

        command.refresh_from_db()
        self.assertEqual(result["status"], "rejected")
        self.assertEqual(result["error"], "invalid_ack")
        self.assertEqual(command.state, "delivered")
        self.assertIsNone(command.received_at)

    def test_wrong_device_ack_is_rejected(self):
        other_user = get_user_model().objects.create_user(
            username="other-ack-device-user",
            password="test-password",
        )
        other_device = RobotDevice.objects.create(
            name="Other Stage 5 Robot",
            user=other_user,
            token_hash=hashlib.sha256(b"other-stage5-token").hexdigest(),
            is_active=True,
        )
        command = RobotCommand.objects.create(
            device=other_device,
            user=other_user,
            text="Other device command",
            state="delivered",
            delivered_at=timezone.now(),
        )
        result = self._run_ack({
            "type": "ack",
            "command_id": str(command.command_id),
            "status": "received",
        })

        command.refresh_from_db()
        self.assertEqual(result["status"], "rejected")
        self.assertEqual(result["error"], "invalid_ack")
        self.assertEqual(command.state, "delivered")
        self.assertIsNone(command.received_at)

    def test_wrong_user_command_is_rejected(self):
        other_user = get_user_model().objects.create_user(
            username="mismatched-ack-user",
            password="test-password",
        )
        command = RobotCommand(
            device=self.device,
            user=other_user,
            text="Mismatched owner",
            state="delivered",
            delivered_at=timezone.now(),
        )
        RobotCommand.objects.bulk_create([command])

        result = self._run_ack({
            "type": "ack",
            "command_id": str(command.command_id),
            "status": "received",
        })

        command.refresh_from_db()
        self.assertEqual(result["status"], "rejected")
        self.assertEqual(result["error"], "invalid_ack")
        self.assertEqual(command.state, "delivered")
        self.assertIsNone(command.received_at)

    def test_pending_command_cannot_be_acknowledged(self):
        with override_settings(
            MINDCOZ_ROBOT_DEVICE_IDENTIFIERS=self._device_mapping()
        ):
            command_pk, result = async_to_sync(self._ack_pending_command)()

        command = RobotCommand.objects.get(pk=command_pk)
        self.assertEqual(result["status"], "rejected")
        self.assertEqual(result["error"], "invalid_ack")
        self.assertEqual(command.state, "pending")
        self.assertIsNone(command.received_at)

    async def _ack_pending_command(self):
        from MindCoZ.asgi import application

        communicator = await self._connect_and_authenticate(application)
        command = await sync_to_async(
            RobotCommand.objects.create,
            thread_sensitive=True,
        )(
            device_id=self.device.pk,
            user_id=self.user.pk,
            text="Not delivered",
        )
        await communicator.send_json_to({
            "type": "ack",
            "command_id": str(command.command_id),
            "status": "received",
        })
        result = await communicator.receive_json_from(timeout=1)
        await communicator.disconnect()
        return command.pk, result

    def test_unauthenticated_connection_cannot_acknowledge_command(self):
        command = self._create_delivered_command(text="Private ACK target")
        with override_settings(
            MINDCOZ_ROBOT_DEVICE_IDENTIFIERS=self._device_mapping()
        ):
            result = async_to_sync(self._send_unauthenticated_ack)(
                str(command.command_id)
            )

        command.refresh_from_db()
        self.assertEqual(result, {
            "type": "auth_error",
            "status": "rejected",
            "error": "authentication_required",
        })
        self.assertEqual(command.state, "delivered")
        self.assertIsNone(command.received_at)

    async def _send_unauthenticated_ack(self, command_id):
        from MindCoZ.asgi import application

        communicator = WebsocketCommunicator(application, "/ws/robot/")
        connected, _ = await communicator.connect()
        self.assertTrue(connected)
        await communicator.send_json_to({
            "type": "ack",
            "command_id": command_id,
            "status": "received",
        })
        result = await communicator.receive_json_from(timeout=1)
        await communicator.disconnect()
        return result

    def test_inactive_device_cannot_acknowledge_command(self):
        command = self._create_delivered_command(text="Inactive ACK target")
        with override_settings(
            MINDCOZ_ROBOT_DEVICE_IDENTIFIERS=self._device_mapping()
        ):
            result = async_to_sync(self._send_ack_after_deactivation)(
                str(command.command_id)
            )

        command.refresh_from_db()
        self.assertEqual(result["status"], "rejected")
        self.assertEqual(command.state, "delivered")
        self.assertIsNone(command.received_at)

    async def _send_ack_after_deactivation(self, command_id):
        from MindCoZ.asgi import application

        communicator = await self._connect_and_authenticate(application)
        await sync_to_async(
            RobotDevice.objects.filter(pk=self.device.pk).update,
            thread_sensitive=True,
        )(is_active=False)
        await communicator.send_json_to({
            "type": "ack",
            "command_id": command_id,
            "status": "received",
        })
        result = await communicator.receive_json_from(timeout=1)
        await communicator.disconnect()
        return result

    def test_stale_connection_cannot_acknowledge_command(self):
        command = self._create_delivered_command(text="Stale ACK target")
        with override_settings(
            MINDCOZ_ROBOT_DEVICE_IDENTIFIERS=self._device_mapping()
        ):
            async_to_sync(self._verify_stale_ack)(str(command.command_id))

        command.refresh_from_db()
        self.assertEqual(command.state, "delivered")
        self.assertIsNone(command.received_at)

    async def _verify_stale_ack(self, command_id):
        from MindCoZ.asgi import application

        stale = await self._connect_and_authenticate(application)
        current = await self._connect_and_authenticate(application)
        await stale.send_json_to({
            "type": "ack",
            "command_id": command_id,
            "status": "received",
        })
        output = await stale.receive_output(timeout=1)
        self.assertEqual(output["type"], "websocket.close")
        await stale.disconnect()
        await current.disconnect()

    def test_ack_does_not_modify_unrelated_commands(self):
        target = self._create_delivered_command(text="Target")
        unrelated = self._create_delivered_command(text="Unrelated")
        result = self._run_ack({
            "type": "ack",
            "command_id": str(target.command_id),
            "status": "received",
        })

        target.refresh_from_db()
        unrelated.refresh_from_db()
        self.assertEqual(result["status"], "accepted")
        self.assertEqual(target.state, "received")
        self.assertIsNotNone(target.received_at)
        self.assertEqual(unrelated.state, "delivered")
        self.assertIsNone(unrelated.received_at)
