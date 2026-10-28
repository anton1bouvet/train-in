"""Performances

Math => calculating user's statistics from their completed activities

FETCHES DATA FORM OUR DB, DOES THE MATH AND RETURN Python dictionaries that views can send to react for display

"""

from collections import OrderedDict
from datetime import date, datetime, timedelta

from django.utils import timezone

from .models import Activity, ActivityStatus, SportType

PERIODS = ("week", "month", "year")

#period start and end dates
def period_bounds(period, today=None):
  
    today = today or timezone.localdate()

    if period == "week":
        start = today - timedelta(days=today.weekday())
        return start, start + timedelta(days=7)
    if period == "month":
        start = today.replace(day=1)
        end = date(start.year + 1, 1, 1) if start.month == 12 else date(start.year, start.month + 1, 1)
        return start, end
    start = date(today.year, 1, 1)
    return start, date(today.year + 1, 1, 1)

#calculate previous period (for comparison stats)
def previous_bounds(period, start):
   
    return period_bounds(period, start - timedelta(days=1))


def _to_aware(d):
   
    return timezone.make_aware(datetime(d.year, d.month, d.day))


def _activities_between(user, start, end, status):
    return Activity.objects.filter(
        user=user, status=status,
        started_at__gte=_to_aware(start), started_at__lt=_to_aware(end),
    )


def _mean(values):
    values = [v for v in values if v is not None]
    return round(sum(values) / len(values), 1) if values else None

#calculates global stats for a list of completed activities
def _totals(activities):
    return {
        "sessions": len(activities),
        "duration_minutes": round(sum(a.duration.total_seconds() for a in activities) / 60),
        "distance_km": round(sum(float(a.distance_km or 0) for a in activities), 1),
        "calories": sum(a.calories or 0 for a in activities),
        "avg_heart_rate": _mean([a.avg_heart_rate for a in activities]),
        "avg_effort": _mean([a.perceived_effort for a in activities]),
    }

#Useful data building for graph=================================
def _bucket_key(period, started_at):

    local = timezone.localtime(started_at).date()
    return local.strftime("%Y-%m") if period == "year" else local.isoformat()


def _empty_buckets(period, start, end):
    
    buckets = OrderedDict()
    if period == "year":
        for month in range(1, 13):
            buckets[f"{start.year}-{month:02d}"] = None
    else:
        day = start
        while day < end:
            buckets[day.isoformat()] = None
            day += timedelta(days=1)
    return OrderedDict(
        (key, {"key": key, "sessions": 0, "duration_minutes": 0, "distance_km": 0.0, "calories": 0})
        for key in buckets
    )


def _series(period, start, end, activities):
    buckets = _empty_buckets(period, start, end)
    for a in activities:
        bucket = buckets.get(_bucket_key(period, a.started_at))
        if bucket is None:
            continue
        bucket["sessions"] += 1
        bucket["duration_minutes"] += round(a.duration.total_seconds() / 60)
        bucket["distance_km"] = round(bucket["distance_km"] + float(a.distance_km or 0), 1)
        bucket["calories"] += a.calories or 0
    return list(buckets.values())


def _by_sport(activities):
    sports = {}
    for a in activities:
        row = sports.setdefault(a.sport_type, {
            "sport_type": a.sport_type,
            "sport_label": SportType(a.sport_type).label,
            "sessions": 0, "duration_minutes": 0, "distance_km": 0.0,
        })
        row["sessions"] += 1
        row["duration_minutes"] += round(a.duration.total_seconds() / 60)
        row["distance_km"] = round(row["distance_km"] + float(a.distance_km or 0), 1)
    return sorted(sports.values(), key=lambda r: r["duration_minutes"], reverse=True)

#==================================================================================================

#Main function calling all others and return python dictionary
def performance_stats(user, period):
    
    start, end = period_bounds(period)
    prev_start, prev_end = previous_bounds(period, start)

    done = list(_activities_between(user, start, end, ActivityStatus.DONE))
    previous = list(_activities_between(user, prev_start, prev_end, ActivityStatus.DONE))

    planned = _activities_between(user, start, end, ActivityStatus.PLANNED).select_related("completed_by")
    planned_list = list(planned)
    completed = sum(1 for p in planned_list if hasattr(p, "completed_by"))

    return {
        "period": period,
        "start": start.isoformat(),
        "end": (end - timedelta(days=1)).isoformat(),
        "totals": _totals(done),
        "previous": _totals(previous),
        "series": _series(period, start, end, done),
        "by_sport": _by_sport(done),
        "plan": {"planned": len(planned_list), "completed": completed},
    }
