"""Shared Gemini API client factory for consistent timeouts and configuration."""

from django.conf import settings
from google import genai
from google.genai import types as genai_types

DEFAULT_GEMINI_TIMEOUT_MS = 25_000


def build_gemini_client(
    timeout_ms: int = DEFAULT_GEMINI_TIMEOUT_MS,
    client_cls=None,
) -> genai.Client:
    """Initializes a Google GenAI client using Django settings."""
    if not settings.GEMINI_API_KEY:
        raise RuntimeError("GEMINI_API_KEY is not configured.")
    cls = client_cls or genai.Client
    return cls(
        api_key=settings.GEMINI_API_KEY,
        http_options=genai_types.HttpOptions(timeout=timeout_ms),
    )
