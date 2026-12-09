""" Correspondence table between API addresses and backend views """


from django.urls import path
from .views import RegisterView, RegisterValidateView, ProfileView, ThrottledTokenObtainPairView
from rest_framework_simplejwt.views import TokenRefreshView

from .views_social import (
    EventDetailView,
    EventInviteView,
    EventListView,
    EventMessagesView,
    EventRespondView,
    EventReviewView,
    TeamDetailView,
    TeamListView,
)
from .views import (
    ActivityCommentListView,
    ActivityDetailView,
    ActivityListView,
    ActivityReviewView,
    ActivityShareView,
    CoachFeedbackView,
    CoachView,
    CommentDetailView,
    ConversationListView,
    FriendAcceptView,
    FriendDetailView,
    FriendsView,
    LatestActivityView,
    MealDetailView,
    MealListView,
    MeView,
    NoteDetailView,
    NotificationListView,
    NotificationReadView,
    NoteListView,
    PerformanceView,
    PlannedActivityListView,
    StudentActivitiesView,
    ThreadView,
    StudentListView,
)

urlpatterns = [

    path("token/", ThrottledTokenObtainPairView.as_view()), #Get identification token

    path("token/refresh/", TokenRefreshView.as_view()), #renew a token
    path("register/validate/", RegisterValidateView.as_view()), #check account info without creating it
    path("register/", RegisterView.as_view()), #register
    path("profile/", ProfileView.as_view()),
    path("performance/", PerformanceView.as_view()),
    path("me/", MeView.as_view()),  #get connected user's info
    path("friends/", FriendsView.as_view()),#manage friendships
    path("friends/<int:pk>/accept/", FriendAcceptView.as_view()),
    path("friends/<int:pk>/", FriendDetailView.as_view()),
    path("teams/", TeamListView.as_view()),#consult and manage teams
    path("teams/<int:pk>/", TeamDetailView.as_view()),
    path("events/", EventListView.as_view()),#consult and create events
    path("events/<int:pk>/", EventDetailView.as_view()),
    path("events/<int:pk>/respond/", EventRespondView.as_view()),
    path("events/<int:pk>/invite/", EventInviteView.as_view()),
    path("events/<int:pk>/review/", EventReviewView.as_view()),
    path("events/<int:pk>/messages/", EventMessagesView.as_view()),
    path("notifications/", NotificationListView.as_view()),#get notifications
    path("notifications/read/", NotificationReadView.as_view()),
    path("messages/", ConversationListView.as_view()),#consult conversations
    path("messages/<int:user_id>/", ThreadView.as_view()),
    path("coach/", CoachView.as_view()),#manage coach
    path("coach/feedback/", CoachFeedbackView.as_view()),
    path("coach/students/", StudentListView.as_view()),
    path("coach/students/<int:student_id>/activities/", StudentActivitiesView.as_view()),
    path("activities/<int:pk>/comments/", ActivityCommentListView.as_view()),
    path("comments/<int:pk>/", CommentDetailView.as_view()),
    path("meals/", MealListView.as_view()), #consult or create meals
    path("meals/<int:pk>/", MealDetailView.as_view()),
    path("notes/", NoteListView.as_view()), #consult or create notes
    path("notes/<int:pk>/", NoteDetailView.as_view()),
    path("activities/", ActivityListView.as_view()), #consult and create activities
    path("activities/latest/", LatestActivityView.as_view()),#get last activity
    path("activities/planned/", PlannedActivityListView.as_view()),#consult planned activities
    path("activities/<int:pk>/", ActivityDetailView.as_view()),#consult, edit or delete an activity
    path("activities/<int:pk>/review/", ActivityReviewView.as_view()),
    path("activities/<int:pk>/share/", ActivityShareView.as_view()),
]