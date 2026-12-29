"""Object-level ownership, AI credit/plan permissions, and atomic sliding-window throttles."""

import time
import uuid

from django.core.cache import cache
from rest_framework.permissions import BasePermission
from rest_framework.throttling import SimpleRateThrottle, UserRateThrottle

_SLIDING_WINDOW_LUA = """
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
local member = ARGV[4]
redis.call('ZREMRANGEBYSCORE', KEYS[1], 0, now - window)
local count = redis.call('ZCARD', KEYS[1])
if count >= limit then
  local oldest = redis.call('ZRANGE', KEYS[1], 0, 0, 'WITHSCORES')
  return {0, tonumber(oldest[2] or now)}
end
redis.call('ZADD', KEYS[1], now, member)
redis.call('EXPIRE', KEYS[1], math.ceil(window) + 1)
return {1, now}
"""


def _get_redis_conn():
    """Returns raw django-redis client when Redis is active, else None."""
    try:
        from django_redis import get_redis_connection

        return get_redis_connection("default")
    except Exception:
        return None


class AtomicSlidingWindowMixin:
    """Atomic Redis Lua ZSET sliding-window limiter with fail-open & LocMem fallback."""

    def allow_request(self, request, view):
        if self.rate is None:
            return True
        self.key = self.get_cache_key(request, view)
        if self.key is None:
            return True

        conn = _get_redis_conn()
        if conn is not None:
            now = time.time()
            try:
                res = conn.eval(
                    _SLIDING_WINDOW_LUA,
                    1,
                    f"rl:{self.key}",
                    now,
                    self.duration,
                    self.num_requests,
                    f"{now}:{uuid.uuid4().hex[:8]}",
                )
                allowed = int(res[0]) == 1
                if not allowed:
                    oldest_ts = float(res[1])
                    self._wait_seconds = max(1.0, self.duration - (now - oldest_ts))
                return allowed
            except Exception:
                return True

        try:
            return super().allow_request(request, view)
        except Exception:
            return True

    def wait(self):
        if hasattr(self, "_wait_seconds"):
            return self._wait_seconds
        return super().wait()


class IsOwnerOnly(BasePermission):
    """Strict IDOR protection: only the resource owner may access or modify it."""

    message = "You do not have permission to access this resource."

    def has_object_permission(self, request, view, obj) -> bool:
        return getattr(obj, "user_id", None) == getattr(request.user, "id", None)


class HasAICreditsOrProPlan(BasePermission):
    """Verifies active account + active PRO subscription (not expired) or remaining AI credits."""

    message = "Insufficient AI credits or expired Pro plan."

    def has_permission(self, request, view) -> bool:
        user = request.user
        return bool(user and user.is_authenticated and user.has_ai_access())


class AuthIPRateThrottle(AtomicSlidingWindowMixin, SimpleRateThrottle):
    """Brute-force protection on auth endpoints (10/minute per IP)."""

    scope = "auth_burst"

    def get_cache_key(self, request, view):
        return self.cache_format % {
            "scope": self.scope,
            "ident": self.get_ident(request),
        }


class AIMinuteThrottle(AtomicSlidingWindowMixin, UserRateThrottle):
    scope = "ai_eval_min"


class AIHourThrottle(AtomicSlidingWindowMixin, UserRateThrottle):
    scope = "ai_eval_hour"


class UploadMinuteThrottle(AtomicSlidingWindowMixin, UserRateThrottle):
    scope = "upload_min"


def increment_lockout_counter(key: str, timeout: int = 900) -> int:
    """Atomically initialize TTL and increment a failure counter; fails open if cache is down."""
    try:
        cache.add(key, 0, timeout=timeout)
        count = cache.incr(key)
        return int(count) if count is not None else 0
    except Exception:
        return 0


def verify_turnstile_if_required(request, failure_count: int, threshold: int = 3) -> bool:
    """Enforces Cloudflare Turnstile step-up verification when configured and failures >= threshold."""
    from django.conf import settings
    import requests as http_requests

    secret = getattr(settings, "TURNSTILE_SECRET_KEY", "")
    if not secret or failure_count < threshold:
        return True

    data = getattr(request, "data", None) or {}
    token = (
        (data.get("turnstile_token") if isinstance(data, dict) else None)
        or (data.get("cf_turnstile_response") if isinstance(data, dict) else None)
        or request.META.get("HTTP_CF_TURNSTILE_RESPONSE")
        or ""
    ).strip()
    if not token:
        return False

    try:
        resp = http_requests.post(
            "https://challenges.cloudflare.com/turnstile/v0/siteverify",
            data={"secret": secret, "response": token},
            timeout=5,
        )
        return bool(resp.ok and resp.json().get("success"))
    except Exception:
        return False
