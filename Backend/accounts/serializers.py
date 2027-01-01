"""Serializers for user registration, login, password reset, profile, and activity logs."""

from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import AdmissionForm, UserActivityLog
from .services import validate_balanced_password

User = get_user_model()


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    confirm_password = serializers.CharField(write_only=True, required=False)
    username = serializers.CharField(required=False, allow_blank=True, max_length=150)

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "password",
            "confirm_password",
            "target_band",
        )
        read_only_fields = ("id",)

    def validate_email(self, value: str) -> str:
        normalized = value.strip().lower()
        domain = normalized.split("@")[-1] if "@" in normalized else ""
        if domain in {"gamil.com", "gmial.com", "gmal.com", "gnail.com", "gmail.con"}:
            raise serializers.ValidationError(
                "Did you mean @gmail.com? Please check your email spelling."
            )
        return normalized

    def validate_password(self, value: str) -> str:
        validate_balanced_password(value)
        return value

    def validate(self, attrs: dict) -> dict:
        confirm = attrs.pop("confirm_password", None)
        if confirm is not None and confirm != attrs.get("password"):
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})

        email = attrs.get("email", "")
        raw_username = (attrs.get("username") or "").strip()
        if not raw_username and email:
            base = email.split("@")[0][:120]
            candidate = base
            idx = 1
            while User.objects.filter(username=candidate).exists():
                candidate = f"{base}_{idx}"
                idx += 1
            attrs["username"] = candidate
        elif User.objects.filter(username=raw_username).exists():
            raise serializers.ValidationError({"username": "A user with that username already exists."})
        else:
            attrs["username"] = raw_username
        return attrs

    def create(self, validated_data: dict) -> User:
        password = validated_data.pop("password")
        user = User(**validated_data, is_approved=False)
        user.set_password(password)
        user.save()
        return user


class AdmissionFormSerializer(serializers.ModelSerializer):
    class Meta:
        model = AdmissionForm
        fields = (
            "submission_token",
            "full_name",
            "date_of_birth",
            "gender",
            "cnic_or_passport",
            "mobile_whatsapp",
            "email",
            "occupation",
            "current_address",
            "course",
            "preferred_shift",
            "preferred_class_timing",
            "admission_date",
            "study_destination",
            "purpose",
            "target_band",
            "parent_name",
            "parent_relationship",
            "parent_contact",
            "parent_occupation",
            "parent_address",
            "last_qualification",
            "school_college",
            "currently_studying_working",
            "ielts_pte_taken_before",
            "previous_test_type",
            "previous_score",
            "declaration_accepted",
            "student_signature",
            "declaration_date",
            "created_at",
        )
        read_only_fields = ("submission_token", "created_at")

    def validate_email(self, value: str) -> str:
        normalized = value.strip().lower()
        domain = normalized.split("@")[-1] if "@" in normalized else ""
        if domain in {"gamil.com", "gmial.com", "gmal.com", "gnail.com", "gmail.con"}:
            raise serializers.ValidationError(
                "Did you mean @gmail.com? Please check your email spelling."
            )
        return normalized

    def validate_declaration_accepted(self, value: bool) -> bool:
        if not value:
            raise serializers.ValidationError(
                "You must accept the student declaration before submitting."
            )
        return value

    def validate(self, attrs: dict) -> dict:
        taken_before = bool(attrs.get("ielts_pte_taken_before"))
        prev_type = (attrs.get("previous_test_type") or "").strip()
        prev_score = (attrs.get("previous_score") or "").strip()
        if taken_before:
            if prev_type not in {"IELTS", "PTE"}:
                raise serializers.ValidationError(
                    {"previous_test_type": "Please select IELTS or PTE."}
                )
            if not prev_score:
                raise serializers.ValidationError(
                    {"previous_score": "Please enter your previous score."}
                )
        else:
            attrs["previous_test_type"] = ""
            attrs["previous_score"] = ""
        return attrs


class UserProfileSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()
    role = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "full_name",
            "role",
            "plan_tier",
            "ai_credits",
            "target_band",
            "is_verified",
            "student_code",
            "date_joined",
        )
        read_only_fields = (
            "id",
            "username",
            "email",
            "full_name",
            "role",
            "plan_tier",
            "ai_credits",
            "is_verified",
            "student_code",
            "date_joined",
        )

    def get_full_name(self, obj: User) -> str:
        full = f"{obj.first_name} {obj.last_name}".strip()
        return full or obj.username or obj.email

    def get_role(self, obj: User) -> str:
        return "admin" if (obj.is_staff or obj.is_superuser) else "student"


class UserActivityLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserActivityLog
        fields = ("id", "action", "ip_address", "metadata", "created_at")
