import json
import os
from pathlib import Path

from . import clock
from .messages import t

TABLES = ("customers", "visits", "payments", "texts", "log")


class RoundsError(Exception):
    """A refusal the user should read."""


def path():
    return Path(os.environ.get("ROUNDS_DB", "rounds.json"))


def load():
    data = {table: [] for table in TABLES}
    if path().exists():
        data.update(json.loads(path().read_text()))
    return data


def save(data):
    path().write_text(json.dumps(data, indent=2))


def log(data, action, detail):
    data["log"].append({"at": clock.now().isoformat(timespec="minutes"), "action": action, "detail": detail})


def new_id(rows):
    return max((r["id"] for r in rows), default=0) + 1


def customer(data, customer_id, active=False):
    """The customer. With active, refused when they have left."""
    for c in data["customers"]:
        if c["id"] == customer_id:
            if active and not c["active"]:
                raise RoundsError(t("has_left", name=c["name"]))
            return c
    raise RoundsError(t("no_customer", id=customer_id))
