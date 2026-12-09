"""Views for social events and teams
VIEWS FOR collective FEATURES CHECK VIEWS FOR INDIVIDUAL FEATURES

"""

from datetime import timedelta

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .events import (
    add_invitees,
    cancel_event,
    event_payload,
    event_title,
    is_member,
    member_users,
    participant_of,
    resolve_invitees,
    visible_events,
)
from .models import (
    Activity,
    ActivityStatus,
    EventMessage,
    EventParticipant,
    Notification,
    NotificationKind,
    ParticipantStatus,
    SocialEvent,
    SportType,
    Team,
    TeamMember,
)
from .notifications import notify
from .views import copy_activity_for, friends_payload, user_payload

MAX_MESSAGE_LENGTH = 1000
MAX_REVIEW_LENGTH = 5000
THREAD_LIMIT = 200


def friend_ids_of(user):
    return {f["user"]["id"] for f in friends_payload(user)["friends"]}


#=======================TEAMS===========================================
def team_payload(team):
    members = sorted((m.user for m in team.members.all()), key=lambda u: u.username.lower())
    return {"id": team.id, "name": team.name, "members": [user_payload(u) for u in members]}


def teams_of(user):
    return Team.objects.filter(owner=user).prefetch_related("members__user")


class TeamInputSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=60)
    member_ids = serializers.ListField(child=serializers.IntegerField(), required=False)


def check_members(user, member_ids):

    unknown = set(member_ids) - friend_ids_of(user)
    if unknown:
        raise ValidationError({"member_ids": "Only your friends can be added to a team."})


def set_members(team, member_ids):
    team.members.exclude(user_id__in=member_ids).delete()
    existing = set(team.members.values_list("user_id", flat=True))
    TeamMember.objects.bulk_create(
        [TeamMember(team=team, user_id=uid) for uid in dict.fromkeys(member_ids) if uid not in existing]
    )


def ensure_unique_name(user, name, exclude_id=None):
    clash = Team.objects.filter(owner=user, name__iexact=name)
    if exclude_id is not None:
        clash = clash.exclude(pk=exclude_id)
    if clash.exists():
        raise ValidationError({"name": "You already have a team with this name."})


class TeamListView(APIView):
    """GET /api/teams/ : get user's teams. POST {"name", "member_ids"} : creates one"""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response([team_payload(t) for t in teams_of(request.user)])

    def post(self, request):
        data = TeamInputSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        name = data.validated_data["name"].strip()
        member_ids = data.validated_data.get("member_ids", [])
        if name == "":
            raise ValidationError({"name": "The name cannot be empty."})
        check_members(request.user, member_ids)
        ensure_unique_name(request.user, name)

        with transaction.atomic():
            team = Team.objects.create(owner=request.user, name=name)
            set_members(team, member_ids)
        return Response(team_payload(teams_of(request.user).get(pk=team.pk)), status=201)


class TeamDetailView(APIView):
    """PATCH {"name"?, "member_ids"?} : edit or delete a team. owner only."""

    permission_classes = [IsAuthenticated]

    def get_team(self, request, pk):
        return get_object_or_404(teams_of(request.user), pk=pk)

    def patch(self, request, pk):
        team = self.get_team(request, pk)
        data = TeamInputSerializer(data=request.data, partial=True)
        data.is_valid(raise_exception=True)

        with transaction.atomic():
            if "name" in data.validated_data:
                name = data.validated_data["name"].strip()
                if name == "":
                    raise ValidationError({"name": "The name cannot be empty."})
                ensure_unique_name(request.user, name, exclude_id=team.id)
                team.name = name
                team.save()
            if "member_ids" in data.validated_data:
                check_members(request.user, data.validated_data["member_ids"])
                set_members(team, data.validated_data["member_ids"])
        return Response(team_payload(teams_of(request.user).get(pk=team.pk)))

    def delete(self, request, pk):
        self.get_team(request, pk).delete()
        return Response(status=204)


#===========================EVENTS====================================

class EventInputSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=100)
    sport_type = serializers.ChoiceField(choices=SportType.choices)
    started_at = serializers.DateTimeField()
    duration_minutes = serializers.IntegerField(min_value=1)
    distance_km = serializers.DecimalField(max_digits=6, decimal_places=2, min_value=0, allow_null=True, required=False)
    location = serializers.CharField(max_length=120, allow_blank=True, required=False)
    notes = serializers.CharField(allow_blank=True, required=False)
    team_ids = serializers.ListField(child=serializers.IntegerField(), required=False)
    friend_ids = serializers.ListField(child=serializers.IntegerField(), required=False)


def get_visible_event(user, pk):
    event = visible_events(user).filter(pk=pk).first()
    if event is None:
        raise NotFound()
    return event


def get_member_event(user, pk):
    event = get_visible_event(user, pk)
    if not is_member(event, user):
        raise PermissionDenied("Accept the invitation to access this.")
    return event


def get_organized_event(user, pk):
    event = get_visible_event(user, pk)
    if event.organizer_id != user.id:
        raise PermissionDenied("Only the organizer can do this.")
    return event


def invitees_from(user, data):
    ids = resolve_invitees(user, data.get("team_ids", []), data.get("friend_ids", []), friend_ids_of(user))
    if ids is None:
        raise ValidationError({"team_ids": "Team not found."})
    return ids


