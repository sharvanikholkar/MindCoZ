from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("MindCoZ_BackEnd", "0001_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="sensorreading",
            name="source",
            field=models.CharField(
                choices=[
                    ("unspecified", "Unspecified"),
                    ("simulated", "Simulated"),
                    ("physical", "Physical source, not hardware-verified"),
                ],
                default="unspecified",
                max_length=12,
            ),
        ),
    ]
