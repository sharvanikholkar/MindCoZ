from .test_verification import inbox_code
import json
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import Client, TestCase, override_settings

from .assistant import _bounded_history, analyze_message, generate_reply
from .models import ChatConversation, ChatMessage, SensorReading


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
        self.assertEqual(response.json()["status"], "ok")
        self.assertIn("llm_configured", response.json())

    @override_settings(GEMINI_API_KEY="")
    def test_chat_persists_user_and_fallback_messages(self):
        response = self.client.post(
            "/api/chat",
            data=json.dumps({"message": "I had a difficult day."}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.json()["llm_enabled"])
        self.assertIsNotNone(response.json()["conversation_id"])
        self.assertEqual(ChatConversation.objects.count(), 1)
        self.assertEqual(ChatMessage.objects.count(), 2)
        self.assertEqual(ChatMessage.objects.first().content, "I had a difficult day.")
        self.assertEqual(ChatMessage.objects.first().user, self.user)

    @override_settings(GEMINI_API_KEY="test-api-key")
    def test_chat_crisis_message_skips_ai_and_returns_helpline(self):
        with patch("google.genai.Client") as gemini_client:
            response = self.client.post(
                "/api/chat",
                data=json.dumps({"message": "I want to kill myself"}),
                content_type="application/json",
            )

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()["safety_triggered"])
        self.assertIn("14416", response.json()["response"])
        self.assertEqual(ChatMessage.objects.count(), 2)
        gemini_client.assert_not_called()

    @override_settings(GEMINI_API_KEY="your_gemini_api_key_here")
    def test_placeholder_gemini_key_is_not_reported_as_configured(self):
        response = self.client.get("/api/health")

        self.assertFalse(response.json()["llm_configured"])

    def test_chat_returns_mood_and_topic_estimates(self):
        response = self.client.post(
            "/api/chat",
            data=json.dumps({"message": "I feel stressed about my exams"}),
            content_type="application/json",
        )

        self.assertEqual(response.json()["mood"], "stressed")
        self.assertEqual(response.json()["topic"], "exam")
        self.assertTrue(response.json()["mood_is_estimate"])
        self.assertTrue(response.json()["success"])
        self.assertEqual(response.json()["emotion"], "stressed")
        self.assertEqual(response.json()["stress_level"], "moderate")
        self.assertEqual(response.json()["risk_level"], "moderate")

    def test_chat_returns_standardized_high_risk_fields(self):
        response = self.client.post(
            "/api/chat",
            data=json.dumps({"message": "I don't want to live anymore"}),
            content_type="application/json",
        )

        self.assertTrue(response.json()["success"])
        self.assertEqual(response.json()["risk_level"], "high")
        self.assertTrue(response.json()["requires_escalation"])
        self.assertGreater(len(response.json()["suggestions"]), 0)

    def test_context_is_bounded_to_recent_messages_and_6000_characters(self):
        history = [
            {"role": "user", "content": f"message-{index}-" + "x" * 1000}
            for index in range(12)
        ]

        bounded = _bounded_history(history, "current message")

        self.assertLessEqual(len(bounded), 11)
        self.assertLessEqual(
            sum(len(item["content"]) for item in bounded) + len("current message"),
            6000,
        )
        self.assertIn("message-11", bounded[-1]["content"])

    def test_mood_and_topic_keywords_include_hindi(self):
        self.assertEqual(analyze_message("मुझे परीक्षा को लेकर तनाव है"), ("stressed", "exam"))

    def test_chat_flags_a_recurring_topic_from_recent_user_messages(self):
        conversation = ChatConversation.objects.create(user=self.user)
        ChatMessage.objects.create(
            user=self.user,
            conversation=conversation,
            role="user",
            content="I feel stressed about my study plan",
        )

        result = generate_reply(
            "I am still worried about studying",
            [{"role": "user", "content": "I feel stressed about my study plan"}],
        )

        self.assertEqual(result["repeated_topic"], "study")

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

    def test_history_returns_persisted_messages(self):
        conversation = ChatConversation.objects.create(user=self.user, title="Hello")
        ChatMessage.objects.create(
            user=self.user,
            conversation=conversation,
            role="user",
            content="Hello",
        )

        response = self.client.get("/api/history")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["messages"][0]["content"], "Hello")
        self.assertEqual(response.json()["conversations"][0]["title"], "Hello")

    def test_chat_threads_have_separate_history_and_context(self):
        first_response = self.client.post(
            "/api/chat",
            data=json.dumps({"message": "First private topic"}),
            content_type="application/json",
        )
        first_id = first_response.json()["conversation_id"]
        second_response = self.client.post(
            "/api/chat",
            data=json.dumps({
                "message": "A separate topic",
                "new_conversation": True,
            }),
            content_type="application/json",
        )
        second_id = second_response.json()["conversation_id"]

        self.assertNotEqual(first_id, second_id)
        first_history = self.client.get(
            f"/api/history?conversation_id={first_id}"
        ).json()
        second_history = self.client.get(
            f"/api/history?conversation_id={second_id}"
        ).json()
        self.assertEqual(
            [message["content"] for message in first_history["messages"]],
            ["First private topic", first_response.json()["response"]],
        )
        self.assertEqual(
            [message["content"] for message in second_history["messages"]],
            ["A separate topic", second_response.json()["response"]],
        )

    def test_chat_context_is_limited_to_the_selected_conversation(self):
        replies = [
            {"response": "First reply"},
            {"response": "Follow-up reply"},
            {"response": "New thread reply"},
        ]
        with patch(
            "MindCoZ_BackEnd.views.generate_reply",
            side_effect=replies,
        ) as generate_reply:
            first = self.client.post(
                "/api/chat",
                data=json.dumps({"message": "First thread"}),
                content_type="application/json",
            ).json()
            self.client.post(
                "/api/chat",
                data=json.dumps({
                    "message": "Continue this thread",
                    "conversation_id": first["conversation_id"],
                }),
                content_type="application/json",
            )
            self.client.post(
                "/api/chat",
                data=json.dumps({
                    "message": "Start over",
                    "new_conversation": True,
                }),
                content_type="application/json",
            )

        self.assertEqual(len(generate_reply.call_args_list[1].args[1]), 2)
        self.assertEqual(generate_reply.call_args_list[2].args[1], [])

    def test_chat_rejects_another_users_conversation(self):
        other_user = get_user_model().objects.create_user(
            username="another-student",
            password="test-password",
        )
        conversation = ChatConversation.objects.create(user=other_user)

        response = self.client.post(
            "/api/chat",
            data=json.dumps({
                "message": "This must stay private",
                "conversation_id": conversation.id,
            }),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 404)
        self.assertEqual(ChatMessage.objects.count(), 0)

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

    def test_history_only_returns_current_users_messages(self):
        other_user = get_user_model().objects.create_user(
            username="another-student",
            password="test-password",
        )
        conversation = ChatConversation.objects.create(user=self.user)
        other_conversation = ChatConversation.objects.create(user=other_user)
        ChatMessage.objects.create(
            user=self.user,
            conversation=conversation,
            role="user",
            content="My message",
        )
        ChatMessage.objects.create(
            user=other_user,
            conversation=other_conversation,
            role="user",
            content="Another message",
        )

        response = self.client.get("/api/history")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [message["content"] for message in response.json()["messages"]],
            ["My message"],
        )

    def test_register_creates_authenticated_student(self):
        self.client.logout()
        response = self.client.post(
            "/api/register",
            data=json.dumps({
                "otp": inbox_code(self.client, "new.student@example.com"),
                "phone": "9123456789",
                "full_name": "New Student",
                "email": "new.student@example.com",
                "username": "newstudent",
                "password": "Safe-password7!",
                "confirm_password": "Safe-password7!",
            }),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["username"], "newstudent")
        self.assertTrue(get_user_model().objects.filter(email="new.student@example.com").exists())
        self.assertEqual(self.client.get("/api/history").status_code, 200)

    def test_register_rejects_duplicates_and_password_mismatch(self):
        self.client.logout()
        self.user.email = "student@example.com"
        self.user.save(update_fields=["email"])
        mismatch = self.client.post(
            "/api/register",
            data=json.dumps({
                "phone": "9123456789",
                "full_name": "New Student",
                "email": "new@example.com",
                "username": "newstudent",
                "password": "Safe-password7!",
                "confirm_password": "different-password",
            }),
            content_type="application/json",
        )
        duplicate_username = self.client.post(
            "/api/register",
            data=json.dumps({
                "phone": "9123456789",
                "full_name": "Another Student",
                "email": "another@example.com",
                "username": "STUDENT",
                "password": "Safe-password7!",
                "confirm_password": "Safe-password7!",
            }),
            content_type="application/json",
        )
        duplicate_email = self.client.post(
            "/api/register",
            data=json.dumps({
                "phone": "9123456789",
                "full_name": "Another Student",
                "email": "STUDENT@example.com",
                "username": "anotherstudent",
                "password": "Safe-password7!",
                "confirm_password": "Safe-password7!",
            }),
            content_type="application/json",
        )

        self.assertEqual(mismatch.status_code, 400)
        self.assertEqual(duplicate_username.status_code, 409)
        self.assertEqual(duplicate_email.status_code, 409)

    def test_register_rejects_invalid_email_and_weak_password(self):
        self.client.logout()
        invalid_email = self.client.post(
            "/api/register",
            data=json.dumps({
                "phone": "9123456789",
                "full_name": "New Student",
                "email": "not-an-email",
                "username": "newstudent",
                "password": "Safe-password7!",
                "confirm_password": "Safe-password7!",
            }),
            content_type="application/json",
        )
        weak_password = self.client.post(
            "/api/register",
            data=json.dumps({
                "phone": "9123456789",
                "full_name": "New Student",
                "email": "new.student@example.com",
                "username": "newstudent",
                "password": "password",
                "confirm_password": "password",
            }),
            content_type="application/json",
        )

        self.assertEqual(invalid_email.status_code, 400)
        self.assertEqual(weak_password.status_code, 400)
        self.assertEqual(get_user_model().objects.count(), 1)

    def test_register_requires_csrf_token(self):
        client = Client(enforce_csrf_checks=True)
        body = json.dumps({
            "phone": "9123456789",
            "full_name": "New Student",
            "email": "new.student@example.com",
            "username": "newstudent",
            "password": "Safe-password7!",
            "confirm_password": "Safe-password7!",
        })

        rejected = client.post(
            "/api/register",
            data=body,
            content_type="application/json",
        )
        client.get("/api/csrf")
        csrf_token = client.cookies["csrftoken"].value
        body = json.dumps({**json.loads(body), "otp": inbox_code(client, "new.student@example.com", HTTP_X_CSRFTOKEN=csrf_token)})
        accepted = client.post(
            "/api/register",
            data=body,
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )

        self.assertEqual(rejected.status_code, 403)
        self.assertEqual(accepted.status_code, 201)
        self.assertEqual(accepted.json()["username"], "newstudent")

    def test_login_accepts_email_or_username(self):
        self.user.email = "student@example.com"
        self.user.save()
        self.client.logout()

        username_response = self.client.post(
            "/api/login",
            data=json.dumps({"username": "student", "password": "test-password"}),
            content_type="application/json",
        )
        self.client.logout()
        email_response = self.client.post(
            "/api/login",
            data=json.dumps({"email": "student@example.com", "password": "test-password"}),
            content_type="application/json",
        )

        self.assertEqual(username_response.status_code, 200)
        self.assertEqual(email_response.status_code, 200)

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
        self.assertEqual(accepted.status_code, 200)

    def test_login_accepts_csrf_from_local_vite_origin(self):
        client = Client(enforce_csrf_checks=True)
        client.get("/api/csrf")
        csrf_token = client.cookies["csrftoken"].value
        response = client.post(
            "/api/login",
            data=json.dumps({"username": "student", "password": "test-password"}),
            content_type="application/json",
            HTTP_ORIGIN="http://127.0.0.1:5174",
            HTTP_X_CSRFTOKEN=csrf_token,
        )

        self.assertEqual(response.status_code, 200)

    def test_sensor_reports_unavailable_without_readings(self):
        response = self.client.get("/api/sensor")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(),
            {
                "available": False,
                "status": "unavailable",
                "reading": None,
                "history": [],
                "hardware_verified": False,
            },
        )

    def test_sensor_returns_recent_history_in_chronological_order(self):
        readings = [
            SensorReading.objects.create(heart_rate=rate, spo2=oxygen)
            for rate, oxygen in ((68, 97), (72, 98), (76, 98.5))
        ]

        response = self.client.get("/api/sensor")

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(
            [item["heart_rate"] for item in payload["history"]],
            [68, 72, 76],
        )
        self.assertEqual(payload["reading"]["heart_rate"], readings[-1].heart_rate)
        self.assertTrue(all(item["hardware_verified"] is False for item in payload["history"]))

    def test_sensor_history_is_capped_at_the_latest_24_records(self):
        for value in range(30, 56):
            SensorReading.objects.create(heart_rate=value, spo2=90)

        payload = self.client.get("/api/sensor").json()

        self.assertEqual(len(payload["history"]), 24)
        self.assertEqual(payload["history"][0]["heart_rate"], 32)
        self.assertEqual(payload["history"][-1]["heart_rate"], 55)

    @override_settings(MINDCOZ_SENSOR_API_TOKEN="test-token")
    def test_sensor_requires_authorization_and_accepts_valid_reading(self):
        unauthorized = self.client.post(
            "/api/sensor",
            data=json.dumps({"heart_rate": 72, "spo2": 98}),
            content_type="application/json",
        )
        accepted = self.client.post(
            "/api/sensor",
            data=json.dumps({"heart_rate": 72, "spo2": 98}),
            content_type="application/json",
            HTTP_AUTHORIZATION="Bearer test-token",
        )

        self.assertEqual(unauthorized.status_code, 401)
        self.assertEqual(accepted.status_code, 201)
        self.assertEqual(SensorReading.objects.count(), 1)
        self.assertFalse(accepted.json()["hardware_verified"])
        sensor_response = self.client.get("/api/sensor").json()
        self.assertTrue(sensor_response["available"])
        self.assertFalse(sensor_response["hardware_verified"])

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

    def test_sensor_ingestion_is_unavailable_without_configured_token(self):
        response = self.client.post(
            "/api/sensor",
            data=json.dumps({"heart_rate": 72, "spo2": 98}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 503)
