import json
import os
from pathlib import Path

from . import clock
from .messages import t


class RentalError(Exception):
    """A refusal the user should read."""


def path():
    return Path(os.environ.get("RENTAL_DB", "rental.json"))


def load():
    data = {"customers": [], "tools": [], "rentals": [], "payments": [], "reservations": [], "log": []}
    if path().exists():
        data.update(json.loads(path().read_text()))
    return data


def save(data):
    path().write_text(json.dumps(data, indent=2))


def log(data, action, detail):
    data["log"].append({"at": clock.now().isoformat(timespec="minutes"), "action": action, "detail": detail})


def add(rows, **fields):
    row = {"id": max((r["id"] for r in rows), default=0) + 1, **fields}
    rows.append(row)
    return row


def by_id(rows, wanted, missing):
    for row in rows:
        if row["id"] == wanted:
            return row
    raise RentalError(t(missing, id=wanted))


def tool(data, tool_id):
    return by_id(data["tools"], tool_id, "no_tool")


def rental(data, rental_id):
    return by_id(data["rentals"], rental_id, "no_rental")


def customer(data, name):
    for c in data["customers"]:
        if c["name"].lower() == name.lower():
            return c
    raise RentalError(t("no_customer", name=name))
