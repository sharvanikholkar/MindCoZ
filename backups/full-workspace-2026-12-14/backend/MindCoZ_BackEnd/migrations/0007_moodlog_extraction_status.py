from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("MindCoZ_BackEnd", "0006_faceexpression_moodlog"),
    ]

    operations = [
        migrations.AddField(
            model_name="moodlog",
            name="extraction_status",
            field=models.CharField(
                choices=[("success", "Success"), ("failed", "Failed")],
                default="success",
                max_length=7,
            ),
        ),
    ]
