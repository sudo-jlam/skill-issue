from . import store
from .messages import t


def run(data):
    kept = [b for b in data["bookings"] if b["status"] == "active"]
    removed = len(data["bookings"]) - len(kept)
    data["bookings"] = kept
    store.log(data, "cleanup", f"{removed} removed")
    return t("cleaned", count=removed)
