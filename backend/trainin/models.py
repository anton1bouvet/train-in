"""
models.py : Describes tables from our DB;

each class = a table and each attribute = column

(No SQL required as Django handles it with commands such as makemigrations and migrate)

Tables generated in this file:
    Profile -> user information
    Activity -> info on a seance(done or planned)
    Note -> Notes that can be added to the calandar

"""



"""TO ADD A MODEL FOLLOW PATTERN:

    1: if needed you add custom types (enums) => class nameOfType(models.TextChoices):)
    2: Define the model(the future db table) => class nameOfModel(model.Model) it inherits Model
      - Define each field (the future table columns) => see exemple below
    3: def __str__(self) => define how the object is displayed once converted in text
    4: Configure the model (sorting...) => class Meta (not required)
    
    THEN GO THE FILE SERIALIZER.PY
"""

from django.conf import settings
from django.db import models
from django.db.models.functions import Greatest, Least
from django.utils import timezone

#===========================USER PROFILE=========================="""
#@enum
class SportType(models.TextChoices):
    RUNNING = "running", "Running"
    CYCLING = "cycling", "Cycling"
    SWIMMING = "swimming", "Swimming"
    WALKING = "walking", "Walking"
    STRENGTH = "strength", "Strength training"
    OTHER = "other", "Other"

#@enum
class ActivityStatus(models.TextChoices):
    PLANNED = "planned", "Planned"
    DONE = "done", "Done"


class Gender(models.TextChoices):
    MALE = "M", "Homme"
    FEMALE = "F", "Femme"
    OTHER = "O", "Autre"

class Profile(models.Model):

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profile"
    )
    birth_date = models.DateField(null=True, blank=True)
    # gender = models.CharField(max_length=1, choices=Gender.choices, default=Gender.MALE)
    height_cm = models.PositiveSmallIntegerField(null=True, blank=True)
    weight_kg = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    main_sport = models.CharField(
        max_length=20, choices=SportType.choices, default=SportType.RUNNING
    )

    def __str__(self):
        return f"Profile of {self.user.username}"


#=================================ACTIVITY==========================
class Activity(models.Model):


    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="activities"
    )
    sport_type = models.CharField(max_length=20, choices=SportType.choices)
    status = models.CharField(
        max_length=10, choices=ActivityStatus.choices, default=ActivityStatus.DONE
    )
    title = models.CharField(max_length=100, blank=True)  # ex : "Morning run"
    started_at = models.DateTimeField()
    duration = models.DurationField()

    distance_km = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    avg_heart_rate = models.PositiveSmallIntegerField(null=True, blank=True)
    max_heart_rate = models.PositiveSmallIntegerField(null=True, blank=True)
    calories = models.PositiveIntegerField(null=True, blank=True)
    elevation_gain_m = models.PositiveIntegerField(null=True, blank=True)
    perceived_effort = models.PositiveSmallIntegerField(null=True, blank=True)
    notes = models.TextField(blank=True)

    # For a planned completed : a planned activity can be linked (not required).
    # OneToOne : a planned activity can only be completed by one completed activity
    # SET_NULL : If the planned activity is deleted the linked completed activity is not
    planned_activity = models.OneToOneField(
        "self",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="completed_by",
    )

    #Proposed by the student's coach
    proposed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="proposed_activities",
    )

    #Student shared activity
    shared_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="shared_activities",
    )
    shared_from = models.ForeignKey(
        "self",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="shares",
    )
   #configures the model
    class Meta:
        ordering = ["-started_at"]
        constraints = [
            #an activity may only be shared once to someone
            models.UniqueConstraint(
                fields=["user", "shared_from"],
                condition=models.Q(shared_from__isnull=False),
                name="unique_share_per_user",
            ),
        ]
        indexes = [

            models.Index(fields=["user", "status", "-started_at"], name="activity_user_status_date"),
        ]
        verbose_name_plural = "activities"

    #textual representation of the activities
    def __str__(self):
        return f"{self.sport_type} - {self.started_at:%Y-%m-%d} ({self.user.username})"

