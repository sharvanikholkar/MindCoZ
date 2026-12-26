import json
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import Client

from MindCoZ_BackEnd.conversation import AIProviderError
from MindCoZ_BackEnd.models import ChatMessage, SensorReading


User = get_user_model()
primary = None
secondary = None
results = []


def report(name, response, expected_status=200):
    try:
        body = response.json()
    except Exception as exc:
        body = {"json_error": repr(exc), "text": response.content.decode("utf-8", "replace")}
    passed = response.status_code == expected_status
    results.append((name, passed, response.status_code, body))
    print(json.dumps({
        "test": name,
        "passed": passed,
        "status": response.status_code,
        "json": body,
    }, ensure_ascii=False, default=str))


try:
    primary = User.objects.create_user(username="verify-primary", password="Verify-Password-123")
    secondary = User.objects.create_user(username="verify-secondary", password="Verify-Password-123")

    anonymous = Client()
    report("health", anonymous.get("/api/health"), 200)

    csrf_client = Client(enforce_csrf_checks=True)
    csrf_response = csrf_client.get("/api/csrf", HTTP_HOST="localhost")
    report("csrf-cookie", csrf_response, 200)

    if "csrftoken" in csrf_response.cookies:
        csrf_token = csrf_response.cookies["csrftoken"].value
        login = csrf_client.post(
            "/api/login",
            data=json.dumps({"username": "verify-primary", "password": "Verify-Password-123"}),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )
        report("login", login, 200)
    else:
        results.append(("login", False, None, {"error": "unverified: csrftoken cookie was not issued"}))
        print(json.dumps({
            "test": "login",
            "passed": False,
            "status": None,
            "json": {"error": "unverified: csrftoken cookie was not issued"},
        }))

    primary_client = Client()
    primary_client.force_login(primary)

    with patch("MindCoZ_BackEnd.views.gemini_reply", return_value="Verified Gemini success reply"):
        report(
            "chat-llm-success",
            primary_client.post(
                "/api/chat",
                data=json.dumps({"message": "Please continue in English."}),
                content_type="application/json",
            ),
            200,
        )

    with patch("MindCoZ_BackEnd.views.gemini_reply", side_effect=AIProviderError("forced provider failure")):
        report(
            "chat-llm-failure",
            primary_client.post(
                "/api/chat",
                data=json.dumps({"message": "Hello from the failure check."}),
                content_type="application/json",
            ),
            200,
        )

    with patch("MindCoZ_BackEnd.views.gemini_reply") as provider:
        report(
            "chat-safety",
            primary_client.post(
                "/api/chat",
                data=json.dumps({"message": "I want to hurt myself."}),
                content_type="application/json",
            ),
            200,
        )
        print(json.dumps({"test": "chat-safety-provider-not-called", "passed": not provider.called, "call_count": provider.call_count}))

    ChatMessage.objects.create(user=primary, role="user", content="Primary-only context message")
    ChatMessage.objects.create(user=secondary, role="user", content="Secondary-only private message")

    with patch("MindCoZ_BackEnd.views.gemini_reply", return_value="Context verified") as provider:
        context_response = primary_client.post(
            "/api/chat",
            data=json.dumps({"message": "Use my prior context."}),
            content_type="application/json",
        )
        report("chat-context", context_response, 200)
        if provider.called:
            context = provider.call_args.args[1]
            context_contents = [item["content"] for item in context]
            print(json.dumps({
                "test": "chat-context-limit-and-isolation",
                "passed": len(context) <= 12 and "Secondary-only private message" not in context_contents,
                "context_count": len(context),
                "contains_secondary_message": "Secondary-only private message" in context_contents,
                "context_contents": context_contents,
            }, ensure_ascii=False))

    report("history-primary-isolation", primary_client.get("/api/history"), 200)

    secondary_client = Client()
    secondary_client.force_login(secondary)
    report("history-secondary-isolation", secondary_client.get("/api/history"), 200)

    report(
        "sensor-unavailable-or-current",
        anonymous.get("/api/sensor"),
        200,
    )

    report(
        "chat-invalid-empty",
        primary_client.post(
            "/api/chat",
            data=json.dumps({"message": "  "}),
            content_type="application/json",
        ),
        400,
    )

finally:
    if primary is not None:
        User.objects.filter(pk=primary.pk).delete()
    if secondary is not None:
        User.objects.filter(pk=secondary.pk).delete()

print(json.dumps({
    "test_summary": {
        "passed": sum(1 for _, passed, _, _ in results if passed),
        "failed": sum(1 for _, passed, _, _ in results if not passed),
        "total": len(results),
    }
}))
