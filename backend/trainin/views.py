"""Links HTTP requests and your db dataset"""
"""VIEWS FOR INDIVIDUAL FONCTIONALITIES CHECK VIEWS_SOCIAL FOR COLLECTIVE FEATURES"""
"""REACTS sends a request => views decides what to do with it"""
from collections import defaultdict

from django.db import IntegrityError, transaction

from django.contrib.auth import get_user_model
from django.db.models import Q
from django.utils import timezone
from django.utils.dateparse import parse_date
from rest_framework import status
from rest_framework.generics import (
    DestroyAPIView,
    ListAPIView,
    ListCreateAPIView,
    RetrieveUpdateDestroyAPIView,
    get_object_or_404,
)
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import (
    Profile,
    Activity,
    ActivityComment,
    ActivityStatus,
    CoachLink,
    Friendship,
    FriendshipStatus,
    Meal,
    Message,
    Note,
    Notification,
    NotificationKind,
    SocialEvent,
)
from .events import cancel_event
from .notifications import notification_payload, notify
from .permissions import IsCoach, is_coach
from .serializers import ActivityCommentSerializer, ActivitySerializer, MealSerializer, NoteSerializer, ProfileSerializer, UserSerializer
from .stats import PERIODS, performance_stats
from .throttles import RegisterThrottle, TokenThrottle


def user_activities(user):
    """All user's activities"""
    return Activity.objects.filter(user=user).select_related(
        "completed_by", "planned_activity", "user", "proposed_by", "shared_by"
    )


def visible_activities(user):
    """activities a user can see : his + student's (if coach)."""
    visible = Q(user=user)
    if is_coach(user):
        visible |= Q(user__coach_link__coach=user)
    return Activity.objects.filter(visible).select_related(
        "completed_by", "planned_activity", "user", "proposed_by"
    )


def filter_by_date_range(queryset, request):
    for param, lookup in (("start", "date__gte"), ("end", "date__lte")):
        value = request.query_params.get(param)
        if value:
            parsed = parse_date(value)
            if parsed is None:
                raise ValidationError({param: "Use the format YYYY-MM-DD."})
            queryset = queryset.filter(**{lookup: parsed})
    return queryset

#========================Activity===================================================
class LatestActivityView(APIView):
    """GET /api/activities/latest/ : last activity completed"""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        activity = user_activities(request.user).filter(status=ActivityStatus.DONE).first()
        if activity is None:
            return Response(status=204)
        return Response(ActivitySerializer(activity, context={"request": request}).data)


class ActivityListView(ListCreateAPIView):
    """GET /api/activities/ : gets completed activities  POST : creates an activity (planned or completed)."""

    permission_classes = [IsAuthenticated]
    serializer_class = ActivitySerializer

    def get_queryset(self):
        return user_activities(self.request.user).filter(status=ActivityStatus.DONE)

    def perform_create(self, serializer):

        serializer.save(user=self.request.user)


class PlannedActivityListView(ListAPIView):
    """GET /api/activities/planned/ : all user's planned activities ."""

    permission_classes = [IsAuthenticated]
    serializer_class = ActivitySerializer

    def get_queryset(self):
        return user_activities(self.request.user).filter(
            status=ActivityStatus.PLANNED
        ).order_by("started_at")


class ActivityDetailView(RetrieveUpdateDestroyAPIView):
    """GET / PATCH / DELETE /api/activities/<id>/ : consult,edit or delete an activity """

    permission_classes = [IsAuthenticated]
    serializer_class = ActivitySerializer

    def get_queryset(self):
        return user_activities(self.request.user)

    def perform_destroy(self, instance):
        # if event then delete activity => notifies all participants
        event = SocialEvent.objects.filter(activity=instance).first()
        if event is not None:
            cancel_event(event, self.request.user)
        else:
            instance.delete()


class ActivityReviewView(APIView):
    """GET /api/activities/<id>/review/ : get an activity summary.

    two field answer { planned, done } (one can be null).
    """

    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        activity = get_object_or_404(visible_activities(request.user), pk=pk)

        if activity.status == ActivityStatus.PLANNED:
            planned = activity
            done = getattr(activity, "completed_by", None)
        else:
            done = activity
            planned = activity.planned_activity

        ctx = {"request": request}
        return Response({
            "planned": ActivitySerializer(planned, context=ctx).data if planned else None,
            "done": ActivitySerializer(done, context=ctx).data if done else None,
            "is_owner": activity.user_id == request.user.id,
        })

