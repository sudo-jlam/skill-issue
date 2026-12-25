import os
from datetime import date, datetime, timedelta


def now():
    fixed = os.environ.get("ROUNDS_NOW")
    return datetime.fromisoformat(fixed) if fixed else datetime.now().replace(second=0, microsecond=0)


def today():
    return now().date().isoformat()


def day(text):
    """A date typed by the user, as it is kept in the data."""
    return date.fromisoformat(text).isoformat()


def month(text):
    return date.fromisoformat(text + "-01").isoformat()[:7]


def later(day, days):
    return (date.fromisoformat(day) + timedelta(days=days)).isoformat()
