from django.contrib import admin
from .models import ContactRequest


@admin.register(ContactRequest)
class ContactRequestAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "email", "created_at", "resolved")
    list_filter = ("resolved", "created_at")
    search_fields = ("=id", "name", "email")
    readonly_fields = ("name", "email", "message", "created_at")

    def has_add_permission(self, request):
        return False
