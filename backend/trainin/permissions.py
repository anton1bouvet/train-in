"""Managing COACH exclusive features

used in View.py
"""

from rest_framework.permissions import BasePermission

# authorized list managed in admin : /admin/ > Users > (user) > Groups > "Coach".
#a user can be in more than one group, it allows us to manage grouped permissions shared between various users
COACH_GROUP = "Coach"

#checks if user is authenticated and weather or not he is in the coach group
def is_coach(user):
    return user.is_authenticated and user.groups.filter(name=COACH_GROUP).exists()

#Django rest framework permission system
class IsCoach(BasePermission):
    message = "Only coaches can do this."

    def has_permission(self, request, view):
        return is_coach(request.user)

##############################################

"""How it s used in a view :

class CoachView(APIView):
    permission_classes = [IsAuthenticated, IsCoach]  both need to be true for the request to go through

"""