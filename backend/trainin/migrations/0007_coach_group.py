from django.db import migrations

COACH_GROUP = "Coach"


def create_coach_group(apps, schema_editor):
    Group = apps.get_model("auth", "Group")
    Group.objects.get_or_create(name=COACH_GROUP)


class Migration(migrations.Migration):

    dependencies = [
        ("trainin", "0006_coach"),
        ("auth", "0012_alter_user_first_name_max_length"),
    ]

    operations = [
        migrations.RunPython(create_coach_group, migrations.RunPython.noop),
    ]
