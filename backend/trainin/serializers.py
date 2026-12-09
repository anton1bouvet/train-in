"""
serializers.py: translator between our db and React(our front)

2 actions:
    Input: JSON from React => validation => python object
    Output: Python object => JSON to React

Validation rules are described in this file: If one rule is not respected => err 400

"""

"""AFTER CREATING YOUR NEW MODEL
   
  1) Add your model to the import  from .models.py
  2) Create your model serializer inheriting from serializers.ModelSerializer
  You can define the fields you want to expose from your model as well as personalized fields
  

"""


from datetime import timedelta
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ObjectDoesNotExist
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils import timezone
from django.utils.dateparse import parse_date
from rest_framework import serializers

from .models import Activity, ActivityComment, ActivityStatus, CommentKind, Meal, Note, Profile

class DurationMinutesField(serializers.Field):

    def to_representation(self, value):
        return round(value.total_seconds() / 60)

    def to_internal_value(self, data):
        try:
            minutes = int(data)
        except (TypeError, ValueError):
            raise serializers.ValidationError("Duration must be a number of minutes.")
        if minutes < 1:
            raise serializers.ValidationError("Duration must be at least 1 minute.")
        return timedelta(minutes=minutes)

#personalized field
class UserPlannedActivityField(serializers.PrimaryKeyRelatedField):
    """Id of a planned session"""
    def get_queryset(self):
        user = self.context["request"].user
        return Activity.objects.filter(user=user, status=ActivityStatus.PLANNED)

#===============================ACTIVITY SERIALIZER===============================
class ActivitySerializer(serializers.ModelSerializer):
    """Activity to JSON for our front + validation of received data  (creation / edit)."""

    sport_label = serializers.CharField(source="get_sport_type_display", read_only=True)
    duration_minutes = DurationMinutesField(source="duration")
    distance_km = serializers.DecimalField(
        max_digits=6, decimal_places=2, coerce_to_string=False,
        allow_null=True, required=False, min_value=0,
    )
    planned_activity = UserPlannedActivityField(allow_null=True, required=False)
    owner = serializers.CharField(source="user.username", read_only=True)
    proposed_by = serializers.CharField(source="proposed_by.username", read_only=True, allow_null=True)
    shared_by = serializers.CharField(source="shared_by.username", read_only=True, allow_null=True)
    completed_by = serializers.SerializerMethodField()

    class Meta:
        model = Activity
        fields = [
            "id",
            "sport_type",
            "sport_label",
            "status",
            "title",
            "started_at",
            "duration_minutes",
            "distance_km",
            "avg_heart_rate",
            "max_heart_rate",
            "calories",
            "elevation_gain_m",
            "perceived_effort",
            "notes",
            "planned_activity",
            "completed_by",
            "owner",
            "proposed_by",
            "shared_by",
        ]
        extra_kwargs = {
            "perceived_effort": {"min_value": 1, "max_value": 10},
        }

#============== validation and business rules ===========================
    def get_completed_by(self, activity):
        try:
            return activity.completed_by.id
        except ObjectDoesNotExist:
            return None

    def validate(self, attrs):
        status = attrs.get("status", getattr(self.instance, "status", ActivityStatus.DONE))
        planned = attrs.get("planned_activity", getattr(self.instance, "planned_activity", None))

        if planned is not None:
            if status != ActivityStatus.DONE:
                raise serializers.ValidationError(
                    {"planned_activity": "Only a completed activity can be linked to a planned one."}
                )
            already = Activity.objects.filter(planned_activity=planned)
            if self.instance is not None:
                already = already.exclude(pk=self.instance.pk)
            if already.exists():
                raise serializers.ValidationError(
                    {"planned_activity": "This planned session is already completed by another activity."}
                )


        if status == ActivityStatus.PLANNED:
            attrs["planned_activity"] = None
        return attrs


#================================NOTE SERIALIZER================================================
class NoteSerializer(serializers.ModelSerializer):
    """Post-it"""

    class Meta:
        model = Note
        fields = ["id", "date", "text", "color", "created_at"]
        read_only_fields = ["created_at"]