class EventListView(APIView):
    """GET /api/events/ : user's events (organized or invited). POST : create one."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response([event_payload(e, request.user) for e in visible_events(request.user)])

    def post(self, request):
        data = EventInputSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        values = data.validated_data
        invitees = invitees_from(request.user, values)

        with transaction.atomic():
            activity = Activity.objects.create(
                user=request.user,
                status=ActivityStatus.PLANNED,
                sport_type=values["sport_type"],
                title=values["title"].strip(),
                started_at=values["started_at"],
                duration=timedelta(minutes=values["duration_minutes"]),
                distance_km=values.get("distance_km"),
                notes=values.get("notes", ""),
            )
            event = SocialEvent.objects.create(
                organizer=request.user, activity=activity, location=values.get("location", "").strip()
            )
            add_invitees(event, request.user, invitees)

        return Response(event_payload(visible_events(request.user).get(pk=event.pk), request.user), status=201)


class EventDetailView(APIView):
    """GET : detail. PATCH : modify event (organized). DELETE event (organized)."""

    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        return Response(event_payload(get_visible_event(request.user, pk), request.user))

    def patch(self, request, pk):
        event = get_organized_event(request.user, pk)
        data = EventInputSerializer(data=request.data, partial=True)
        data.is_valid(raise_exception=True)
        values = data.validated_data

        fields = {}
        if "title" in values:
            fields["title"] = values["title"].strip()
        for key in ("sport_type", "started_at", "distance_km", "notes"):
            if key in values:
                fields[key] = values[key]
        if "duration_minutes" in values:
            fields["duration"] = timedelta(minutes=values["duration_minutes"])

        with transaction.atomic():
            for key, value in fields.items():
                setattr(event.activity, key, value)
            event.activity.save()
            if "location" in values:
                event.location = values["location"].strip()
                event.save()

            if fields:
                Activity.objects.filter(shared_from=event.activity).update(**fields)

        title = event_title(event)
        for participant in event.participants.select_related("user"):
            if participant.status != ParticipantStatus.DECLINED:
                notify(participant.user, NotificationKind.EVENT_UPDATED, request.user, event=event, detail=title)

        return Response(event_payload(visible_events(request.user).get(pk=event.pk), request.user))

    def delete(self, request, pk):
        cancel_event(get_organized_event(request.user, pk), request.user)
        return Response(status=204)


class EventInviteView(APIView):
    """POST /api/events/<id>/invite/ {"team_ids", "friend_ids"} : invite friends (org)."""

    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        event = get_organized_event(request.user, pk)
        data = EventInputSerializer(data=request.data, partial=True)
        data.is_valid(raise_exception=True)
        invitees = invitees_from(request.user, data.validated_data)
        if not invitees:
            raise ValidationError({"friend_ids": "Choose at least one friend or team."})
        add_invitees(event, request.user, invitees)
        return Response(event_payload(visible_events(request.user).get(pk=event.pk), request.user))


class EventRespondView(APIView):
    """POST /api/events/<id>/respond/ {"status": "accepted" | "declined"} : answer to an invitation."""

    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        event = get_visible_event(request.user, pk)
        participant = participant_of(event, request.user)
        if participant is None:
            raise ValidationError({"status": "You are not invited to this event."})
        status = request.data.get("status")
        if status not in (ParticipantStatus.ACCEPTED, ParticipantStatus.DECLINED):
            raise ValidationError({"status": "Must be 'accepted' or 'declined'."})

        with transaction.atomic():
            if status == ParticipantStatus.ACCEPTED and participant.activity_id is None:

                participant.activity = copy_activity_for(request.user, event.activity, event.organizer)
            elif status == ParticipantStatus.DECLINED and participant.activity_id is not None:
                old_copy = participant.activity
                participant.activity = None
                participant.status = status
                participant.responded_at = timezone.now()
                participant.save()
                old_copy.delete()
            participant.status = status
            participant.responded_at = timezone.now()
            participant.save()


        Notification.objects.filter(
            user=request.user, event=event, kind=NotificationKind.EVENT_INVITE, read_at__isnull=True
        ).update(read_at=timezone.now())
        Notification.objects.filter(
            user=event.organizer,
            actor=request.user,
            event=event,
            kind__in=[NotificationKind.EVENT_ACCEPTED, NotificationKind.EVENT_DECLINED],
            read_at__isnull=True,
        ).delete()
        kind = NotificationKind.EVENT_ACCEPTED if status == ParticipantStatus.ACCEPTED else NotificationKind.EVENT_DECLINED
        notify(event.organizer, kind, request.user, event=event, detail=event_title(event))

        return Response(event_payload(visible_events(request.user).get(pk=event.pk), request.user))


class EventReviewView(APIView):
    """PUT /api/events/<id>/review/ {"text"} : summary shared with all participant"""

    permission_classes = [IsAuthenticated]

    def put(self, request, pk):
        event = get_organized_event(request.user, pk)
        text = str(request.data.get("text", "")).strip()
        if len(text) > MAX_REVIEW_LENGTH:
            raise ValidationError({"text": f"The review is too long (max {MAX_REVIEW_LENGTH} characters)."})
        if event.activity.started_at > timezone.now():
            raise ValidationError({"text": "You can write the review once the event has started."})

        changed = text != event.review
        event.review = text
        event.review_updated_at = timezone.now() if text else None
        event.save()

        if changed and text:
            for user in member_users(event):
                notify(user, NotificationKind.EVENT_REVIEW, request.user, event=event, detail=event_title(event))
        return Response(event_payload(visible_events(request.user).get(pk=event.pk), request.user))


class EventMessagesView(APIView):
    """GET /api/events/<id>/messages/ : see discussion channel. POST {"text"} : write in the channel. members only."""

    permission_classes = [IsAuthenticated]

    @staticmethod
    def message_payload(message, user):
        return {
            "id": message.id,
            "author": user_payload(message.author),
            "from_me": message.author_id == user.id,
            "text": message.text,
            "created_at": message.created_at,
        }

    def get(self, request, pk):
        event = get_member_event(request.user, pk)
        thread = event.messages.select_related("author").order_by("-created_at")[:THREAD_LIMIT]

        Notification.objects.filter(
            user=request.user, event=event, kind=NotificationKind.EVENT_MESSAGE, read_at__isnull=True
        ).update(read_at=timezone.now())
        return Response([self.message_payload(m, request.user) for m in reversed(list(thread))])

    def post(self, request, pk):
        event = get_member_event(request.user, pk)
        text = str(request.data.get("text", "")).strip()
        if text == "":
            raise ValidationError({"text": "The message cannot be empty."})
        if len(text) > MAX_MESSAGE_LENGTH:
            raise ValidationError({"text": f"The message is too long (max {MAX_MESSAGE_LENGTH} characters)."})

        message = EventMessage.objects.create(event=event, author=request.user, text=text)
        for user in member_users(event):
            notify(user, NotificationKind.EVENT_MESSAGE, request.user, event=event, detail=event_title(event))
        return Response(self.message_payload(message, request.user), status=201)
