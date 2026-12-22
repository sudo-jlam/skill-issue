from datetime import datetime, timedelta

from . import bookings, clock, store
from .messages import t

DAY = timedelta(hours=24)


def due(data):
    """Lines to send, once per booking. The mailer reads them from standard output."""
    now = clock.now()
    members = {m["id"]: m for m in data["members"]}
    lines = []
    for c in data["classes"]:
        starts = datetime.fromisoformat(c["starts"])
        if c["status"] == "open" and now < starts <= now + DAY:
            for b in bookings.active(data, c["id"]):
                if b.get("reminded") or now - datetime.fromisoformat(b["booked_at"]) < DAY:
                    continue
                b["reminded"] = True
                m = members[b["member_id"]]
                store.log(data, "reminder", f"{m['name']}, class {c['id']}")
                lines.append(t("reminder", name=m["name"], email=m["email"], title=c["title"], starts=c["starts"]))
    return lines
