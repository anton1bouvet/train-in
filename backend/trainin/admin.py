"""Django administration functionalities

Defines which models are accessible in Django admin interface
"""


from django.contrib import admin
from .models import (
    Activity,
    ActivityComment,
    CoachLink,
    EventMessage,
    EventParticipant,
    Friendship,
    Meal,
    Message,
    Note,
    Notification,
    Profile,
    SocialEvent,
    Team,
    TeamMember,
)

for model in (
    Activity,
    ActivityComment,
    CoachLink,
    Friendship,
    Meal,
    Message,
    Note,
    Notification,
    Profile,
    Team,
    TeamMember,
    SocialEvent,
    EventParticipant,
    EventMessage,
):
    admin.site.register(model)
