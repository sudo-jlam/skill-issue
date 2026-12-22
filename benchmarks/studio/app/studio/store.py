import json
import os
from pathlib import Path

from . import clock
from .messages import t


class StudioError(Exception):
    """A refusal the user should read."""


def path():
    return Path(os.environ.get("STUDIO_DB", "studio.json"))


def load():
    data = {"members": [], "classes": [], "bookings": [], "invoices": [], "log": []}
    if path().exists():
        data.update(json.loads(path().read_text()))
    return data


def save(data):
    path().write_text(json.dumps(data, indent=2))


def log(data, action, detail):
    data["log"].append({"at": clock.now().isoformat(timespec="minutes"), "action": action, "detail": detail})


def new_id(rows):
    return max((r["id"] for r in rows), default=0) + 1


def member(data, name):
    for m in data["members"]:
        if m["name"].lower() == name.lower():
            return m
    raise StudioError(t("no_member", name=name))


def studio_class(data, class_id):
    for c in data["classes"]:
        if c["id"] == int(class_id):
            return c
    raise StudioError(t("no_class", id=class_id))
