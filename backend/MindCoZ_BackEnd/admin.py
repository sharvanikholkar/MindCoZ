from django.contrib import admin
import hashlib
import secrets
from django.http import HttpResponse
from django.utils.html import escape

from .models import ChatMessage, RobotDevice, SafetyEvent, SensorReading


def generate_device_token():
    return secrets.token_urlsafe(32)


def hash_device_token(raw_token):
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


@admin.register(RobotDevice)
class RobotDeviceAdmin(admin.ModelAdmin):
    list_display = ("name", "user", "is_active", "last_seen", "created_at")
    list_filter = ("is_active", "created_at")
    search_fields = ("name", "user__username")
    readonly_fields = ("last_seen", "created_at")
    actions = ("rotate_device_tokens",)

    def save_model(self, request, obj, form, change):
        if not change:
            raw_token = generate_device_token()
            obj.token_hash = hash_device_token(raw_token)
            obj._one_time_device_token = raw_token
            super().save_model(request, obj, form, change)
        else:
            super().save_model(request, obj, form, change)

    def response_add(self, request, obj, post_url_continue=None):
        raw_token = getattr(obj, "_one_time_device_token", None)
        if raw_token:
            delattr(obj, "_one_time_device_token")
            return HttpResponse(
                "<html><body>"
                "<h1>Device created</h1>"
                "<p>The raw device token is shown once. Store it securely now.</p>"
                f"<code>{escape(raw_token)}</code>"
                "</body></html>"
            )
        return super().response_add(request, obj, post_url_continue)

    @admin.action(description="Rotate selected device token")
    def rotate_device_tokens(self, request, queryset):
        rotated = []
        for device in queryset:
            raw_token = generate_device_token()
            device.token_hash = hash_device_token(raw_token)
            device.save(update_fields=["token_hash"])
            rotated.append((device.name, raw_token))
        items = "".join(
            f"<li>{escape(name)}: <code>{escape(raw_token)}</code></li>"
            for name, raw_token in rotated
        )
        return HttpResponse(
            "<html><body>"
            "<h1>Device tokens rotated</h1>"
            "<p>Each raw token is shown once. Store it securely now.</p>"
            f"<ul>{items}</ul>"
            "</body></html>"
        )


admin.site.register(ChatMessage)
admin.site.register(SafetyEvent)
admin.site.register(SensorReading)
