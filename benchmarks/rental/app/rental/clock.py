import os
from datetime import datetime


def now():
    fixed = os.environ.get("RENTAL_NOW")
    return datetime.fromisoformat(fixed) if fixed else datetime.now().replace(second=0, microsecond=0)


def today():
    return now().date()
