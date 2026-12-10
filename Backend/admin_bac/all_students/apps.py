from django.apps import AppConfig


class AllStudentsConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "admin_bac.all_students"
    label = "all_students"
    verbose_name = "Admin - All Students"
