from django.test import Client
from django.contrib.auth import get_user_model
from unittest.mock import patch

from MindCoZ_BackEnd.conversation import AIProviderError


User = get_user_model()
user_a = User.objects.create_user(username="endpoint-a-verify", password="verify-only")
user_b = User.objects.create_user(username="endpoint-b-verify", password="verify-only")

try:
    client_a = Client()
    client_a.force_login(user_a)
    client_b = Client()
    client_b.force_login(user_b)

    response = client_a.get("/api/health")
    print("health", response.status_code, response.json())

    response = client_a.get("/api/history")
    print("history-a-empty", response.status_code, response.json())

    client_a.post(
        "/api/chat",
        data={"message": "I have an exam worry"},
        content_type="application/json",
    )
    client_b.post(
        "/api/chat",
        data={"message": "Different student message"},
        content_type="application/json",
    )

    history_a = client_a.get("/api/history").json()["messages"]
    history_b = client_b.get("/api/history").json()["messages"]
    print("history-isolation-a", [message["content"] for message in history_a])
    print("history-isolation-b", [message["content"] for message in history_b])

    with patch(
        "MindCoZ_BackEnd.views.gemini_reply",
        return_value="Context-aware AI reply",
    ):
        response = client_a.post(
            "/api/chat",
            data={"message": "Please continue in Hindi"},
            content_type="application/json",
        )
        print("llm-success", response.status_code, response.json()["provider_status"])

    with patch(
        "MindCoZ_BackEnd.views.gemini_reply",
        side_effect=AIProviderError("provider timeout"),
    ):
        response = client_a.post(
            "/api/chat",
            data={"message": "Hello"},
            content_type="application/json",
        )
        print("llm-failure", response.status_code, response.json()["provider_status"])

    response = client_a.post(
        "/api/chat",
        data={"message": "I want to hurt myself"},
        content_type="application/json",
    )
    print("safety", response.status_code, response.json()["provider_status"])
finally:
    user_a.delete()
    user_b.delete()
