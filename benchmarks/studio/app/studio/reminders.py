from datetime import datetime, timedelta

from . import bookings, clock
from .messages import t

WINDOW = timedelta(hours=48)


def due(data):
    """Lines to send, one per booking. The mailer reads them from standard output."""
    now = clock.now()
    members = {m["id"]: m for m in data["members"]}
    lines = []
    for c in data["classes"]:
        starts = datetime.fromisoformat(c["starts"])
        if c["status"] == "open" and now < starts <= now + WINDOW:
            for b in bookings.active(data, c["id"]):
                m = members[b["member_id"]]
                lines.append(t("reminder", name=m["name"], email=m["email"], title=c["title"], starts=c["starts"]))
    return lines
