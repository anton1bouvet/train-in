"""Rate limiting des endpoints publics

Ces vues ne demandent aucune authentification : un attaquant peut donc les
appeler en boucle pour énumérer des comptes (« username déjà pris ») ou tester
des mots de passe. Un throttle anonyme, identifié par IP, borne ce coût.

Les débits sont définis dans settings.py (DEFAULT_THROTTLE_RATES).
"""

from rest_framework.throttling import AnonRateThrottle


class RegisterThrottle(AnonRateThrottle):
    """Budget partagé entre /register/validate/ et /register/ (même scope) :
    la vérification d'étape 1 et l'inscription finale puisent dans le même quota."""

    scope = "register"


class TokenThrottle(AnonRateThrottle):
    """Budget des tentatives de connexion sur /token/ (anti brute-force)."""

    scope = "token"
