"""Root URL configuration for Bandora IELTS Backend."""

from django.contrib import admin
from django.core.cache import cache
from django.db import connection
from django.http import JsonResponse
from django.urls import include, path


def health_check(_request):
    return JsonResponse({"status": "ok"})


def readiness_check(_request):
    db_ok = False
    cache_ok = False
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
        db_ok = True
    except Exception:
        db_ok = False

    try:
        cache.set("__ready_probe__", 1, timeout=10)
        cache_ok = cache.get("__ready_probe__") == 1
    except Exception:
        cache_ok = False

    overall_ok = db_ok and cache_ok
    return JsonResponse(
        {
            "status": "ready" if overall_ok else "degraded",
            "db": "ok" if db_ok else "error",
            "cache": "ok" if cache_ok else "degraded",
        },
        status=200 if db_ok else 503,
    )


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health_check, name="health-check"),
    path("api/ready/", readiness_check, name="readiness-check"),
    path("api/accounts/", include("accounts.urls")),
    path("api/exams/", include("exams.urls")),
    path("api/evaluations/", include("evaluations.urls")),
    path("api/tests/", include("tests_bank.urls")),
    path("api/admin-bac/", include("admin_bac.urls")),
    path("api/prime-hub/", include("prime_hub.urls")),
]
