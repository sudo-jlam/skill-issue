import json
import os
from pathlib import Path

from . import clock
from .messages import t


class BakeryError(Exception):
    """A refusal the user should read."""


def path():
    return Path(os.environ.get("BAKERY_DB", "bakery.json"))


def load():
    data = {"customers": [], "products": [], "orders": [], "payments": [], "vouchers": [], "log": []}
    if path().exists():
        data.update(json.loads(path().read_text()))
    return data


def save(data):
    path().write_text(json.dumps(data, indent=2))


def log(data, action, detail):
    data["log"].append({"at": clock.stamp(), "action": action, "detail": detail})


def new_id(rows):
    return max((r["id"] for r in rows), default=0) + 1


def by_id(rows, row_id):
    return next(r for r in rows if r["id"] == row_id)


def by_name(rows, name):
    return next((r for r in rows if r["name"].lower() == name.lower()), None)


def customer(data, name):
    found = by_name(data["customers"], name)
    if not found:
        raise BakeryError(t("no_customer", name=name))
    return found


def product(data, name):
    found = by_name(data["products"], name)
    if not found:
        raise BakeryError(t("no_product", name=name))
    return found


def open_order(data, order_id):
    for o in data["orders"]:
        if o["id"] == order_id and o["status"] == "open":
            return o
    raise BakeryError(t("no_order", id=order_id))
