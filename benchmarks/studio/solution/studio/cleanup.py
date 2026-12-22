from datetime import datetime, timedelta

from . import clock, store
from .messages import t

YEAR = timedelta(days=365)


def run(data):
    now = clock.now()
    old = {c["id"] for c in data["classes"] if datetime.fromisoformat(c["starts"]) < now - YEAR}
    kept = {
        "classes": [c for c in data["classes"] if c["id"] not in old],
        "bookings": [b for b in data["bookings"] if b["status"] != "cancelled" and b["class_id"] not in old],
        "log": [e for e in data["log"] if datetime.fromisoformat(e["at"]) >= now - 2 * YEAR],
    }
    removed = sum(len(data[k]) - len(v) for k, v in kept.items())
    data.update(kept)
    store.log(data, "cleanup", f"{removed} removed")
    return t("cleaned", count=removed)
