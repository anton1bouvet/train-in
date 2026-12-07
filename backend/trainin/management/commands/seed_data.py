"""TEST DATA

Fill the app to test our functionalities

"""


from datetime import timedelta

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.db.models import Q
from django.core.management.base import BaseCommand
from django.utils import timezone

from trainin.permissions import COACH_GROUP
from trainin.models import (
    Activity,
    ActivityComment,
    ActivityStatus,
    CoachLink,
    CommentKind,
    EventMessage,
    EventParticipant,
    Friendship,
    FriendshipStatus,
    Meal,
    MealType,
    Message,
    Note,
    NoteColor,
    Notification,
    NotificationKind,
    ParticipantStatus,
    Profile,
    SocialEvent,
    SportType,
    Team,
    TeamMember,
)

# Titres servant de clé de liaison entre activités réalisées et séances prévues.
INTERVAL_TITLE = "Interval session"
UPPER_BODY_TITLE = "Upper body"

SAMPLE_ACTIVITIES = [
    (0, 7, SportType.RUNNING, "Morning run", 42, 8.1, 152, 171, 540, 65, 6, "Bonnes sensations"),
    (2, 18, SportType.STRENGTH, UPPER_BODY_TITLE, 55, None, 118, 148, 320, None, 7, "Pectoraux et épaules"),
    (3, 8, SportType.CYCLING, "Sunday ride", 95, 38.5, 138, 165, 780, 420, 6, "Sortie vélo tranquille"),
    (5, 19, SportType.RUNNING, INTERVAL_TITLE, 38, 7.2, 165, 186, 510, 40, 9, "8 x 400 m"),
    (7, 12, SportType.SWIMMING, "Pool laps", 45, 1.8, 130, 152, 400, None, 5, ""),
    (9, 7, SportType.RUNNING, "Recovery run", 30, 5.0, 138, 150, 330, 20, 3, "Footing de récupération"),
    (11, 18, SportType.STRENGTH, "Legs day", 60, None, 124, 157, 380, None, 8, "Squats et fentes"),
    (13, 9, SportType.WALKING, "City walk", 50, 4.6, 98, 115, 210, 30, 2, ""),
    (16, 8, SportType.RUNNING, "Long run", 75, 14.3, 148, 168, 980, 120, 7, "Sortie longue"),
    (20, 17, SportType.CYCLING, "Evening ride", 70, 28.0, 140, 162, 590, 250, 6, ""),
]


SAMPLE_PLANNED = [
    (1, 7, SportType.RUNNING, "Tempo run", 45, 9.0, "3 x 10 min allure seuil", None),
    (3, 18, SportType.STRENGTH, "Full body", 60, None, "Circuit gainage + squats", None),
    (5, 9, SportType.CYCLING, "Long ride", 120, 55.0, "Sortie endurance", None),
    (8, 7, SportType.RUNNING, "Long run", 80, 15.0, "Allure facile", None),
    (-5, 19, SportType.RUNNING, "Interval 8 x 400", 40, 8.0, "8 x 400 m, récup 1 min", INTERVAL_TITLE),
    (-2, 18, SportType.STRENGTH, UPPER_BODY_TITLE, 60, None, "Haut du corps", UPPER_BODY_TITLE),
    (-12, 12, SportType.SWIMMING, "Swim technique", 45, 2.0, "Travail de la coulée", None),
]


SAMPLE_BREAKFASTS = [
    ("Porridge banane + amandes", 520, 18, 78, 14),
    ("Omelette 3 oeufs + pain complet", 480, 30, 38, 22),
    ("Skyr, fruits rouges et granola", 430, 32, 52, 10),
]
SAMPLE_LUNCHES = [
    ("Poulet, riz basmati, brocoli", 720, 52, 85, 16),
    ("Pâtes complètes, thon, tomates", 760, 48, 98, 14),
    ("Bowl saumon, quinoa, avocat", 810, 45, 70, 34),
]
SAMPLE_DINNERS = [
    ("Dinde, patate douce, haricots verts", 640, 46, 66, 16),
    ("Soupe de légumes + omelette", 520, 32, 40, 24),
    ("Curry de pois chiches, riz", 680, 24, 100, 18),
]


