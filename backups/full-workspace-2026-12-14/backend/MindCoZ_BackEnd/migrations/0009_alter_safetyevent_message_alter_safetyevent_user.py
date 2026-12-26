from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        ("MindCoZ_BackEnd", "0008_robotcommand"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AlterField(
            model_name="safetyevent",
            name="message",
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="safety_events", to="MindCoZ_BackEnd.chatmessage"),
        ),
        migrations.AlterField(
            model_name="safetyevent",
            name="user",
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="safety_events", to=settings.AUTH_USER_MODEL),
        ),
        migrations.AddConstraint(
            model_name="safetyevent",
            constraint=models.UniqueConstraint(fields=("message",), name="unique_safety_event_per_chat_message"),
        ),
    ]
