from rest_framework.permissions import BasePermission
from rest_framework.throttling import AnonRateThrottle, UserRateThrottle


class IsAdminStaff(BasePermission):
    """Allow access only to authenticated, active staff/admin users."""

    message = "Administrator privileges are required to access this resource."

    def has_permission(self, request, view):
        user = getattr(request, "user", None)
        return bool(user and user.is_authenticated and user.is_active and user.is_staff)


class AdminAuthThrottle(AnonRateThrottle):
    scope = "auth_burst"


class AdminMutationThrottle(UserRateThrottle):
    rate = "30/minute"
