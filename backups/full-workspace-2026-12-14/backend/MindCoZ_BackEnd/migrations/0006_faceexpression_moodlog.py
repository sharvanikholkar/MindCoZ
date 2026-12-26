from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        ("MindCoZ_BackEnd", "0005_sensorreading_user_robotdevice_sensorreading_device"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="FaceExpression",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("label", models.CharField(choices=[("HAPPY", "Happy"), ("SAD", "Sad"), ("ANGRY", "Angry"), ("STRESSED", "Stressed"), ("NEUTRAL", "Neutral"), ("SURPRISED", "Surprised"), ("FEARFUL", "Fearful"), ("CONFUSED", "Confused"), ("CALM", "Calm"), ("EXCITED", "Excited")], max_length=9)),
                ("confidence", models.FloatField()),
                ("source", models.CharField(choices=[("webcam", "Webcam"), ("esp32cam", "ESP32-CAM"), ("simulated", "Simulated")], max_length=9)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("user", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="face_expressions", to=settings.AUTH_USER_MODEL)),
            ],
            options={
                "ordering": ["-created_at", "-id"],
            },
        ),
        migrations.CreateModel(
            name="MoodLog",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("mood", models.CharField(choices=[("possible_distress", "Possible distress"), ("possible_positive_mood", "Possible positive mood"), ("mixed_or_neutral", "Mixed or neutral")], max_length=23)),
                ("topics", models.JSONField(default=list)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("user", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="mood_logs", to=settings.AUTH_USER_MODEL)),
            ],
            options={
                "ordering": ["-created_at", "-id"],
            },
        ),
    ]