#===============================PERFORMANCE VIEW========================================
class PerformanceView(APIView):
    """GET /api/performance/?period=week|month|year : calculated stats for selected period."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        period = request.query_params.get("period", "week")
        if period not in PERIODS:
            return Response({"period": [f"Must be one of: {', '.join(PERIODS)}."]}, status=400)
        return Response(performance_stats(request.user, period))

#=============================NOTE VIEW============================================
class NoteListView(ListCreateAPIView):
    """GET /api/notes/?start=YYYY-MM-DD&end=YYYY-MM-DD : post-it within selected timeframe. POST : creates a note."""

    permission_classes = [IsAuthenticated]
    serializer_class = NoteSerializer

    def get_queryset(self):
        return filter_by_date_range(Note.objects.filter(user=self.request.user), self.request)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class NoteDetailView(RetrieveUpdateDestroyAPIView):
    """GET / PATCH / DELETE /api/notes/<id>/ : consult,edit or delete a note"""

    permission_classes = [IsAuthenticated]
    serializer_class = NoteSerializer

    def get_queryset(self):
        return Note.objects.filter(user=self.request.user)

#=======================================MEALS VIEW=====================================================
class MealListView(ListCreateAPIView):
    """GET /api/meals/?start=YYYY-MM-DD&end=YYYY-MM-DD : meals for selected timeframe. POST : creates a meal."""

    permission_classes = [IsAuthenticated]
    serializer_class = MealSerializer

    def get_queryset(self):
        return filter_by_date_range(Meal.objects.filter(user=self.request.user), self.request)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class MealDetailView(RetrieveUpdateDestroyAPIView):
    """GET / PATCH / DELETE /api/meals/<id>/ : edit,consult,delete a meal"""

    permission_classes = [IsAuthenticated]
    serializer_class = MealSerializer

    def get_queryset(self):
        return Meal.objects.filter(user=self.request.user)


#====================================COACH=================================================

User = get_user_model()

#student's coach
def coach_payload(user):
    link = CoachLink.objects.filter(student=user).select_related("coach").first()
    if link is None or not is_coach(link.coach):
        return {"coach": None}
    return {"coach": {"id": link.coach.id, "username": link.coach.username}}


class MeView(APIView):
    """GET /api/me/ : => name of connected user and weather he is a coach or not"""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response({"username": request.user.username, "is_coach": is_coach(request.user)})

#Coach management (student side)
class CoachView(APIView):
    """student and his coach : GET (name of coach), PUT {"select one by his username"} , DELETE (delete link)."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(coach_payload(request.user))

    def put(self, request):
        username = str(request.data.get("username", "")).strip()
        coach = User.objects.filter(username__iexact=username).first() if username else None

        if coach is None or not is_coach(coach):
            raise ValidationError({"username": "No coach found with this username."})
        if coach.id == request.user.id:
            raise ValidationError({"username": "You cannot be your own coach."})
        previous = CoachLink.objects.filter(student=request.user).first()
        CoachLink.objects.update_or_create(student=request.user, defaults={"coach": coach})
        if previous is None or previous.coach_id != coach.id:
            notify(coach, NotificationKind.COACH_ADDED, request.user)
        return Response(coach_payload(request.user))

    def delete(self, request):
        CoachLink.objects.filter(student=request.user).delete()
        return Response(coach_payload(request.user))

