import os
from datetime import datetime


def now():
    fixed = os.environ.get("BAKERY_NOW")
    return datetime.fromisoformat(fixed) if fixed else datetime.now().replace(second=0, microsecond=0)


def stamp():
    """The current time the way the data file keeps it: 2026-03-02T09:00."""
    return now().isoformat(timespec="minutes")
