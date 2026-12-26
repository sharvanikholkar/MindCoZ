import uuid

from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        ("MindCoZ_BackEnd", "0007_moodlog_extraction_status"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="RobotCommand",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("command_id", models.UUIDField(default=uuid.uuid4, editable=False, unique=True)),
                ("text", models.TextField(blank=True, null=True)),
                ("expression", models.CharField(blank=True, choices=[("HAPPY", "Happy"), ("SAD", "Sad"), ("ANGRY", "Angry"), ("STRESSED", "Stressed"), ("NEUTRAL", "Neutral"), ("SURPRISED", "Surprised"), ("FEARFUL", "Fearful"), ("CONFUSED", "Confused"), ("CALM", "Calm"), ("EXCITED", "Excited")], max_length=9, null=True)),
                ("alert", models.BooleanField(default=False)),
                ("lang", models.CharField(choices=[("en", "English"), ("hi", "Hindi")], default="en", max_length=9)),
                ("state", models.CharField(choices=[("pending", "Pending"), ("delivered", "Delivered"), ("received", "Received")], default="pending", max_length=9)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("delivered_at", models.DateTimeField(blank=True, null=True)),
                ("received_at", models.DateTimeField(blank=True, null=True)),
                ("device", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="robot_commands", to="MindCoZ_BackEnd.robotdevice")),
                ("user", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="robot_commands", to=settings.AUTH_USER_MODEL)),
            ],
            options={
                "ordering": ["created_at", "id"],
            },
        ),
        migrations.AddIndex(
            model_name="robotcommand",
            index=models.Index(fields=["device", "state", "created_at", "id"], name="rc_device_state_created"),
        ),
        migrations.AddIndex(
            model_name="robotcommand",
            index=models.Index(fields=["device", "created_at", "id"], name="rc_device_created"),
        ),
        migrations.AddIndex(
            model_name="robotcommand",
            index=models.Index(fields=["user", "created_at", "id"], name="rc_user_created"),
        ),
        migrations.AddConstraint(
            model_name="robotcommand",
            constraint=models.CheckConstraint(condition=models.Q(("state__in", ["pending", "delivered", "received"])), name="robot_command_valid_state"),
        ),
        migrations.AddConstraint(
            model_name="robotcommand",
            constraint=models.CheckConstraint(condition=models.Q(models.Q(("received_at__isnull", False), ("state", "received")), models.Q(("state", "received"), _negated=True), _connector="OR"), name="robot_command_received_timestamp"),
        ),
    ]