class Command(BaseCommand):
    help = "Test user with a profil and sample activities."

    def handle(self, *args, **options):
        now = timezone.now()

        user = self._create_account("thomas", first_name="Thomas")
        self._seed_profile(user)
        done_by_title = self._seed_activities(user, now)
        self._seed_notes(user)
        self._seed_meals(user)

        coach, lea = self._seed_coach(user, now, done_by_title)

        paul, emma = self._seed_friends(user, lea)
        self._seed_messages(user, lea, now)
        self._seed_shared_activities(user, lea, now)

        lucas = self._create_account("lucas")
        pool = self._seed_teams_and_events(user, lea, lucas, now)
        self._seed_notifications(user, coach, paul, lea, pool, done_by_title, now)

        self.stdout.write(self.style.SUCCESS(
            f"OK : utilisateur '{user.username}' + {len(SAMPLE_ACTIVITIES)} activités "
            f"+ {len(SAMPLE_PLANNED)} séances prévues créées."
        ))

    def _create_account(self, username, **defaults):
        """Compte de démo, avec le mot de passe de test s'il vient d'être créé."""
        user, created = get_user_model().objects.get_or_create(
            username=username, defaults=defaults
        )
        if created:
            user.set_password("test1234")
            user.save()
        return user

    def _seed_profile(self, user):
        Profile.objects.update_or_create(
            user=user,
            defaults={
                "birth_date": "2003-05-14",
                "height_cm": 178,
                "weight_kg": 72.5,
                "main_sport": SportType.RUNNING,
            },
        )

    def _seed_activities(self, user, now):
        """Activités passées et prévues ; renvoie les passées indexées par titre."""
        Activity.objects.filter(user=user).delete()
        done_by_title = {}
        for days, hour, sport, title, minutes, km, avg_hr, max_hr, cal, elev, rpe, notes in SAMPLE_ACTIVITIES:
            started = (now - timedelta(days=days)).replace(
                hour=hour, minute=0, second=0, microsecond=0
            )
            done_by_title[title] = Activity.objects.create(
                user=user,
                sport_type=sport,
                title=title,
                started_at=started,
                duration=timedelta(minutes=minutes),
                distance_km=km,
                avg_heart_rate=avg_hr,
                max_heart_rate=max_hr,
                calories=cal,
                elevation_gain_m=elev,
                perceived_effort=rpe,
                notes=notes,
            )

        for days, hour, sport, title, minutes, km, notes, done_title in SAMPLE_PLANNED:
            planned = (now + timedelta(days=days)).replace(
                hour=hour, minute=0, second=0, microsecond=0
            )
            planned_activity = Activity.objects.create(
                user=user,
                status=ActivityStatus.PLANNED,
                sport_type=sport,
                title=title,
                started_at=planned,
                duration=timedelta(minutes=minutes),
                distance_km=km,
                notes=notes,
            )

            if done_title:
                done = done_by_title[done_title]
                done.planned_activity = planned_activity
                done.save()
        return done_by_title

    def _seed_notes(self, user):
        """Notes exemple autour de la date du jour."""
        Note.objects.filter(user=user).delete()
        today = timezone.localdate()
        Note.objects.create(user=user, date=today + timedelta(days=1), text="Penser à l'échauffement + hydratation", color=NoteColor.YELLOW)
        Note.objects.create(user=user, date=today + timedelta(days=3), text="Racheter des chaussures de running", color=NoteColor.PINK)
        Note.objects.create(user=user, date=today - timedelta(days=2), text="Genou un peu sensible", color=NoteColor.BLUE)

    def _seed_meals(self, user):
        """14 jours de repas planifiés à partir du lundi de la semaine en cours."""
        Meal.objects.filter(user=user).delete()
        today = timezone.localdate()
        monday = today - timedelta(days=today.weekday())
        for i in range(14):
            day = monday + timedelta(days=i)
            for meal_type, samples in (
                (MealType.BREAKFAST, SAMPLE_BREAKFASTS),
                (MealType.LUNCH, SAMPLE_LUNCHES),
                (MealType.DINNER, SAMPLE_DINNERS),
            ):
                name, kcal, protein, carbs, fat = samples[i % len(samples)]
                Meal.objects.create(
                    user=user, date=day, meal_type=meal_type, name=name,
                    calories=kcal, protein_g=protein, carbs_g=carbs, fat_g=fat,
                    eaten=day < today or (day == today and meal_type == MealType.BREAKFAST),
                )

    def _seed_coach(self, user, now, done_by_title):
        """Comptes coach_marie et lea, lien coach-élève, activités de lea et retours du coach."""
        coach = self._create_account("coach_marie")
        lea = self._create_account("lea")

        # Coach : coach_marie  (mdp TEST : test1234)
        coach_group, _ = Group.objects.get_or_create(name=COACH_GROUP)
        coach.groups.add(coach_group)
        CoachLink.objects.update_or_create(student=user, defaults={"coach": coach})
        CoachLink.objects.update_or_create(student=lea, defaults={"coach": coach})

        Activity.objects.filter(user=lea).delete()
        Activity.objects.create(
            user=lea, sport_type=SportType.RUNNING, title="Easy run",
            started_at=now - timedelta(days=1), duration=timedelta(minutes=35),
            distance_km=6.0, avg_heart_rate=145, perceived_effort=4,
        )
        Activity.objects.create(
            user=lea, status=ActivityStatus.PLANNED, sport_type=SportType.RUNNING,
            title="Hill repeats", started_at=now + timedelta(days=2),
            duration=timedelta(minutes=50), distance_km=9.0, proposed_by=coach,
        )

        #coach student's activities review
        ActivityComment.objects.create(
            activity=done_by_title["Morning run"], author=coach, kind=CommentKind.REVIEW, rating=4,
            text="Belle séance, allure régulière. Pense à t'hydrater avant le départ.",
        )
        ActivityComment.objects.create(
            activity=done_by_title[INTERVAL_TITLE], author=coach, kind=CommentKind.COMMENT,
            text="Les 3 dernières répétitions étaient un peu rapides, garde de la marge.",
        )
        Activity.objects.create(
            user=user, status=ActivityStatus.PLANNED, sport_type=SportType.RUNNING,
            title="Fractionné 10 x 200 m", started_at=now + timedelta(days=4),
            duration=timedelta(minutes=45), distance_km=8.0, proposed_by=coach,
            notes="Récup 45 s entre les répétitions",
        )
        return coach, lea

    def _seed_friends(self, user, lea):
        """Comptes de paul et emma et amitiés de thomas."""
        paul = self._create_account("paul")
        emma = self._create_account("emma")
        Friendship.objects.filter(Q(from_user=user) | Q(to_user=user)).delete()
        Friendship.objects.create(from_user=user, to_user=lea, status=FriendshipStatus.ACCEPTED)
        Friendship.objects.create(from_user=paul, to_user=user)
        Friendship.objects.create(from_user=user, to_user=emma)
        return paul, emma

    def _seed_messages(self, user, lea, now):
        """Conversation privée thomas <-> lea, avec horodatage forcé."""
        Message.objects.filter(Q(sender=user) | Q(recipient=user)).delete()
        conversation = [
            (lea, user, "Salut ! Tu cours demain matin ?", 95, True),
            (user, lea, "Oui, 7h au parc, comme d'habitude", 80, True),
            (lea, user, "Parfait, je prends ma montre pour comparer nos allures", 20, False),
            (lea, user, "N'oublie pas ta gourde ", 19, False),
        ]
        for sender, recipient, text, minutes_ago, is_read in conversation:
            sent_at = now - timedelta(minutes=minutes_ago)
            Message.objects.create(
                sender=sender, recipient=recipient, text=text,
                read_at=sent_at if is_read else None,
            )

            Message.objects.filter(sender=sender, recipient=recipient, text=text).update(created_at=sent_at)

    def _seed_shared_activities(self, user, lea, now):
        """Partages d'activités prévues entre thomas et lea."""
        long_ride = Activity.objects.get(user=user, status=ActivityStatus.PLANNED, title="Long ride")
        Activity.objects.create(
            user=lea, status=ActivityStatus.PLANNED, sport_type=long_ride.sport_type, title=long_ride.title,
            started_at=long_ride.started_at, duration=long_ride.duration, distance_km=long_ride.distance_km,
            notes=long_ride.notes, shared_by=user, shared_from=long_ride,
        )
        lea_ride = Activity.objects.create(
            user=lea, status=ActivityStatus.PLANNED, sport_type=SportType.CYCLING,
            title="Sortie vélo du dimanche", started_at=now + timedelta(days=6),
            duration=timedelta(minutes=100), distance_km=45.0, notes="Départ 9h devant la gare",
        )
        Activity.objects.create(
            user=user, status=ActivityStatus.PLANNED, sport_type=lea_ride.sport_type, title=lea_ride.title,
            started_at=lea_ride.started_at, duration=lea_ride.duration, distance_km=lea_ride.distance_km,
            notes=lea_ride.notes, shared_by=lea, shared_from=lea_ride,
        )

    def _seed_teams_and_events(self, user, lea, lucas, now):
        """Amitié avec lucas, équipe du dimanche et événements sociaux ; renvoie l'événement piscine."""
        Friendship.objects.filter(
            Q(from_user=user, to_user=lucas) | Q(from_user=lucas, to_user=user)
        ).delete()
        Friendship.objects.create(from_user=user, to_user=lucas, status=FriendshipStatus.ACCEPTED)

        Team.objects.filter(owner=user).delete()
        club = Team.objects.create(owner=user, name="Club du dimanche")
        TeamMember.objects.create(team=club, user=lea)
        TeamMember.objects.create(team=club, user=lucas)

        def make_event(organizer, title, sport, days, hour, minutes, km, location, notes):
            started = (now + timedelta(days=days)).replace(hour=hour, minute=30, second=0, microsecond=0)
            activity = Activity.objects.create(
                user=organizer, status=ActivityStatus.PLANNED, sport_type=sport, title=title,
                started_at=started, duration=timedelta(minutes=minutes), distance_km=km, notes=notes,
            )
            return SocialEvent.objects.create(organizer=organizer, activity=activity, location=location)

        def add_participant(event, person, status):
            copy = None
            if status == ParticipantStatus.ACCEPTED:
                a = event.activity
                copy = Activity.objects.create(
                    user=person, status=a.status, sport_type=a.sport_type, title=a.title, started_at=a.started_at,
                    duration=a.duration, distance_km=a.distance_km, notes=a.notes,
                    shared_by=event.organizer, shared_from=a,
                )
            return EventParticipant.objects.create(event=event, user=person, status=status, activity=copy)

        ride = make_event(user, "Sortie vélo du club", SportType.CYCLING, 5, 8, 120, 55.0,
                          "Parking du lac", "Allure tranquille, environ 25 km/h")
        add_participant(ride, lea, ParticipantStatus.ACCEPTED)
        add_participant(ride, lucas, ParticipantStatus.INVITED)
        EventMessage.objects.create(event=ride, author=lea, text="Je suis partante !")
        EventMessage.objects.create(event=ride, author=user, text="Super, départ 8h30 pile 🚴")

        run = make_event(user, "Footing du dimanche", SportType.RUNNING, -3, 9, 50, 9.0,
                         "Parc de la Tête d'Or", "Allure facile")
        add_participant(run, lea, ParticipantStatus.ACCEPTED)
        add_participant(run, lucas, ParticipantStatus.DECLINED)
        run.review = ("Belle sortie à deux, 9 km à 5'40 au km. Le groupe est resté ensemble jusqu'au bout. "
                      "La prochaine fois, on ajoute 2 km et un point eau à mi-parcours.")
        run.review_updated_at = now - timedelta(days=2)
        run.save()

        pool = make_event(lea, "Piscine du mardi", SportType.SWIMMING, 3, 18, 45, 1.5,
                          "Piscine municipale", "Échauffement puis 4 x 200 m")
        add_participant(pool, user, ParticipantStatus.INVITED)
        return pool

    def _seed_notifications(self, user, coach, paul, lea, pool, done_by_title, now):
        """Notifications de thomas, dont l'invitation à l'événement piscine."""
        Notification.objects.filter(user=user).delete()
        interval = done_by_title[INTERVAL_TITLE]
        notifications = [
            (paul, NotificationKind.FRIEND_REQUEST, None, 1, 12),
            (lea, NotificationKind.MESSAGE, None, 2, 19),
            (lea, NotificationKind.SHARED_ACTIVITY, Activity.objects.get(user=user, shared_by=lea), 1, 60),
            (coach, NotificationKind.COMMENT, interval, 1, 240),
            (lea, NotificationKind.EVENT_INVITE, None, 1, 30),
        ]
        for actor, kind, activity, count, minutes_ago in notifications:
            is_invite = kind == NotificationKind.EVENT_INVITE
            Notification.objects.create(
                user=user, actor=actor, kind=kind, activity=activity, count=count,
                event=pool if is_invite else None, detail="Piscine du mardi" if is_invite else "",
                created_at=now - timedelta(minutes=minutes_ago),
            )
