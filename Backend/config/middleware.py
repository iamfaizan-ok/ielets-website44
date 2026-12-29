class PrivateApiNoStoreMiddleware:
    """Prevent CDNs/proxies from caching authenticated or private /api/ responses."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        if request.path.startswith("/api/") and "Cache-Control" not in response:
            response["Cache-Control"] = "private, no-store"
        return response
