"""logic "metier" for notification (display; create...)

Used in view.py

"""

from django.utils import timezone

from .models import Notification, NotificationKind

#creates a notification
def notify(user, kind, actor, activity=None, event=None, detail=""):
    if user.id == actor.id:
        return


    if kind in (NotificationKind.MESSAGE, NotificationKind.EVENT_MESSAGE):
        existing = Notification.objects.filter(
            user=user, actor=actor, kind=kind, event=event, read_at__isnull=True
        ).first()
        if existing:
            existing.count += 1
            existing.created_at = timezone.now()
            existing.save(update_fields=["count", "created_at"])
            return

    Notification.objects.create(
        user=user, actor=actor, kind=kind, activity=activity, event=event, detail=detail
    )

#generate displayed text
def notification_text(n):
    who = n.actor.username
    title = ""
    if n.activity:
        title = n.activity.title or n.activity.get_sport_type_display()

    texts = {
        NotificationKind.FRIEND_REQUEST: f"{who} sent you a friend request",
        NotificationKind.FRIEND_ACCEPTED: f"{who} accepted your friend request",
        NotificationKind.MESSAGE: (
            f"{who} sent you a message" if n.count == 1 else f"{who} sent you {n.count} messages"
        ),
        NotificationKind.SHARED_ACTIVITY: f'{who} shared "{title}" with you',
        NotificationKind.COMMENT: f'{who} commented on "{title}"',
        NotificationKind.REVIEW: f'{who} wrote a session review for "{title}"',
        NotificationKind.PROPOSED_ACTIVITY: f'{who} proposed "{title}" to you',
        NotificationKind.COACH_ADDED: f"{who} added you as their coach",
        NotificationKind.EVENT_INVITE: f'{who} invited you to "{n.detail}"',
        NotificationKind.EVENT_ACCEPTED: f'{who} accepted "{n.detail}"',
        NotificationKind.EVENT_DECLINED: f'{who} declined "{n.detail}"',
        NotificationKind.EVENT_MESSAGE: (
            f'{who} wrote in "{n.detail}"' if n.count == 1 else f'{who} wrote {n.count} messages in "{n.detail}"'
        ),
        NotificationKind.EVENT_REVIEW: f'{who} shared the review of "{n.detail}"',
        NotificationKind.EVENT_UPDATED: f'{who} updated "{n.detail}"',
        NotificationKind.EVENT_CANCELLED: f'{who} cancelled "{n.detail}"',
    }
    return texts[n.kind]

#transforms Django object into a python dictionary so it can be sent as a JSON to react
def notification_payload(n):
    return {
        "id": n.id,
        "kind": n.kind,
        "text": notification_text(n),
        "created_at": n.created_at,
        "read": n.read_at is not None,
        "actor": {"id": n.actor.id, "username": n.actor.username},
        "activity": n.activity_id,
        "event": n.event_id,
    }