#Coach feedbacks
class CoachFeedbackView(APIView):
    """GET /api/coach/feedback/ : last comments/ reviews from the student's coach."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        link = CoachLink.objects.filter(student=request.user).first()
        if link is None:
            return Response([])
        comments = (
            ActivityComment.objects.filter(activity__user=request.user, author=link.coach)
            .select_related("activity", "author")
            .order_by("-created_at")[:5]
        )
        return Response([
            {
                **ActivityCommentSerializer(c, context={"request": request}).data,
                "activity_title": c.activity.title or c.activity.get_sport_type_display(),
            }
            for c in comments
        ])

#Coach side
class StudentListView(APIView):
    """GET /api/coach/students/ : coach's students"""

    permission_classes = [IsAuthenticated, IsCoach]

    def get(self, request):
        links = CoachLink.objects.filter(coach=request.user).select_related("student")
        students = []
        for link in links:
            activities = Activity.objects.filter(user=link.student)
            last = activities.filter(status=ActivityStatus.DONE).first()
            upcoming = activities.filter(
                status=ActivityStatus.PLANNED,
                started_at__gte=timezone.now(),
                completed_by__isnull=True,
            ).count()
            students.append({
                "id": link.student.id,
                "username": link.student.username,
                "last_activity": {
                    "id": last.id,
                    "title": last.title or last.get_sport_type_display(),
                    "started_at": last.started_at,
                } if last else None,
                "upcoming_planned": upcoming,
            })
        return Response(students)

#coach side
class StudentActivitiesView(ListCreateAPIView):
    """GET : lists a student's activities. POST : Propose an activity to a student (planned). For coach only"""

    permission_classes = [IsAuthenticated, IsCoach]
    serializer_class = ActivitySerializer

    def get_student(self):
        # 404 si ce n'est pas un de MES élèves : un coach ne voit que ses élèves
        return get_object_or_404(User, pk=self.kwargs["student_id"], coach_link__coach=self.request.user)

    def get_queryset(self):
        return user_activities(self.get_student())

    def perform_create(self, serializer):
        student = self.get_student()
        activity = serializer.save(
            user=student,
            proposed_by=self.request.user,
            status=ActivityStatus.PLANNED,
            planned_activity=None,
        )
        notify(student, NotificationKind.PROPOSED_ACTIVITY, self.request.user, activity=activity)


class ActivityCommentListView(ListCreateAPIView):
    """GET / POST /api/activities/<id>/comments/ : comments on an activity(owner or his coach)."""

    permission_classes = [IsAuthenticated]
    serializer_class = ActivityCommentSerializer

    def get_activity(self):
        return get_object_or_404(visible_activities(self.request.user), pk=self.kwargs["pk"])

    def get_queryset(self):
        return self.get_activity().comments.select_related("author", "activity")

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["activity"] = self.get_activity()
        return context

    def perform_create(self, serializer):
        activity = self.get_activity()
        comment = serializer.save(activity=activity, author=self.request.user)

        #Notification to student if coach commented or coach if one of his student commented.
        if self.request.user.id == activity.user_id:
            link = CoachLink.objects.filter(student=activity.user).select_related("coach").first()
            recipient = link.coach if link and is_coach(link.coach) else None
        else:
            recipient = activity.user
        if recipient is not None:
            kind = NotificationKind.REVIEW if comment.kind == "review" else NotificationKind.COMMENT
            notify(recipient, kind, self.request.user, activity=activity)


class CommentDetailView(DestroyAPIView):
    """DELETE /api/comments/<id>/ : delete user's comment."""

    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return ActivityComment.objects.filter(author=self.request.user)


#==============================FRIENDS============================================================
def user_payload(user):
    return {"id": user.id, "username": user.username}


def friends_payload(user):
    """Everything displayed in friend's page : friends,requests"""
    relations = Friendship.objects.filter(
        Q(from_user=user) | Q(to_user=user)
    ).select_related("from_user", "to_user").order_by("created_at")

    friends, incoming, outgoing = [], [], []
    for r in relations:
        other = r.to_user if r.from_user_id == user.id else r.from_user
        item = {"id": r.id, "user": user_payload(other)}
        if r.status == FriendshipStatus.ACCEPTED:
            friends.append(item)
        elif r.to_user_id == user.id:
            incoming.append(item)
        else:
            outgoing.append(item)

    friends.sort(key=lambda f: f["user"]["username"].lower())
    return {"friends": friends, "incoming": incoming, "outgoing": outgoing}


