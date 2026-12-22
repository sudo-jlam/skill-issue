import os
from datetime import datetime


def now():
    fixed = os.environ.get("STUDIO_NOW")
    return datetime.fromisoformat(fixed) if fixed else datetime.now().replace(second=0, microsecond=0)
