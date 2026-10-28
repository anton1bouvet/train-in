"""Logic "metier" for social events
methods used in view_social.py

"""


from django.contrib.auth import get_user_model
from django.db.models import Q
from django.utils import timezone

from .models import (
    Activity,
    EventParticipant,
    NotificationKind,
    ParticipantStatus,
    SocialEvent,
    Team,
)
from .notifications import notify

#returns title event
def event_title(event):
    return event.activity.title or event.activity.get_sport_type_display()

#returns events the user can see (organizer or participant)
def visible_events(user):
    return (
        SocialEvent.objects.filter(Q(organizer=user) | Q(participants__user=user))
        .distinct()
        .select_related("organizer", "activity")
        .prefetch_related("participants__user")
        .order_by("activity__started_at")
    )

#returns the user corresponding to the participant
def participant_of(event, user):
    return next((p for p in event.participants.all() if p.user_id == user.id), None)

#determines if a user is a member of the event or not
def is_member(event, user):

    if event.organizer_id == user.id:
        return True
    participant = participant_of(event, user)
    return participant is not None and participant.status == ParticipantStatus.ACCEPTED

#returns a list containing the organizers and participants who accepted the invite
def member_users(event):
    users = [event.organizer]
    users += [p.user for p in event.participants.all() if p.status == ParticipantStatus.ACCEPTED]
    return users

#determines who can be invited to an event (friends,team members)
def resolve_invitees(user, team_ids, friend_ids, current_friend_ids):

    wanted = set(friend_ids)
    if team_ids:
        teams = Team.objects.filter(owner=user, id__in=team_ids).prefetch_related("members")
        found = {t.id for t in teams}
        if found != set(team_ids):
            return None
        for team in teams:
            wanted.update(m.user_id for m in team.members.all())
    wanted.discard(user.id)
    return wanted & set(current_friend_ids)

#add participant to an event
def add_invitees(event, organizer, user_ids):
    already = set(event.participants.values_list("user_id", flat=True))
    title = event_title(event)
    invited = []
    for user in get_user_model().objects.filter(id__in=set(user_ids) - already):
        EventParticipant.objects.create(event=event, user=user)
        notify(user, NotificationKind.EVENT_INVITE, organizer, event=event, detail=title)
        invited.append(user.username)
    return invited

#transforms a Django object SocialEvent into a python dictionary containing all the infos the frontend needs
def event_payload(event, user):
    activity = event.activity
    is_organizer = event.organizer_id == user.id
    me = participant_of(event, user)
    member = is_member(event, user)

    if is_organizer:
        my_activity = activity.id
    elif me and me.status == ParticipantStatus.ACCEPTED:
        my_activity = me.activity_id
    else:
        my_activity = None

    return {
        "id": event.id,
        "title": event_title(event),
        "sport_type": activity.sport_type,
        "sport_label": activity.get_sport_type_display(),
        "started_at": activity.started_at,
        "duration_minutes": round(activity.duration.total_seconds() / 60),
        "distance_km": float(activity.distance_km) if activity.distance_km is not None else None,
        "location": event.location,
        "notes": activity.notes,
        "organizer": {"id": event.organizer.id, "username": event.organizer.username},
        "is_organizer": is_organizer,
        "my_status": me.status if me else None,
        "participants": [
            {"user": {"id": p.user.id, "username": p.user.username}, "status": p.status}
            for p in event.participants.all()
        ],
        "activity": my_activity,
        "can_chat": member,
        "started": activity.started_at <= timezone.now(),
        "review": event.review if member else "",
        "review_updated_at": event.review_updated_at if member else None,
    }

#everything needed in order to cancel an event
def cancel_event(event, actor):
    title = event_title(event)
    for participant in event.participants.select_related("user"):
        if participant.status != ParticipantStatus.DECLINED:
            notify(participant.user, NotificationKind.EVENT_CANCELLED, actor, detail=title)
    Activity.objects.filter(shared_from=event.activity).delete()  # copies des participants
    event.activity.delete()  # supprime aussi l'événement, ses participants et son canal
