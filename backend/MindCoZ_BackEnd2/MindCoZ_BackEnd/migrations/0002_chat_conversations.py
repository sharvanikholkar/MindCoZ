from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


def attach_existing_messages(apps, schema_editor):
    ChatConversation = apps.get_model("MindCoZ_BackEnd", "ChatConversation")
    ChatMessage = apps.get_model("MindCoZ_BackEnd", "ChatMessage")
    database = schema_editor.connection.alias

    user_ids = (
        ChatMessage.objects.using(database)
        .order_by()
        .values_list("user_id", flat=True)
        .distinct()
    )
    for user_id in user_ids:
        messages = list(
            ChatMessage.objects.using(database)
            .filter(user_id=user_id)
            .order_by("id")
        )
        first_user_message = next(
            (message for message in messages if message.role == "user"),
            None,
        )
        title = (
            first_user_message.content[:100]
            if first_user_message
            else "Earlier conversation"
        )
        conversation = ChatConversation(
            user_id=user_id,
            title=title,
            created_at=messages[0].created_at,
            updated_at=messages[-1].created_at,
        )
        ChatConversation.objects.using(database).bulk_create([conversation])
        for message in messages:
            message.conversation_id = conversation.id
        ChatMessage.objects.using(database).bulk_update(messages, ["conversation"])


class Migration(migrations.Migration):

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ("MindCoZ_BackEnd", "0001_initial"),
    ]

    operations = [
        migrations.CreateModel(
            name="ChatConversation",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                ("title", models.CharField(default="New conversation", max_length=100)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "user",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="chat_conversations",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "ordering": ["-updated_at", "-id"],
            },
        ),
        migrations.AddField(
            model_name="chatmessage",
            name="conversation",
            field=models.ForeignKey(
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name="messages",
                to="MindCoZ_BackEnd.chatconversation",
            ),
        ),
        migrations.RunPython(attach_existing_messages, migrations.RunPython.noop),
        migrations.AlterField(
            model_name="chatmessage",
            name="conversation",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.CASCADE,
                related_name="messages",
                to="MindCoZ_BackEnd.chatconversation",
            ),
        ),
    ]
