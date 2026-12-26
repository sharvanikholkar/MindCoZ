from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("MindCoZ_BackEnd", "0002_sensorreading_source"),
    ]

    operations = [
        migrations.AddField(
            model_name="chatmessage",
            name="input_mode",
            field=models.CharField(
                choices=[("text", "Text"), ("voice", "Voice")],
                default="text",
                max_length=5,
            ),
        ),
    ]