#============================POST IT calandar=========================
#@enum
class NoteColor(models.TextChoices):
    YELLOW = "yellow", "Yellow"
    PINK = "pink", "Pink"
    BLUE = "blue", "Blue"
    GREEN = "green", "Green"


class Note(models.Model):

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notes"
    )
    date = models.DateField()
    text = models.CharField(max_length=500)
    color = models.CharField(max_length=10, choices=NoteColor.choices, default=NoteColor.YELLOW)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["date", "created_at"]
        indexes = [models.Index(fields=["user", "date"], name="note_user_date")]

    def __str__(self):
        return f"{self.date} - {self.text[:30]} ({self.user.username})"

#============================Nutrition=========================
#@enum
class MealType(models.TextChoices):
    BREAKFAST = "breakfast", "Breakfast"
    LUNCH = "lunch", "Lunch"
    DINNER = "dinner", "Dinner"
    SNACK = "snack", "Snack"


class Meal(models.Model):


    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="meals"
    )
    date = models.DateField()
    meal_type = models.CharField(max_length=10, choices=MealType.choices)
    name = models.CharField(max_length=100)
    notes = models.TextField(blank=True)
    calories = models.PositiveIntegerField(null=True, blank=True)  # kcal
    protein_g = models.PositiveIntegerField(null=True, blank=True)
    carbs_g = models.PositiveIntegerField(null=True, blank=True)
    fat_g = models.PositiveIntegerField(null=True, blank=True)
    eaten = models.BooleanField(default=False)

    class Meta:
        ordering = ["date", "id"]
        indexes = [models.Index(fields=["user", "date"], name="meal_user_date")]

    def __str__(self):
        return f"{self.date} {self.meal_type} - {self.name} ({self.user.username})"

#============================COACH=========================
class CoachLink(models.Model):
    """Every student can declare itself a coach"""

    student = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="coach_link"
    )
    coach = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="student_links"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.student.username} -> coach {self.coach.username}"

#@enum
class CommentKind(models.TextChoices):
    COMMENT = "comment", "Comment"
    REVIEW = "review", "Session review"  #reserved to the coach


class ActivityComment(models.Model):
    """Comments or review left by the coach (discussion canal)"""

    activity = models.ForeignKey(Activity, on_delete=models.CASCADE, related_name="comments")
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="activity_comments"
    )
    kind = models.CharField(max_length=10, choices=CommentKind.choices, default=CommentKind.COMMENT)
    rating = models.PositiveSmallIntegerField(null=True, blank=True)
    text = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]

    def __str__(self):
        return f"{self.author.username} on activity {self.activity_id}: {self.text[:30]}"

#@enum
class FriendshipStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    ACCEPTED = "accepted", "Accepted"

#===========================FRIENDS=========================================
class Friendship(models.Model):

    from_user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="friend_requests_sent"
    )
    to_user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="friend_requests_received"
    )
    status = models.CharField(
        max_length=10, choices=FriendshipStatus.choices, default=FriendshipStatus.PENDING
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["from_user", "to_user"], name="unique_friend_request"),

            models.UniqueConstraint(
                Least("from_user", "to_user"),
                Greatest("from_user", "to_user"),
                name="unique_friendship_pair",
            ),

            models.CheckConstraint(
                condition=~models.Q(from_user=models.F("to_user")),
                name="no_self_friendship",
            ),
        ]

    def __str__(self):
        return f"{self.from_user.username} -> {self.to_user.username} ({self.status})"

#===========================MESSAGE=================================
class Message(models.Model):

    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="messages_sent"
    )
    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="messages_received"
    )
    text = models.CharField(max_length=1000)
    created_at = models.DateTimeField(auto_now_add=True)
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["created_at"]
        indexes = [models.Index(fields=["recipient", "read_at"], name="message_recipient_unread")]

    def __str__(self):
        return f"{self.sender.username} -> {self.recipient.username}: {self.text[:30]}"

