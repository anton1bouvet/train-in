"""Rate limiting of public endpoints

These views require no authentication: an attacker can therefore call them in a
loop to enumerate accounts ("username already taken") or test passwords. An
anonymous, IP-identified throttle bounds that cost.

Rates are defined in settings.py (DEFAULT_THROTTLE_RATES).
"""

from rest_framework.throttling import AnonRateThrottle


class RegisterThrottle(AnonRateThrottle):
    """Budget shared between /register/validate/ and /register/ (same scope):
    step 1 checking and final registration draw from the same quota."""

    scope = "register"


class TokenThrottle(AnonRateThrottle):
    """Budget for login attempts on /token/ (anti brute-force)."""

    scope = "token"