class FriendsView(APIView):
    """GET /api/friends/ : friends and requests. POST {"username"} : sends a friendship request."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(friends_payload(request.user))

    def post(self, request):
        username = str(request.data.get("username", "")).strip()
        target = User.objects.filter(username__iexact=username).first() if username else None
        if target is None:
            raise ValidationError({"username": "No user found with this username."})
        if target.id == request.user.id:
            raise ValidationError({"username": "You cannot add yourself."})

        existing = Friendship.objects.filter(
            Q(from_user=request.user, to_user=target) | Q(from_user=target, to_user=request.user)
        ).first()

        if existing is None:
            try:
                with transaction.atomic():
                    Friendship.objects.create(from_user=request.user, to_user=target)
            except IntegrityError:

                raise ValidationError({"username": "A request already exists with this user."})
            notify(target, NotificationKind.FRIEND_REQUEST, request.user)
        elif existing.status == FriendshipStatus.ACCEPTED:
            raise ValidationError({"username": "You are already friends."})
        elif existing.from_user_id == request.user.id:
            raise ValidationError({"username": "Request already sent."})
        else:
            existing.status = FriendshipStatus.ACCEPTED
            existing.save()
            Notification.objects.filter(user=request.user, actor=target, kind=NotificationKind.FRIEND_REQUEST).delete()
            notify(target, NotificationKind.FRIEND_ACCEPTED, request.user)

        return Response(friends_payload(request.user), status=201)


class FriendAcceptView(APIView):
    """POST /api/friends/<id>/accept/ : accept a request."""

    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        friendship = get_object_or_404(
            Friendship, pk=pk, to_user=request.user, status=FriendshipStatus.PENDING
        )
        friendship.status = FriendshipStatus.ACCEPTED
        friendship.save()

        Notification.objects.filter(
            user=request.user, actor=friendship.from_user, kind=NotificationKind.FRIEND_REQUEST
        ).delete()
        notify(friendship.from_user, NotificationKind.FRIEND_ACCEPTED, request.user)
        return Response(friends_payload(request.user))


class FriendDetailView(APIView):
    """DELETE /api/friends/<id>/ : delete a friend, refuse a request or cancel a sent request."""

    permission_classes = [IsAuthenticated]

    def delete(self, request, pk):
        friendship = get_object_or_404(
            Friendship.objects.filter(Q(from_user=request.user) | Q(to_user=request.user)), pk=pk
        )

        Notification.objects.filter(
            user=friendship.to_user, actor=friendship.from_user, kind=NotificationKind.FRIEND_REQUEST
        ).delete()
        friendship.delete()
        return Response(friends_payload(request.user))


#=========================================MESSAGE===========================================
MAX_MESSAGE_LENGTH = 1000
THREAD_LIMIT = 200

#verifies relation
def are_friends(a, b):
    return Friendship.objects.filter(status=FriendshipStatus.ACCEPTED).filter(
        Q(from_user=a, to_user=b) | Q(from_user=b, to_user=a)
    ).exists()

#message to adapted API data
def message_payload(message, user):
    return {
        "id": message.id,
        "from_me": message.sender_id == user.id,
        "text": message.text,
        "created_at": message.created_at,
    }


class ConversationListView(APIView):
    """GET /api/messages/ : conversation list"""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        friends = [f["user"] for f in friends_payload(user)["friends"]]

        last = {}
        unread = defaultdict(int)
        for m in Message.objects.filter(Q(sender=user) | Q(recipient=user)).order_by("-created_at"):
            other_id = m.recipient_id if m.sender_id == user.id else m.sender_id
            last.setdefault(other_id, m)
            if m.recipient_id == user.id and m.read_at is None:
                unread[other_id] += 1

        rows = []
        for friend in friends:
            m = last.get(friend["id"])
            rows.append({
                "user": friend,
                "last_message": message_payload(m, user) if m else None,
                "unread": unread[friend["id"]],
            })

        rows.sort(key=lambda r: (r["last_message"] is None, -(r["last_message"]["created_at"].timestamp() if r["last_message"] else 0), r["user"]["username"].lower()))
        return Response(rows)


class ThreadView(APIView):
    """GET /api/messages/<user_id>/ : see a conversation. POST {"text"} : write a message."""

    permission_classes = [IsAuthenticated]

    def get_friend(self, request, user_id):
        friend = User.objects.filter(pk=user_id).first()
        if friend is None or not are_friends(request.user, friend):
            raise NotFound()
        return friend

    def get(self, request, user_id):
        friend = self.get_friend(request, user_id)
        thread = Message.objects.filter(
            Q(sender=request.user, recipient=friend) | Q(sender=friend, recipient=request.user)
        ).order_by("-created_at")[:THREAD_LIMIT]

        Message.objects.filter(sender=friend, recipient=request.user, read_at__isnull=True).update(
            read_at=timezone.now()
        )
        Notification.objects.filter(
            user=request.user, actor=friend, kind=NotificationKind.MESSAGE, read_at__isnull=True
        ).update(read_at=timezone.now())
        return Response([message_payload(m, request.user) for m in reversed(list(thread))])

    def post(self, request, user_id):
        friend = self.get_friend(request, user_id)
        text = str(request.data.get("text", "")).strip()
        if text == "":
            raise ValidationError({"text": "The message cannot be empty."})
        if len(text) > MAX_MESSAGE_LENGTH:
            raise ValidationError({"text": f"The message is too long (max {MAX_MESSAGE_LENGTH} characters)."})
        message = Message.objects.create(sender=request.user, recipient=friend, text=text)
        notify(friend, NotificationKind.MESSAGE, request.user)
        return Response(message_payload(message, request.user), status=201)


#=================================SHARED ACTIVITIES====================================

def copy_activity_for(friend, activity, sharer):
    """if shared; creation of the shared activity in our friend's activity list.

    copy activity's description (sport, titre, date, durée, distance, dénivelé).
    not personnal data.

    We keep a reference to the original owner
    """
    return Activity.objects.create(
        user=friend,
        status=activity.status,
        sport_type=activity.sport_type,
        title=activity.title,
        started_at=activity.started_at,
        duration=activity.duration,
        distance_km=activity.distance_km,
        elevation_gain_m=activity.elevation_gain_m,
        notes=activity.notes if activity.status == ActivityStatus.PLANNED else "",
        shared_by=sharer,
        shared_from=activity,
    )


class ActivityShareView(APIView):
    """GET : with whom this session is already shared with. POST {"friend_ids": [...]} : share the activity .

    Only for the activity owner and only between friends.

    """

    permission_classes = [IsAuthenticated]

    def get_activity(self, request, pk):
        return get_object_or_404(Activity.objects.filter(user=request.user), pk=pk)

    def get(self, request, pk):
        activity = self.get_activity(request, pk)
        shares = Activity.objects.filter(shared_from=activity).select_related("user")
        return Response({"shared_with": [user_payload(s.user) for s in shares]})

    def post(self, request, pk):
        activity = self.get_activity(request, pk)

        raw_ids = request.data.get("friend_ids")
        if not isinstance(raw_ids, list) or len(raw_ids) == 0:
            raise ValidationError({"friend_ids": "Choose at least one friend."})
        try:
            requested = list(dict.fromkeys(int(i) for i in raw_ids))
        except (TypeError, ValueError):
            raise ValidationError({"friend_ids": "Invalid friend id."})

        friends = {f["user"]["id"]: f["user"] for f in friends_payload(request.user)["friends"]}
        already = set(Activity.objects.filter(shared_from=activity).values_list("user_id", flat=True))

        shared, skipped = [], []
        for friend_id in requested:
            if friend_id not in friends:
                skipped.append({"id": friend_id, "reason": "Not your friend."})
            elif friend_id in already:
                skipped.append({"id": friend_id, "reason": "Already shared."})
            else:
                try:
                    friend_user = User.objects.get(pk=friend_id)
                    with transaction.atomic():
                        copy = copy_activity_for(friend_user, activity, request.user)
                    notify(friend_user, NotificationKind.SHARED_ACTIVITY, request.user, activity=copy)
                    shared.append(friends[friend_id]["username"])
                except IntegrityError:
                    skipped.append({"id": friend_id, "reason": "Already shared."})

        return Response({"shared": shared, "skipped": skipped}, status=201 if shared else 200)


#---------------------------NOTIFICATIONS==========================================

NOTIFICATIONS_LIMIT = 30


def notifications_payload(user):
    unread = Notification.objects.filter(user=user, read_at__isnull=True).count()
    items = Notification.objects.filter(user=user).select_related("actor", "activity")[:NOTIFICATIONS_LIMIT]
    return {"unread": unread, "items": [notification_payload(n) for n in items]}


class NotificationListView(APIView):
    """GET /api/notifications/ : amount of unread notifications, and last notifs"""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(notifications_payload(request.user))


class NotificationReadView(APIView):
    """POST /api/notifications/read/ : mark as read {"ids": [...]}, or all if no "ids" """

    permission_classes = [IsAuthenticated]

    def post(self, request):
        unread = Notification.objects.filter(user=request.user, read_at__isnull=True)
        ids = request.data.get("ids")
        if ids is not None:
            if not isinstance(ids, list) or not all(isinstance(i, int) for i in ids):
                raise ValidationError({"ids": "Must be a list of integers."})
            unread = unread.filter(id__in=ids)
        unread.update(read_at=timezone.now())
        return Response(notifications_payload(request.user))

#========== Register View ==========

class ThrottledTokenObtainPairView(TokenObtainPairView):
    """POST /api/token/ : connexion JWT, throttlée pour borner le brute-force
    de mots de passe (voir trainin/throttles.py)."""

    throttle_classes = [TokenThrottle]


def validated_registration_serializers(data):
    """Construit et valide les deux serializers de l'inscription (compte + profil).
    Utilisé par RegisterValidateView (vérification seule) et RegisterView (création),
    qui doivent appliquer EXACTEMENT les mêmes règles."""
    user_serializer = UserSerializer(data=data)
    user_serializer.is_valid(raise_exception=True)
    profile_serializer = ProfileSerializer(data=data)
    profile_serializer.is_valid(raise_exception=True)
    return user_serializer, profile_serializer


class RegisterValidateView(APIView):
    """POST /api/register/validate/ : vérifie les infos de l'étape 1 (username, email,
    password, date de naissance) SANS rien créer, pour que le frontend puisse
    signaler « username déjà pris » dès la fin de l'étape 1 plutôt qu'à la soumission finale.
    Renvoie 200 si tout est bon, 400 avec les erreurs champ par champ sinon.
    NB : le register final revalide tout (l'endpoint ne remplace pas la validation)."""
    # Endpoint public qui répond « username/email déjà pris » : throttlé pour
    # rendre l'énumération de comptes coûteuse (voir trainin/throttles.py).
    throttle_classes = [RegisterThrottle]

    def post(self, request):
        validated_registration_serializers(request.data)
        return Response({"valid": True})

class RegisterView(APIView):
    # Endpoint public de création de compte : même budget que la validation
    # ci-dessus (anti création en masse, voir trainin/throttles.py).
    throttle_classes = [RegisterThrottle]

    def post(self, request):
        # 1. Valider TOUTES les données avant d'écrire quoi que ce soit en base :
        #    sinon un profil invalide laisserait un utilisateur orphelin sans profil,
        #    et une nouvelle tentative échouerait sur "nom d'utilisateur déjà pris".
        user_serializer, profile_serializer = validated_registration_serializers(request.data)

        # 2. Création utilisateur + profil dans une seule transaction (atomicité garantie
        #    même si un signal ou une contrainte base de données échoue entre les deux)
        with transaction.atomic():
            user = user_serializer.save()
            profile = profile_serializer.save(user=user)

        # 3. Génération du token JWT
        refresh = RefreshToken.for_user(user)

        # 4. Retour de la réponse
        return Response({
            "message": "Account created successfully!",
            "user": user_serializer.data,
            "profile": ProfileSerializer(profile).data,
            "access": str(refresh.access_token),
            "refresh": str(refresh),
        }, status=status.HTTP_201_CREATED)

#========== Profile View ==========
class ProfileView(APIView):
    """GET /api/profile/ : voir son profil — PATCH /api/profile/ : le modifier"""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile, _ = Profile.objects.get_or_create(user=request.user)
        return Response(ProfileSerializer(profile).data)

    def patch(self, request):
        profile, _ = Profile.objects.get_or_create(user=request.user)
        serializer = ProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)