#================================MEAL SERIALIZER================================================
class MealSerializer(serializers.ModelSerializer):
    """planned meals"""

    meal_label = serializers.CharField(source="get_meal_type_display", read_only=True)

    class Meta:
        model = Meal
        fields = [
            "id", "date", "meal_type", "meal_label", "name", "notes",
            "calories", "protein_g", "carbs_g", "fat_g", "eaten",
        ]

#==================================Coach comments=======================================
class ActivityCommentSerializer(serializers.ModelSerializer):

    author = serializers.CharField(source="author.username", read_only=True)
    author_is_coach = serializers.SerializerMethodField()

    class Meta:
        model = ActivityComment
        fields = ["id", "activity", "author", "author_is_coach", "kind", "rating", "text", "created_at"]
        read_only_fields = ["activity", "created_at"]
        extra_kwargs = {"rating": {"min_value": 1, "max_value": 5}}

    def get_author_is_coach(self, comment):
        # an author who is not the activity owner is assumed to be the coach
        return comment.author_id != comment.activity.user_id

    def validate(self, attrs):
        activity = self.context["activity"]
        author = self.context["request"].user
        if attrs.get("kind") == CommentKind.REVIEW:
            if author.id == activity.user_id:
                raise serializers.ValidationError({"kind": "Only a coach can write a session review."})
        else:
            attrs["rating"] = None
        return attrs

#================================== Register ==================================

User = get_user_model()

#===============================PROFILE SERIALIZER===============================
class ProfileSerializer(serializers.ModelSerializer):
    """User profile: validations shared between registration and the profile page."""

    class Meta:
        model = Profile
        fields = ["birth_date", "height_cm", "weight_kg", "main_sport"]
        extra_kwargs = {
            # birth_date is mandatory: the 16-year minimum rule applies to everyone.
            # (partial=True on the /api/profile/ PATCH stays possible; allow_null=False
            # only forbids clearing the date once it has been set)
            "birth_date": {
                "required": True,
                "allow_null": False,
                "error_messages": {
                    "required": "Birth date is required.",
                    "null": "Birth date is required.",
                },
            },
        }

    def validate_birth_date(self, value):
        # None is already rejected by allow_null=False; here value is always a date
        if value > timezone.localdate():
            raise serializers.ValidationError("Birth date cannot be in the future.")
        age = timezone.localdate().year - value.year - (
            (timezone.localdate().month, timezone.localdate().day) < (value.month, value.day)
        )
        if age < 16:
            raise serializers.ValidationError("You must be at least 16 years old to register.")
        return value

    def validate_height_cm(self, value):
        if value is None:
            return value  # optional field: None is valid, nothing to compare
        if not (50 <= value <= 260):
            raise serializers.ValidationError("Height must be between 50 and 260 cm.")
        return value

    def validate_weight_kg(self, value):
        if value is None:
            return value  # optional field: None is valid, nothing to compare
        if not (20 <= value <= 500):
            raise serializers.ValidationError("Weight must be between 20 and 500 kg.")
        return value


class UserSerializer(serializers.ModelSerializer):
    password = serializers.CharField(
        write_only=True,
        required=True,
        style={'input_type': 'password'}
    )
    email = serializers.EmailField(required=True)

    class Meta:
        model = User
        fields = ["id", "username", "email", "password"]
        extra_kwargs = {
            "username": {"min_length": 3, "max_length": 30},
        }

    def validate_password(self, value):
        # UserAttributeSimilarityValidator compares the password against the
        # username/email: pass it a "candidate" user built from the form data,
        # otherwise it has nothing to compare against (the user does not exist yet).
        candidate = User(
            username=self.initial_data.get("username", ""),
            email=self.initial_data.get("email", ""),
        )
        try:
            validate_password(value, user=candidate)
        except DjangoValidationError as e:
            raise serializers.ValidationError(list(e.messages))
        return value

    def validate_username(self, value):
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError("This username is already taken.")
        if not value.isalnum():
            raise serializers.ValidationError("Username can only contain letters and numbers.")
        return value

    def validate_email(self, value):
        # Django's User model does not enforce email uniqueness: check it here,
        # otherwise two accounts could share the same address.
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("This email is already in use.")
        return value.lower()

    def create(self, validated_data):
        user = User.objects.create_user(
            username=validated_data["username"],
            email=validated_data["email"],
            password=validated_data["password"],
        )
        return user