#@enum
class NotificationKind(models.TextChoices):
    FRIEND_REQUEST = "friend_request", "Friend request"
    FRIEND_ACCEPTED = "friend_accepted", "Friend request accepted"
    MESSAGE = "message", "New message"
    SHARED_ACTIVITY = "shared_activity", "Activity shared"
    COMMENT = "comment", "Comment"
    REVIEW = "review", "Session review"
    PROPOSED_ACTIVITY = "proposed_activity", "Activity proposed by coach"
    COACH_ADDED = "coach_added", "Added as coach"
    EVENT_INVITE = "event_invite", "Event invitation"
    EVENT_ACCEPTED = "event_accepted", "Event invitation accepted"
    EVENT_DECLINED = "event_declined", "Event invitation declined"
    EVENT_MESSAGE = "event_message", "Event message"
    EVENT_REVIEW = "event_review", "Event review"
    EVENT_UPDATED = "event_updated", "Event updated"
    EVENT_CANCELLED = "event_cancelled", "Event cancelled"

#==================================NOTIFICATION===========================================
class Notification(models.Model):

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications"
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+"
    )
    kind = models.CharField(max_length=20, choices=NotificationKind.choices)

    activity = models.ForeignKey(
        Activity, null=True, blank=True, on_delete=models.CASCADE, related_name="notifications"
    )

    event = models.ForeignKey(
        "SocialEvent", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    detail = models.CharField(max_length=120, blank=True)
    count = models.PositiveIntegerField(default=1)
    created_at = models.DateTimeField(default=timezone.now)
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["user", "read_at"], name="notif_user_unread")]

    def __str__(self):
        return f"{self.kind} for {self.user.username} from {self.actor.username}"


#==================================TEAMS=================================
class Team(models.Model):

    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="teams")
    name = models.CharField(max_length=60)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(fields=["owner", "name"], name="unique_team_name_per_owner"),
        ]

    def __str__(self):
        return f"{self.name} ({self.owner.username})"


class TeamMember(models.Model):
    team = models.ForeignKey(Team, on_delete=models.CASCADE, related_name="members")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["team", "user"], name="unique_team_member"),
        ]

    def __str__(self):
        return f"{self.user.username} in {self.team.name}"

#===========================EVENTS==================================================
class SocialEvent(models.Model):
    """organized activity between friends"""

    organizer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="organized_events"
    )
    activity = models.OneToOneField(Activity, on_delete=models.CASCADE, related_name="social_event")
    location = models.CharField(max_length=120, blank=True)
    review = models.TextField(blank=True)  # bilan partagé, écrit par l'organisateur
    review_updated_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Event: {self.activity.title} ({self.organizer.username})"

#@enum
class ParticipantStatus(models.TextChoices):
    INVITED = "invited", "Invited"
    ACCEPTED = "accepted", "Accepted"
    DECLINED = "declined", "Declined"


class EventParticipant(models.Model):
    event = models.ForeignKey(SocialEvent, on_delete=models.CASCADE, related_name="participants")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="event_participations"
    )
    status = models.CharField(
        max_length=10, choices=ParticipantStatus.choices, default=ParticipantStatus.INVITED
    )
    # copy of the activity into the user's planning once it's been accepted
    activity = models.ForeignKey(
        Activity, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    invited_at = models.DateTimeField(auto_now_add=True)
    responded_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["invited_at", "id"]
        constraints = [
            models.UniqueConstraint(fields=["event", "user"], name="unique_event_participant"),
        ]

    def __str__(self):
        return f"{self.user.username} -> {self.event_id} ({self.status})"


class EventMessage(models.Model):
    """Event's message canal"""

    event = models.ForeignKey(SocialEvent, on_delete=models.CASCADE, related_name="messages")
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    text = models.CharField(max_length=1000)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]

    def __str__(self):
        return f"{self.author.username} in event {self.event_id}: {self.text[:30]}"
