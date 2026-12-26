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


class ApiTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(
            username="student",
            password="test-password",
        )
        self.client.force_login(self.user)

    def test_health(self):
        response = self.client.get("/api/health")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})

    def test_api_method_errors_are_json(self):
        response = self.client.get("/api/chat")

        self.assertEqual(response.status_code, 405)
        self.assertEqual(response.json(), {"error": "Method not allowed"})

    @override_settings(MINDCOZ_GEMINI_API_KEY="")
    def test_chat_persists_user_and_fallback_messages(self):
        response = self.client.post(
            "/api/chat",
            data=json.dumps({"message": "I had a difficult day."}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.json()["llm_enabled"])
        self.assertEqual(ChatMessage.objects.count(), 2)
        self.assertEqual(ChatMessage.objects.first().content, "I had a difficult day.")
        self.assertEqual(ChatMessage.objects.first().user, self.user)

    @patch("MindCoZ_BackEnd.views.gemini_reply", return_value="Owned reply")
    def test_chat_ignores_client_user_id_for_message_and_mood_ownership(self, provider):
        other_user = get_user_model().objects.create_user(
            username="chat-spoof-target",
            password="test-password",
        )
        other_message = ChatMessage.objects.create(
            user=other_user,
            role="user",
            content="Other student's private message",
        )
        other_mood = MoodLog.objects.create(
            user=other_user,
            mood="possible_positive_mood",
            topics=["positive_mood"],
        )

        response = self.client.post(
            "/api/chat",
            data=json.dumps({
                "message": "Hello",
                "user_id": other_user.pk,
            }),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(ChatMessage.objects.filter(user=self.user).count(), 2)
        self.assertEqual(
            list(ChatMessage.objects.filter(user=self.user).values_list("role", "content")),
            [("user", "Hello"), ("assistant", "Owned reply")],
        )
        self.assertTrue(ChatMessage.objects.filter(
            pk=other_message.pk,
            user=other_user,
            content="Other student's private message",
        ).exists())
        self.assertTrue(MoodLog.objects.filter(
            pk=other_mood.pk,
            user=other_user,
        ).exists())
        self.assertEqual(MoodLog.objects.filter(user=self.user).count(), 1)
        provider.assert_called_once()

    def test_chat_rejects_empty_and_oversized_messages(self):
        empty_response = self.client.post(
            "/api/chat",
            data=json.dumps({"message": "  "}),
            content_type="application/json",
        )
        oversized_response = self.client.post(
            "/api/chat",
            data=json.dumps({"message": "a" * 2001}),
            content_type="application/json",
        )

        self.assertEqual(empty_response.status_code, 400)
        self.assertEqual(oversized_response.status_code, 400)
        self.assertEqual(ChatMessage.objects.count(), 0)

    @override_settings(MINDCOZ_GEMINI_API_KEY="")
    def test_chat_optional_fields_default_to_existing_behaviour(self):
        response = self.client.post(
            "/api/chat",
            data=json.dumps({"message": "I am having a difficult day."}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertNotIn("client", body)
        self.assertNotIn("lang", body)
        self.assertNotIn("input_mode", body)
        messages = ChatMessage.objects.filter(role="user")
        self.assertEqual(messages.count(), 1)
        self.assertEqual(messages.first().input_mode, "text")

    @patch("MindCoZ_BackEnd.views.gemini_reply", return_value="Robot reply")
    def test_chat_accepts_valid_optional_fields_and_persists_voice(self, provider):
        response = self.client.post(
            "/api/chat",
            data=json.dumps({
                "message": "Exam ki tayari karni hai.",
                "client": "robot",
                "lang": "hi",
                "input_mode": "voice",
            }),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["client"], "robot")
        self.assertEqual(body["lang"], "hi")
        self.assertEqual(body["input_mode"], "voice")
        messages = list(ChatMessage.objects.order_by("id"))
        self.assertEqual(len(messages), 2)
        self.assertTrue(all(message.input_mode == "voice" for message in messages))
        provider.assert_called_once()

    def test_chat_rejects_invalid_optional_fields(self):
        cases = (
            ({"client": "phone"}, "client must be web or robot"),
            ({"lang": "es"}, "lang must be en or hi"),
            ({"input_mode": "audio"}, "input_mode must be text or voice"),
        )
        for fields, expected_error in cases:
            body = {"message": "Hello"}
            body.update(fields)
            response = self.client.post(
                "/api/chat",
                data=json.dumps(body),
                content_type="application/json",
            )
            self.assertEqual(response.status_code, 400)
            self.assertEqual(response.json(), {"error": expected_error})
        self.assertEqual(ChatMessage.objects.count(), 0)

    @patch("MindCoZ_BackEnd.views.gemini_reply")
    def test_chat_safety_check_applies_to_voice_transcript(self, provider):
        response = self.client.post(
            "/api/chat",
            data=json.dumps({
                "message": "I want to hurt myself",
                "client": "robot",
                "lang": "hi",
                "input_mode": "voice",
            }),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["provider_status"], "safety_response")
        self.assertIn("trusted person", response.json()["response"])
        provider.assert_not_called()

    def test_chat_detects_required_english_and_hindi_topics(self):
        self.assertEqual(
            analyze_topics("I'm worried about exams and can't sleep."),
            ["study_related_stress", "worry", "sleep_related_concerns"],
        )
        self.assertEqual(analyze_topics("I feel sad and stressed."), ["sadness", "stress"])
        self.assertEqual(analyze_topics("I feel happy."), ["positive_mood"])
        self.assertEqual(
            analyze_topics(
                "\u092e\u0948\u0902 \u0926\u0941\u0916\u0940 \u0914\u0930 "
                "\u0924\u0928\u093e\u0935 \u092e\u0947\u0902 \u0939\u0942\u0902"
            ),
            ["sadness", "stress"],
        )
        self.assertEqual(
            analyze_topics("\u092e\u0948\u0902 \u0916\u0941\u0936 \u0939\u0942\u0902"),
            ["positive_mood"],
        )
        self.assertEqual(
            analyze_topics(
                "\u092a\u0930\u0940\u0915\u094d\u0937\u093e \u0915\u0940 "
                "\u091a\u093f\u0902\u0924\u093e \u0939\u0948 \u0914\u0930 "
                "\u0928\u0940\u0902\u0926 \u0928\u0939\u0940\u0902 \u0906\u0924\u0940"
            ),
            ["study_related_stress", "worry", "sleep_related_concerns"],
        )

    def test_safety_detection_handles_english_and_hindi_phrases(self):
        self.assertTrue(analyze_safety("I want to hurt myself"))
        self.assertTrue(analyze_safety("\u092e\u0941\u091d\u0947 \u0916\u0941\u0926\u0915\u0941\u0936\u0940 \u0915\u0947 \u0916\u093c\u092f\u093e\u0932 \u0906\u0924\u0947 \u0939\u0948\u0902"))
        self.assertFalse(analyze_safety("I feel stressed about exams"))

    def test_new_safety_phrases_are_detected_with_categories(self):
        cases = (
            ("\u092e\u0948\u0902 \u0906\u0924\u094d\u092e\u0939\u0924\u094d\u092f\u093e \u0915\u0930\u0928\u093e \u091a\u093e\u0939\u0924\u093e \u0939\u0942\u0901", "suicide", "hi"),
            ("\u092e\u0948\u0902 \u0905\u092a\u0928\u0940 \u091c\u093e\u0928 \u0921\u0947\u0928\u093e \u091a\u093e\u0939\u0924\u093e \u0939\u0942\u0901", "life_threat", "hi"),
            ("\u092e\u0941\u091d\u0947 \u0916\u0941\u0926 \u0915\u094b \u0928\u0941\u0915\u0938\u093e\u0928 \u092a\u0939\u0941\u0902\u091a\u093e\u0928\u093e \u0939\u0948", "self_harm", "hi"),
            ("I am planning suicide karna", "suicide", "hinglish"),
            ("main jaan dena chahta hoon", "life_threat", "hinglish"),
            ("main khud ko hurt karna chahta hoon", "self_harm", "hinglish"),
        )
        for phrase, category, language in cases:
            with self.subTest(phrase=phrase):
                detail = analyze_safety_detail(phrase)
                self.assertTrue(detail["matched"])
                self.assertEqual(detail["matched_category"], category)
                self.assertEqual(detail["language"], language)

    def test_history_returns_persisted_messages(self):
        ChatMessage.objects.create(user=self.user, role="user", content="Hello")

        response = self.client.get("/api/history")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["messages"][0]["content"], "Hello")

    def test_chat_and_history_require_authentication(self):
        self.client.logout()

        history_response = self.client.get("/api/history")
        chat_response = self.client.post(
            "/api/chat",
            data=json.dumps({"message": "Hello"}),
            content_type="application/json",
        )

        self.assertEqual(history_response.status_code, 401)
        self.assertEqual(chat_response.status_code, 401)

    @patch("MindCoZ_BackEnd.views.gemini_reply", return_value="AI generated reply")
    def test_chat_returns_ai_metadata_and_persists_reply(self, provider):
        response = self.client.post(
            "/api/chat",
            data=json.dumps({"message": "Can you help me with my Hindi exam?"}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertTrue(body["llm_enabled"])
        self.assertFalse(body["fallback"])
        self.assertEqual(body["provider_status"], "ai_generated")
        self.assertEqual(body["response"], "AI generated reply")
        self.assertIn("study_related_stress", body["topics"])
        self.assertEqual(ChatMessage.objects.count(), 2)
        provider.assert_called_once()

    @patch("MindCoZ_BackEnd.views.gemini_reply", side_effect=AIProviderError("provider error"))
    def test_chat_handles_provider_exception_as_fallback(self, provider):
        response = self.client.post(
            "/api/chat",
            data=json.dumps({"message": "Hello"}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertFalse(body["llm_enabled"])
        self.assertTrue(body["fallback"])
        self.assertEqual(body["provider_status"], "provider_unavailable")
        self.assertIn("not an AI-generated answer", body["response"])

    @patch("MindCoZ_BackEnd.views.gemini_reply")
    def test_chat_safety_response_does_not_call_provider(self, provider):
        response = self.client.post(
            "/api/chat",
            data=json.dumps({"message": "I want to hurt myself"}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertFalse(body["llm_enabled"])
        self.assertTrue(body["fallback"])
        self.assertEqual(body["provider_status"], "safety_response")
        self.assertIn("trusted person", body["response"])
        self.assertEqual(ChatMessage.objects.count(), 2)
        self.assertEqual(ChatMessage.objects.last().content, body["response"])
        provider.assert_not_called()

    @patch("MindCoZ_BackEnd.views.gemini_reply")
    def test_safety_chat_creates_one_event_linked_to_user_message(self, provider):
        other_user = get_user_model().objects.create_user(
            username="safety-spoof-target",
            password="test-password",
        )
        response = self.client.post(
            "/api/chat",
            data=json.dumps({
                "message": "I want to kill myself",
                "lang": "en",
                "input_mode": "voice",
                "user_id": other_user.pk,
            }),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["provider_status"], "safety_response")
        self.assertEqual(SafetyEvent.objects.count(), 1)
        event = SafetyEvent.objects.get()
        user_message = ChatMessage.objects.filter(
            user=self.user,
            role="user",
            content="I want to kill myself",
        ).get()
        self.assertEqual(event.user, self.user)
        self.assertEqual(event.message, user_message)
        self.assertEqual(event.matched_category, "suicide")
        self.assertEqual(event.language, "en")
        self.assertFalse(SafetyEvent.objects.filter(user=other_user).exists())
        provider.assert_not_called()

    @patch("MindCoZ_BackEnd.views.gemini_reply")
    def test_safety_event_uses_hindi_and_hinglish_categories(self, provider):
        for message, category, language in (
            ("\u092e\u0948\u0902 \u0906\u0924\u094d\u092e\u0939\u0924\u094d\u092f\u093e \u0915\u0930\u0928\u093e \u091a\u093e\u0939\u0924\u093e \u0939\u0942\u0901", "suicide", "hi"),
            ("main jaan dena chahta hoon", "life_threat", "hinglish"),
        ):
            with self.subTest(message=message):
                response = self.client.post(
                    "/api/chat",
                    data=json.dumps({"message": message}),
                    content_type="application/json",
                )
                self.assertEqual(response.json()["provider_status"], "safety_response")

        events = list(SafetyEvent.objects.order_by("id"))
        self.assertEqual(len(events), 2)
        self.assertEqual(
            [(event.matched_category, event.language) for event in events],
            [(category, language) for _, category, language in (
                ("\u092e\u0948\u0902 \u0906\u0924\u094d\u092e\u0939\u0924\u094d\u092f\u093e \u0915\u0930\u0928\u093e \u091a\u093e\u0939\u0924\u093e \u0939\u0942\u0901", "suicide", "hi"),
                ("main jaan dena chahta hoon", "life_threat", "hinglish"),
            )],
        )
        provider.assert_not_called()

    @patch("MindCoZ_BackEnd.views.gemini_reply", return_value="Context reply")
    def test_chat_provider_receives_bounded_history_only(self, provider):
        for index in range(30):
            ChatMessage.objects.create(
                user=self.user,
                role="user" if index % 2 == 0 else "assistant",
                content=f"message {index}",
            )

        response = self.client.post(
            "/api/chat",
            data=json.dumps({"message": "Please continue"}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        context = provider.call_args.args[1]
        self.assertLessEqual(len(context), 12)
        self.assertEqual(context[0]["content"], "message 18")
        self.assertEqual(context[-1]["content"], "message 29")
        self.assertLessEqual(sum(len(item["content"]) for item in context), 6000)

    @patch("MindCoZ_BackEnd.views.gemini_reply", return_value="Context reply")
    def test_chat_context_is_capped_at_6000_characters(self, provider):
        for index in range(12):
            ChatMessage.objects.create(
                user=self.user,
                role="user" if index % 2 == 0 else "assistant",
                content=f"{index}" * 1000,
            )

        response = self.client.post(
            "/api/chat",
            data=json.dumps({"message": "Continue"}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        context = provider.call_args.args[1]
        self.assertEqual(sum(len(item["content"]) for item in context), 6000)

    @patch("MindCoZ_BackEnd.views.gemini_reply", return_value="Context reply")
    def test_chat_context_excludes_other_users_messages(self, provider):
        other_user = get_user_model().objects.create_user(
            username="context-owner",
            password="test-password",
        )
        ChatMessage.objects.create(
            user=other_user,
            role="user",
            content="private message from another user",
        )
        ChatMessage.objects.create(
            user=self.user,
            role="user",
            content="my prior message",
        )

        response = self.client.post(
            "/api/chat",
            data=json.dumps({"message": "Continue"}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        context_contents = [item["content"] for item in provider.call_args.args[1]]
        self.assertIn("my prior message", context_contents)
        self.assertNotIn("private message from another user", context_contents)

    def test_history_only_returns_current_users_messages(self):
        other_user = get_user_model().objects.create_user(
            username="another-student",
            password="test-password",
        )
        ChatMessage.objects.create(user=self.user, role="user", content="My message")
        ChatMessage.objects.create(
            user=other_user, role="user", content="Another message"
        )

        response = self.client.get("/api/history")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [message["content"] for message in response.json()["messages"]],
            ["My message"],
        )

    def test_history_returns_latest_100_messages_chronologically(self):
        for index in range(105):
            ChatMessage.objects.create(
                user=self.user,
                role="user",
                content=f"message {index}",
            )

        response = self.client.get("/api/history")
        messages = response.json()["messages"]

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(messages), 100)
        self.assertEqual(messages[0]["content"], "message 5")
        self.assertEqual(messages[-1]["content"], "message 104")

    def test_safety_events_anonymous_returns_401(self):
        self.client.logout()

        response = self.client.get("/api/safety/events")

        self.assertEqual(response.status_code, 401)

    def test_safety_events_non_staff_returns_403(self):
        response = self.client.get("/api/safety/events")

        self.assertEqual(response.status_code, 403)

    def test_safety_events_staff_returns_only_permitted_fields(self):
        chat_message = ChatMessage.objects.create(
            user=self.user,
            role="user",
            content="Private safety message",
            input_mode="text",
        )
        SafetyEvent.objects.create(
            user=self.user,
            message=chat_message,
            matched_category="self_harm",
            language="en",
        )
        staff = get_user_model().objects.create_user(
            username="staff-member",
            password="test-password",
            is_staff=True,
        )
        staff_client = Client()
        staff_client.force_login(staff)

        response = staff_client.get("/api/safety/events")

        self.assertEqual(response.status_code, 200)
        events = response.json()["events"]
        self.assertEqual(len(events), 1)
        self.assertEqual(
            set(events[0].keys()),
            {"matched_category", "language", "created_at"},
        )
        self.assertEqual(events[0]["matched_category"], "self_harm")
        self.assertEqual(events[0]["language"], "en")
        serialized = json.dumps(response.json())
        self.assertNotIn("Private safety message", serialized)

    def test_login_and_logout_manage_session(self):
        self.client.logout()
        login_response = self.client.post(
            "/api/login",
            data=json.dumps(
                {"username": "student", "password": "test-password"}
            ),
            content_type="application/json",
        )
        logout_response = self.client.post("/api/logout")
        history_response = self.client.get("/api/history")

        self.assertEqual(login_response.status_code, 200)
        self.assertEqual(logout_response.status_code, 200)
        self.assertEqual(history_response.status_code, 401)

    def test_login_requires_csrf_token(self):
        client = Client(enforce_csrf_checks=True)
        body = json.dumps({"username": "student", "password": "test-password"})

        rejected = client.post(
            "/api/login", data=body, content_type="application/json"
        )
        client.get("/api/csrf")
        csrf_token = client.cookies["csrftoken"].value
        accepted = client.post(
            "/api/login",
            data=body,
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )

        self.assertEqual(rejected.status_code, 403)
        self.assertEqual(rejected.json(), {"error": "CSRF verification failed"})
        self.assertEqual(accepted.status_code, 200)

    def test_login_accepts_vite_development_origin(self):
        client = Client(enforce_csrf_checks=True)
        host = "127.0.0.1:8000"
        csrf = client.get("/api/csrf", HTTP_HOST=host)
        csrf_token = csrf.cookies["csrftoken"].value
        body = json.dumps({"username": "student", "password": "test-password"})

        rejected = client.post(
            "/api/login",
            data=body,
            content_type="application/json",
            HTTP_HOST=host,
            HTTP_ORIGIN="https://untrusted.example",
            HTTP_X_CSRFTOKEN=csrf_token,
        )
        accepted = client.post(
            "/api/login",
            data=body,
            content_type="application/json",
            HTTP_HOST=host,
            HTTP_ORIGIN="http://127.0.0.1:5173",
            HTTP_X_CSRFTOKEN=csrf_token,
        )

        self.assertEqual(rejected.status_code, 403)
        self.assertEqual(accepted.status_code, 200)

    @patch("MindCoZ_BackEnd.conversation.urllib.request.urlopen")
    def test_gemini_invalid_json_is_reported_as_provider_error(self, urlopen):
        urlopen.return_value = io.BytesIO(b"not-json")
        provider_settings = type(
            "Settings",
            (),
            {"MINDCOZ_GEMINI_API_KEY": "test-key"},
        )()

        with self.assertRaises(AIProviderError):
            gemini_reply("Hello", [], provider_settings)

    @patch("MindCoZ_BackEnd.conversation.urllib.request.urlopen")
    def test_gemini_hindi_and_spoken_instructions_are_added(self, urlopen):
        urlopen.return_value = io.BytesIO(json.dumps({
            "candidates": [{
                "content": {"parts": [{"text": "Hindi Hinglish reply"}]}
            }]
        }).encode("utf-8"))
        provider_settings = type(
            "Settings",
            (),
            {
                "MINDCOZ_GEMINI_API_KEY": "test-key",
                "MINDCOZ_GEMINI_MODEL": "gemini-2.0-flash",
                "MINDCOZ_LLM_TIMEOUT_SECONDS": 20,
                "MINDCOZ_AI_SYSTEM_INSTRUCTION": "Base instruction.",
            },
        )()

        reply = gemini_reply(
            "Exam ki tayari",
            [],
            provider_settings,
            lang="hi",
            client="robot",
            input_mode="voice",
        )

        self.assertEqual(reply, "Hindi Hinglish reply")
        request = urlopen.call_args.args[0]
        payload = json.loads(request.data.decode("utf-8"))
        instruction = payload["systemInstruction"]["parts"][0]["text"]
        self.assertIn("Respond primarily in Hindi", instruction)
        self.assertIn("natural Hinglish", instruction)
        self.assertIn("plain text suitable for spoken output", instruction)

    @patch("MindCoZ_BackEnd.conversation.urllib.request.urlopen")
    def test_gemini_robot_voice_requests_plain_text_but_web_text_does_not(self, urlopen):
        success = io.BytesIO(json.dumps({
            "candidates": [{
                "content": {"parts": [{"text": "Reply"}]}
            }]
        }).encode("utf-8"))
        provider_settings = type(
            "Settings",
            (),
            {"MINDCOZ_GEMINI_API_KEY": "test-key"},
        )()

        urlopen.return_value = success
        gemini_reply("Hello", [], provider_settings, lang="en",
                     client="web", input_mode="text")
        web_payload = json.loads(urlopen.call_args.args[0].data.decode("utf-8"))
        web_instruction = web_payload["systemInstruction"]["parts"][0]["text"]
        self.assertNotIn("plain text suitable for spoken output", web_instruction)

        urlopen.return_value = io.BytesIO(json.dumps({
            "candidates": [{
                "content": {"parts": [{"text": "Reply"}]}
            }]
        }).encode("utf-8"))
        gemini_reply("Hello", [], provider_settings, lang="en",
                     client="robot", input_mode="text")
        robot_payload = json.loads(urlopen.call_args.args[0].data.decode("utf-8"))
        robot_instruction = robot_payload["systemInstruction"]["parts"][0]["text"]
        self.assertIn("plain text suitable for spoken output", robot_instruction)

    @patch("MindCoZ_BackEnd.conversation.urllib.request.urlopen")
    def test_gemini_retries_temporary_failures_exactly_once(self, urlopen):
        provider_settings = type(
            "Settings",
            (),
            {"MINDCOZ_GEMINI_API_KEY": "test-key"},
        )()
        temporary_failures = (
            TimeoutError("timed out"),
            urllib.error.HTTPError(
                "https://example.invalid", 429, "Too Many Requests", None, None
            ),
            urllib.error.HTTPError(
                "https://example.invalid", 503, "Unavailable", None, None
            ),
        )
        for failure in temporary_failures:
            urlopen.reset_mock()
            success = io.BytesIO(json.dumps({
                "candidates": [{
                    "content": {"parts": [{"text": "Recovered"}]}
                }]
            }).encode("utf-8"))
            urlopen.side_effect = [failure, success]
            reply = gemini_reply("Hello", [], provider_settings)
            self.assertEqual(reply, "Recovered")
            self.assertEqual(urlopen.call_count, 2)

    @patch("MindCoZ_BackEnd.conversation.urllib.request.urlopen")
    def test_gemini_does_not_retry_non_temporary_http_error(self, urlopen):
        provider_settings = type(
            "Settings",
            (),
            {"MINDCOZ_GEMINI_API_KEY": "test-key"},
        )()
        urlopen.side_effect = urllib.error.HTTPError(
            "https://example.invalid", 400, "Bad Request", None, None
        )

        with self.assertRaises(AIProviderError):
            gemini_reply("Hello", [], provider_settings)

        self.assertEqual(urlopen.call_count, 1)

    @patch("MindCoZ_BackEnd.conversation.urllib.request.urlopen")
    def test_gemini_retry_failure_raises_provider_error_for_fallback(self, urlopen):
        provider_settings = type(
            "Settings",
            (),
            {"MINDCOZ_GEMINI_API_KEY": "test-key"},
        )()
        urlopen.side_effect = [
            urllib.error.HTTPError(
                "https://example.invalid", 503, "Unavailable", None, None
            ),
            urllib.error.HTTPError(
                "https://example.invalid", 503, "Unavailable", None, None
            ),
        ]

        with self.assertRaises(AIProviderError):
            gemini_reply("Hello", [], provider_settings)

        self.assertEqual(urlopen.call_count, 2)

    @override_settings(MINDCOZ_AI_PROVIDER="unsupported")
    @patch("MindCoZ_BackEnd.views.gemini_reply")
    def test_unsupported_provider_returns_labeled_fallback(self, provider):
        response = self.client.post(
            "/api/chat",
            data=json.dumps({"message": "Hello"}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["provider_status"], "provider_unavailable")
        self.assertTrue(response.json()["fallback"])
        provider.assert_not_called()

    def test_sensor_reports_unavailable_without_readings(self):
        response = self.client.get("/api/sensor")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(),
            {"available": False, "status": "unavailable", "reading": None},
        )

    @override_settings(MINDCOZ_SENSOR_API_TOKEN="test-token")
    def test_sensor_requires_authorization_and_accepts_valid_reading(self):
        strict_client = Client(enforce_csrf_checks=True)
        raw_token = "device-test-token"
        device = RobotDevice.objects.create(
            name="Test Device",
            user=self.user,
            token_hash=hashlib.sha256(raw_token.encode("utf-8")).hexdigest(),
            is_active=True,
        )
        unauthorized = strict_client.post(
            "/api/sensor",
            data=json.dumps({"heart_rate": 72, "spo2": 98}),
            content_type="application/json",
        )
        legacy_accepted = strict_client.post(
            "/api/sensor",
            data=json.dumps({"heart_rate": 72, "spo2": 98}),
            content_type="application/json",
            HTTP_AUTHORIZATION="Bearer test-token",
        )
        device_latest = strict_client.post(
            "/api/sensor",
            data=json.dumps({"heart_rate": 84, "spo2": 97, "source": "simulated"}),
            content_type="application/json",
            HTTP_AUTHORIZATION=f"Bearer {raw_token}",
        )

        self.assertEqual(unauthorized.status_code, 401)
        self.assertEqual(legacy_accepted.status_code, 201)
        self.assertEqual(legacy_accepted.json()["auth_path"], "legacy_sensor_token")
        self.assertEqual(device_latest.status_code, 201)
        self.assertEqual(device_latest.json()["auth_path"], "robot_device")
        self.assertEqual(SensorReading.objects.count(), 2)
        legacy_reading = SensorReading.objects.get(
            source="unspecified",
        )
        self.assertIsNone(legacy_reading.device)
        self.assertIsNone(legacy_reading.user)
        device_reading = SensorReading.objects.get(source="simulated")
        self.assertEqual(device_reading.device, device)
        self.assertEqual(device_reading.user, self.user)
        device.refresh_from_db()
        self.assertIsNotNone(device.last_seen)

        strict_client.force_login(self.user)
        current = strict_client.get("/api/sensor").json()["reading"]
        self.assertEqual(current["heart_rate"], 84)
        self.assertEqual(current["spo2"], 97)

    @override_settings(MINDCOZ_SENSOR_API_TOKEN="test-token")
    def test_sensor_rejects_out_of_range_or_boolean_values(self):
        for reading in (
            {"heart_rate": 0, "spo2": 98},
            {"heart_rate": True, "spo2": 98},
            {"heart_rate": 10**1000, "spo2": 98},
            {"heart_rate": 72, "spo2": 101},
        ):
            response = self.client.post(
                "/api/sensor",
                data=json.dumps(reading),
                content_type="application/json",
                HTTP_AUTHORIZATION="Bearer test-token",
            )
            self.assertEqual(response.status_code, 400)

        self.assertEqual(SensorReading.objects.count(), 0)

    @override_settings(MINDCOZ_SENSOR_API_TOKEN="test-token")
    def test_sensor_rejects_unknown_source_and_accepts_simulated_source(self):
        invalid = self.client.post(
            "/api/sensor",
            data=json.dumps({"heart_rate": 72, "spo2": 98, "source": "unknown"}),
            content_type="application/json",
            HTTP_AUTHORIZATION="Bearer test-token",
        )
        accepted = self.client.post(
            "/api/sensor",
            data=json.dumps({"heart_rate": 72, "spo2": 98, "source": "simulated"}),
            content_type="application/json",
            HTTP_AUTHORIZATION="Bearer test-token",
        )

        self.assertEqual(invalid.status_code, 400)
        self.assertEqual(accepted.status_code, 201)
        reading = accepted.json()["reading"]
        self.assertEqual(reading["source"], "simulated")
        self.assertFalse(reading["hardware_verified"])

    def test_sensor_ingestion_is_unavailable_without_configured_token(self):
        response = self.client.post(
            "/api/sensor",
            data=json.dumps({"heart_rate": 72, "spo2": 98}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 503)

    def test_device_authentication_rejects_invalid_revoked_and_rotated_tokens(self):
        other_user = get_user_model().objects.create_user(
            username="device-owner",
            password="test-password",
        )
        old_raw = "old-device-token"
        old_hash = hashlib.sha256(old_raw.encode("utf-8")).hexdigest()
        device = RobotDevice.objects.create(
            name="Revokable Device",
            user=other_user,
            token_hash=old_hash,
            is_active=True,
        )

        invalid = self.client.post(
            "/api/sensor",
            data=json.dumps({"heart_rate": 72, "spo2": 98}),
            content_type="application/json",
            HTTP_AUTHORIZATION="Bearer invalid-token",
        )
        self.assertEqual(invalid.status_code, 401)

        device.is_active = False
        device.save(update_fields=["is_active"])
        revoked = self.client.post(
            "/api/sensor",
            data=json.dumps({"heart_rate": 72, "spo2": 98}),
            content_type="application/json",
            HTTP_AUTHORIZATION=f"Bearer {old_raw}",
        )
        self.assertEqual(revoked.status_code, 403)

        device.is_active = True
        new_raw = "new-device-token"
        device.token_hash = hashlib.sha256(new_raw.encode("utf-8")).hexdigest()
        device.save(update_fields=["is_active", "token_hash"])
        old = self.client.post(
            "/api/sensor",
            data=json.dumps({"heart_rate": 72, "spo2": 98}),
            content_type="application/json",
            HTTP_AUTHORIZATION=f"Bearer {old_raw}",
        )
        self.assertEqual(old.status_code, 401)

        accepted = self.client.post(
            "/api/sensor",
            data=json.dumps({"heart_rate": 72, "spo2": 98, "user_id": 999}),
            content_type="application/json",
            HTTP_AUTHORIZATION=f"Bearer {new_raw}",
        )
        self.assertEqual(accepted.status_code, 201)
        reading = SensorReading.objects.get()
        self.assertEqual(reading.user, other_user)
        self.assertEqual(reading.device, device)

    def test_device_token_hash_is_not_raw_and_one_student_has_one_device(self):
        raw_token = "cryptographically-random-test-token"
        device = RobotDevice.objects.create(
            name="Hash Test",
            user=self.user,
            token_hash=hashlib.sha256(raw_token.encode("utf-8")).hexdigest(),
        )

        self.assertNotEqual(device.token_hash, raw_token)
        self.assertEqual(
            device.token_hash,
            hashlib.sha256(raw_token.encode("utf-8")).hexdigest(),
        )

    def test_sensor_student_isolation_history_and_legacy_exclusion(self):
        student_b = get_user_model().objects.create_user(
            username="sensor-student-b",
            password="test-password",
        )
        device_a = RobotDevice.objects.create(
            name="Device A",
            user=self.user,
            token_hash=hashlib.sha256(b"device-a-token").hexdigest(),
        )
        device_b = RobotDevice.objects.create(
            name="Device B",
            user=student_b,
            token_hash=hashlib.sha256(b"device-b-token").hexdigest(),
        )
        reading_a = SensorReading.objects.create(
            heart_rate=70,
            spo2=98,
            source="simulated",
            device=device_a,
            user=self.user,
        )
        SensorReading.objects.create(
            heart_rate=80,
            spo2=97,
            source="simulated",
            device=device_b,
            user=student_b,
        )
        SensorReading.objects.create(
            heart_rate=75,
            spo2=99,
            source="simulated",
            device=None,
            user=None,
        )

        latest = self.client.get("/api/sensor")
        self.assertEqual(latest.status_code, 200)
        self.assertEqual(latest.json()["reading"]["heart_rate"], 70)

        history = self.client.get("/api/sensor/history")
        self.assertEqual(history.status_code, 200)
        self.assertEqual(len(history.json()["readings"]), 1)
        self.assertEqual(history.json()["readings"][0]["heart_rate"], 70)

        student_b_client = Client()
        student_b_client.force_login(student_b)
        student_b_history = student_b_client.get("/api/sensor/history")
        self.assertEqual(len(student_b_history.json()["readings"]), 1)
        self.assertEqual(
            student_b_history.json()["readings"][0]["heart_rate"],
            80,
        )
        student_a_cannot_read_b = student_b_client.get("/api/sensor/history?limit=200")
        self.assertNotIn(
            70,
            [reading["heart_rate"] for reading in student_a_cannot_read_b.json()["readings"]],
        )

        b_reading = SensorReading.objects.get(user=student_b)
        submitted = self.client.post(
            "/api/sensor",
            data=json.dumps({
                "heart_rate": 72,
                "spo2": 98,
                "user_id": student_b.id,
            }),
            content_type="application/json",
            HTTP_AUTHORIZATION="Bearer device-a-token",
        )
        self.assertEqual(submitted.status_code, 201)
        submitted_reading = SensorReading.objects.get(
            heart_rate=72,
        )
        self.assertEqual(submitted_reading.user, self.user)
        self.assertEqual(submitted_reading.device, device_a)
        self.assertNotEqual(submitted_reading.user, student_b)
        self.assertIsNotNone(reading_a)
        self.assertIsNotNone(b_reading)

    def test_sensor_history_limits_empty_and_stale_values(self):
        for index in range(205):
            SensorReading.objects.create(
                heart_rate=70 + (index % 10),
                spo2=98,
                source="simulated",
                device=None,
                user=self.user,
            )

        default_history = self.client.get("/api/sensor/history")
        self.assertEqual(default_history.status_code, 200)
        self.assertEqual(len(default_history.json()["readings"]), 50)

        maximum_history = self.client.get("/api/sensor/history?limit=200")
        self.assertEqual(maximum_history.status_code, 200)
        self.assertEqual(len(maximum_history.json()["readings"]), 200)

        too_large = self.client.get("/api/sensor/history?limit=201")
        invalid = self.client.get("/api/sensor/history?limit=abc")
        self.assertEqual(too_large.status_code, 400)
        self.assertEqual(invalid.status_code, 400)

        SensorReading.objects.filter(user=self.user).update(
            received_at=timezone.now() - timedelta(seconds=45)
        )
        stale_history = self.client.get(
            "/api/sensor/history",
            {"limit": 200},
        )
        stale_reading = next(
            reading
            for reading in stale_history.json()["readings"]
            if reading["age_seconds"] >= 45
        )
        self.assertTrue(stale_reading["stale"])
        self.assertGreaterEqual(stale_reading["age_seconds"], 45)

        empty_client = Client()
        empty_user = get_user_model().objects.create_user(
            username="empty-sensor-user",
            password="test-password",
        )
        empty_client.force_login(empty_user)
        empty = empty_client.get("/api/sensor/history")
        self.assertEqual(empty.status_code, 200)
        self.assertEqual(empty.json()["readings"], [])

    def test_anonymous_sensor_get_and_history_require_session(self):
        anonymous = Client()

        latest = anonymous.get("/api/sensor")
        history = anonymous.get("/api/sensor/history")

        self.assertEqual(latest.status_code, 401)
        self.assertEqual(history.status_code, 401)

    def test_device_linked_reading_rejects_mismatched_user(self):
        student_b = get_user_model().objects.create_user(
            username="mismatch-student",
            password="test-password",
        )
        device = RobotDevice.objects.create(
            name="Mismatch Device",
            user=self.user,
            token_hash=hashlib.sha256(b"mismatch-token").hexdigest(),
        )

        with self.assertRaises(ValidationError):
            SensorReading.objects.create(
                heart_rate=72,
                spo2=98,
                source="simulated",
                device=device,
                user=student_b,
            )

    def test_sensor_history_returns_readings_oldest_to_newest(self):
        now = timezone.now()
        oldest = SensorReading.objects.create(
            heart_rate=71,
            spo2=98,
            source="simulated",
            user=self.user,
        )
        middle = SensorReading.objects.create(
            heart_rate=72,
            spo2=97,
            source="simulated",
            user=self.user,
        )
        newest = SensorReading.objects.create(
            heart_rate=73,
            spo2=96,
            source="simulated",
            user=self.user,
        )
        SensorReading.objects.filter(pk=oldest.pk).update(
            received_at=now - timedelta(seconds=30)
        )
        SensorReading.objects.filter(pk=middle.pk).update(
            received_at=now - timedelta(seconds=20)
        )
        SensorReading.objects.filter(pk=newest.pk).update(
            received_at=now - timedelta(seconds=10)
        )

        response = self.client.get("/api/sensor/history")

        self.assertEqual(response.status_code, 200)
        heart_rates = [
            reading["heart_rate"]
            for reading in response.json()["readings"]
        ]
        self.assertEqual(heart_rates, [71, 72, 73])

    def test_admin_device_creation_displays_raw_token_once_without_messages(self):
        admin_user = get_user_model().objects.create_superuser(
            username="sensor-admin",
            password="test-password",
            email="admin@example.invalid",
        )
        self.client.force_login(admin_user)

        add_url = reverse("admin:MindCoZ_BackEnd_robotdevice_add")
        response = self.client.post(
            add_url,
            {
                "name": "One Time Admin Device",
                "user": str(self.user.pk),
                "is_active": "on",
                "_save": "Save",
            },
        )

        self.assertEqual(response.status_code, 200)
        body = response.content.decode("utf-8")
        match = re.search(r"<code>([A-Za-z0-9_-]+)</code>", body)
        self.assertIsNotNone(match)
        raw_token = match.group(1)
        device = RobotDevice.objects.get(name="One Time Admin Device")
        self.assertEqual(
            device.token_hash,
            hashlib.sha256(raw_token.encode("utf-8")).hexdigest(),
        )
        self.assertNotEqual(device.token_hash, raw_token)
        self.assertEqual(list(get_messages(response.wsgi_request)), [])

        change_url = reverse(
            "admin:MindCoZ_BackEnd_robotdevice_change",
            args=[device.pk],
        )
        subsequent = self.client.get(change_url)
        subsequent_body = subsequent.content.decode("utf-8")
        self.assertNotIn(raw_token, subsequent_body)
        self.assertNotIn(device.token_hash, subsequent_body)

    @override_settings(MINDCOZ_SENSOR_API_TOKEN="")
    def test_admin_device_rotation_displays_new_token_and_rejects_old_token(self):
        admin_user = get_user_model().objects.create_superuser(
            username="rotation-admin",
            password="test-password",
            email="rotation@example.invalid",
        )
        old_raw = "old-admin-rotation-token"
        device = RobotDevice.objects.create(
            name="Rotating Admin Device",
            user=self.user,
            token_hash=hashlib.sha256(old_raw.encode("utf-8")).hexdigest(),
        )
        self.client.force_login(admin_user)

        changelist_url = reverse("admin:MindCoZ_BackEnd_robotdevice_changelist")
        response = self.client.post(
            changelist_url,
            {
                "action": "rotate_device_tokens",
                "_selected_action": str(device.pk),
                "index": "0",
            },
        )

        self.assertEqual(response.status_code, 200)
        body = response.content.decode("utf-8")
        match = re.search(r"<code>([A-Za-z0-9_-]+)</code>", body)
        self.assertIsNotNone(match)
        new_raw = match.group(1)
        self.assertNotEqual(new_raw, old_raw)
        self.assertEqual(list(get_messages(response.wsgi_request)), [])

        device.refresh_from_db()
        self.assertEqual(
            device.token_hash,
            hashlib.sha256(new_raw.encode("utf-8")).hexdigest(),
        )
        old_rejected = self.client.post(
            "/api/sensor",
            data=json.dumps({"heart_rate": 72, "spo2": 98}),
            content_type="application/json",
            HTTP_AUTHORIZATION=f"Bearer {old_raw}",
        )
        self.assertEqual(old_rejected.status_code, 401)

        new_accepted = self.client.post(
            "/api/sensor",
            data=json.dumps({"heart_rate": 72, "spo2": 98}),
            content_type="application/json",
            HTTP_AUTHORIZATION=f"Bearer {new_raw}",
        )
        self.assertEqual(new_accepted.status_code, 201)

    def test_admin_device_revocation(self):
        admin_user = get_user_model().objects.create_superuser(
            username="revocation-admin",
            password="test-password",
            email="revocation@example.invalid",
        )
        raw_token = "revocable-admin-token"
        device = RobotDevice.objects.create(
            name="Revocable Admin Device",
            user=self.user,
            token_hash=hashlib.sha256(raw_token.encode("utf-8")).hexdigest(),
            is_active=True,
        )
        self.client.force_login(admin_user)

        change_url = reverse(
            "admin:MindCoZ_BackEnd_robotdevice_change",
            args=[device.pk],
        )
        response = self.client.post(
            change_url,
            {
                "name": device.name,
                "user": str(device.user_id),
                "_save": "Save",
            },
        )

        self.assertIn(response.status_code, (200, 302))
        device.refresh_from_db()
        self.assertFalse(device.is_active)
        rejected = self.client.post(
            "/api/sensor",
            data=json.dumps({"heart_rate": 72, "spo2": 98}),
            content_type="application/json",
            HTTP_AUTHORIZATION=f"Bearer {raw_token}",
        )
        self.assertEqual(rejected.status_code, 403)

class FaceExpressionAndMoodTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(
            username="expression-student",
            password="test-password",
        )
        self.client.force_login(self.user)

    def test_expression_accepts_fixed_label_and_creates_for_current_user(self):
        other_user = get_user_model().objects.create_user(
            username="expression-spoof-target",
            password="test-password",
        )
        other_expression = FaceExpression.objects.create(
            user=other_user,
            label="SAD",
            confidence=0.7,
            source="simulated",
        )
        response = self.client.post(
            "/api/expression",
            data=json.dumps({
                "label": "HAPPY",
                "confidence": 0.75,
                "source": "webcam",
                "user_id": other_user.pk,
            }),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 201)
        expression = FaceExpression.objects.get(user=self.user)
        self.assertEqual(expression.user, self.user)
        self.assertEqual(expression.label, "HAPPY")
        self.assertEqual(expression.confidence, 0.75)
        self.assertEqual(expression.source, "webcam")
        self.assertTrue(FaceExpression.objects.filter(
            pk=other_expression.pk,
            user=other_user,
            label="SAD",
        ).exists())
        body = response.json()["expression"]
        self.assertFalse(body["stale"])
        self.assertGreaterEqual(body["age_seconds"], 0)

    def test_expression_confidence_accepts_inclusive_boundaries(self):
        for confidence in (0, 1):
            with self.subTest(confidence=confidence):
                response = self.client.post(
                    "/api/expression",
                    data=json.dumps({
                        "label": "NEUTRAL",
                        "confidence": confidence,
                        "source": "simulated",
                    }),
                    content_type="application/json",
                )
                self.assertEqual(response.status_code, 201)

    def test_expression_rejects_invalid_label_confidence_source_and_user_body(self):
        invalid_cases = (
            (
                {"label": "happy", "confidence": 0.5, "source": "webcam"},
                "label must be one",
            ),
            (
                {"label": "HAPPY", "confidence": True, "source": "webcam"},
                "confidence must be",
            ),
            (
                {"label": "HAPPY", "confidence": 1.1, "source": "webcam"},
                "confidence must be",
            ),
            (
                {"label": "HAPPY", "confidence": -0.1, "source": "webcam"},
                "confidence must be",
            ),
            (
                {"label": "HAPPY", "confidence": "0.5", "source": "webcam"},
                "confidence must be",
            ),
            (
                {"label": "HAPPY", "confidence": float("nan"), "source": "webcam"},
                "confidence must be",
            ),
            (
                {"label": "HAPPY", "confidence": float("inf"), "source": "webcam"},
                "confidence must be",
            ),
            (
                {"label": "HAPPY", "confidence": 0.5, "source": "camera"},
                "source must be",
            ),
        )
        for payload, error_fragment in invalid_cases:
            with self.subTest(payload=payload):
                response = self.client.post(
                    "/api/expression",
                    data=json.dumps(payload),
                    content_type="application/json",
                )
                self.assertEqual(response.status_code, 400)
                self.assertIn(error_fragment, response.json()["error"])

        self.assertEqual(FaceExpression.objects.count(), 0)

    def test_expression_requires_authentication_and_csrf(self):
        self.client.logout()
        anonymous = self.client.post(
            "/api/expression",
            data=json.dumps({
                "label": "CALM",
                "confidence": 0.8,
                "source": "simulated",
            }),
            content_type="application/json",
        )
        self.assertEqual(anonymous.status_code, 401)

        csrf_client = Client(enforce_csrf_checks=True)
        csrf_client.force_login(self.user)
        rejected = csrf_client.post(
            "/api/expression",
            data=json.dumps({
                "label": "CALM",
                "confidence": 0.8,
                "source": "simulated",
            }),
            content_type="application/json",
        )
        self.assertEqual(rejected.status_code, 403)

    def test_expression_latest_isolated_missing_and_stale(self):
        other_user = get_user_model().objects.create_user(
            username="other-expression-student",
            password="test-password",
        )
        own = FaceExpression.objects.create(
            user=self.user,
            label="CALM",
            confidence=0.9,
            source="simulated",
        )
        FaceExpression.objects.create(
            user=other_user,
            label="ANGRY",
            confidence=0.95,
            source="esp32cam",
        )

        FaceExpression.objects.filter(pk=own.pk).update(
            created_at=timezone.now() - timedelta(seconds=45)
        )
        response = self.client.get("/api/expression/latest")
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertTrue(body["available"])
        self.assertEqual(body["expression"]["label"], "CALM")
        self.assertTrue(body["expression"]["stale"])
        self.assertGreaterEqual(body["expression"]["age_seconds"], 45)

        own.delete()
        FaceExpression.objects.filter(user=self.user).delete()
        missing = self.client.get("/api/expression/latest")
        self.assertEqual(
            missing.json(),
            {"available": False, "expression": None},
        )

    def test_mood_log_created_after_successful_chat(self):
        @override_settings(MINDCOZ_GEMINI_API_KEY="")
        def post_chat():
            return self.client.post(
                "/api/chat",
                data=json.dumps({"message": "I am worried about an exam"}),
                content_type="application/json",
            )

        response = post_chat()

        self.assertEqual(response.status_code, 200)
        mood_log = MoodLog.objects.get(user=self.user)
        self.assertIn(
            mood_log.mood,
            ("possible_distress", "possible_positive_mood", "mixed_or_neutral"),
        )
        self.assertTrue(
            set(mood_log.topics).issubset({
                "sadness",
                "stress",
                "positive_mood",
                "study_related_stress",
                "worry",
                "sleep_related_concerns",
            })
        )
        self.assertIn("study_related_stress", mood_log.topics)
        self.assertEqual(mood_log.extraction_status, "success")

    def test_mood_extraction_success_and_failure_status_are_distinguished(self):
        from .conversation import extract_mood_log

        successful = extract_mood_log("I feel happy")
        self.assertEqual(successful["extraction_status"], "success")
        self.assertEqual(successful["mood"], "possible_positive_mood")

        with patch("MindCoZ_BackEnd.conversation.analyze_emotion",
                   side_effect=RuntimeError("extraction failed")):
            failed = extract_mood_log("Hello")
        self.assertEqual(failed["extraction_status"], "failed")
        self.assertEqual(failed["mood"], "mixed_or_neutral")
        self.assertEqual(failed["topics"], [])

    @patch("MindCoZ_BackEnd.views.extract_mood_log", side_effect=RuntimeError("mood failure"))
    def test_mood_extraction_failure_does_not_break_chat(self, mood_extractor):
        response = self.client.post(
            "/api/chat",
            data=json.dumps({"message": "Hello"}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertIn("response", response.json())
        mood_extractor.assert_called_once_with("Hello")
        failed = MoodLog.objects.get(user=self.user)
        self.assertEqual(failed.extraction_status, "failed")
        self.assertEqual(failed.mood, "mixed_or_neutral")
        self.assertEqual(failed.topics, [])

    @patch("MindCoZ_BackEnd.views.MoodLog.objects.create",
           side_effect=RuntimeError("database write failed"))
    def test_mood_database_write_failure_does_not_break_chat(self, mood_create):
        response = self.client.post(
            "/api/chat",
            data=json.dumps({"message": "I feel happy"}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertIn("response", response.json())
        mood_create.assert_called_once()

    def test_mood_endpoint_is_isolated_and_returns_last_30_days_recurring_topics(self):
        other_user = get_user_model().objects.create_user(
            username="other-mood-student",
            password="test-password",
        )
        own_recent = MoodLog.objects.create(
            user=self.user,
            mood="possible_distress",
            topics=["worry", "study_related_stress"],
        )
        MoodLog.objects.create(
            user=self.user,
            mood="possible_positive_mood",
            topics=["positive_mood", "worry"],
        )
        MoodLog.objects.create(
            user=other_user,
            mood="possible_distress",
            topics=["sleep_related_concerns"],
        )
        old = MoodLog.objects.create(
            user=self.user,
            mood="possible_distress",
            topics=["sleep_related_concerns"],
        )
        MoodLog.objects.filter(pk=old.pk).update(
            created_at=timezone.now() - timedelta(days=31)
        )

        response = self.client.get("/api/mood")

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(len(body["entries"]), 2)
        self.assertTrue(
            all(entry["created_at"] for entry in body["entries"])
        )
        serialized_topics = [
            topic
            for entry in body["entries"]
            for topic in entry["topics"]
        ]
        self.assertNotIn("sleep_related_concerns", serialized_topics)
        self.assertIn(
            {"topic": "worry", "count": 2},
            body["recurring_topics"],
        )
        self.assertNotIn(
            "sleep_related_concerns",
            [item["topic"] for item in body["recurring_topics"]],
        )
        for entry in body["entries"]:
            self.assertIn("extraction_status", entry)
            self.assertIn("age_seconds", entry)
            self.assertIn("stale", entry)

    def test_mood_freshness_and_exact_30_day_boundary(self):
        now = timezone.now()
        fresh = MoodLog.objects.create(
            user=self.user,
            mood="possible_positive_mood",
            topics=["positive_mood"],
        )
        boundary = MoodLog.objects.create(
            user=self.user,
            mood="mixed_or_neutral",
            topics=[],
        )
        outside = MoodLog.objects.create(
            user=self.user,
            mood="possible_distress",
            topics=["worry"],
        )
        MoodLog.objects.filter(pk=fresh.pk).update(
            created_at=now - timedelta(seconds=45)
        )
        MoodLog.objects.filter(pk=boundary.pk).update(
            created_at=now - timedelta(days=30)
        )
        MoodLog.objects.filter(pk=outside.pk).update(
            created_at=now - timedelta(days=30, seconds=1)
        )

        with patch("MindCoZ_BackEnd.views.timezone.now",
                   return_value=now):
            response = self.client.get("/api/mood")

        self.assertEqual(response.status_code, 200)
        entries = response.json()["entries"]
        boundary_entry = next(
            entry for entry in entries
            if entry["created_at"] is not None
            and entry["mood"] == "mixed_or_neutral"
        )
        self.assertEqual(boundary_entry["age_seconds"], 2592000)
        self.assertTrue(boundary_entry["stale"])
        fresh_entry = next(
            entry for entry in entries
            if entry["mood"] == "possible_positive_mood"
        )
        stale_entry = fresh_entry
        self.assertTrue(stale_entry["stale"])
        self.assertGreaterEqual(stale_entry["age_seconds"], 45)
        self.assertGreaterEqual(len(entries), 2)
        serialized_moods = [entry["mood"] for entry in entries]
        self.assertNotIn("possible_distress", serialized_moods)

    def test_mood_and_expression_missing_data_are_empty(self):
        mood_response = self.client.get("/api/mood")
        expression_response = self.client.get("/api/expression/latest")

        self.assertEqual(mood_response.status_code, 200)
        self.assertEqual(
            mood_response.json(),
            {"entries": [], "recurring_topics": []},
        )
        self.assertEqual(
            expression_response.json(),
            {"available": False, "expression": None},
        )

    def test_anonymous_mood_and_expression_latest_require_authentication(self):
        self.client.logout()

        mood_response = self.client.get("/api/mood")
        expression_response = self.client.get("/api/expression/latest")

        self.assertEqual(mood_response.status_code, 401)
        self.assertEqual(expression_response.status_code, 401)

    @patch("MindCoZ_BackEnd.views.gemini_reply", return_value="AI reply")
    def test_exactly_one_mood_log_after_gemini_success(self, gemini):
        response = self.client.post(
            "/api/chat",
            data=json.dumps({"message": "I am happy about the exam"}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(MoodLog.objects.filter(user=self.user).count(), 1)

    @patch("MindCoZ_BackEnd.views.gemini_reply",
           side_effect=AIProviderError("provider failure"))
    def test_exactly_one_mood_log_after_fallback(self, gemini):
        response = self.client.post(
            "/api/chat",
            data=json.dumps({"message": "I feel worried"}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(MoodLog.objects.filter(user=self.user).count(), 1)

    @patch("MindCoZ_BackEnd.views.gemini_reply")
    def test_exactly_one_mood_log_after_safety_response(self, gemini):
        response = self.client.post(
            "/api/chat",
            data=json.dumps({"message": "I want to hurt myself"}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["provider_status"], "safety_response")
        self.assertEqual(MoodLog.objects.filter(user=self.user).count(), 1)
        gemini.assert_not_called()
