from django.utils.cache import patch_vary_headers


class PrivateApiNoStoreMiddleware:
    """Prevent CDNs/proxies/browsers from caching authenticated or private /api/ responses."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        is_private = (
            request.path.startswith("/api/")
            or bool(response.cookies)
            or bool(request.META.get("HTTP_AUTHORIZATION"))
            or bool(getattr(getattr(request, "user", None), "is_authenticated", False))
        )
        if is_private:
            if "Cache-Control" not in response:
                response["Cache-Control"] = "private, no-store"
            response.setdefault("Pragma", "no-cache")
            patch_vary_headers(response, ("Authorization", "Cookie", "Origin"))
        return response
