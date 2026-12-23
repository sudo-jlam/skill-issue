import json
import os
from pathlib import Path

from . import clock
from .messages import t

TABLES = ("customers", "bikes", "parts", "moves", "jobs", "sales", "log")


class ShopError(Exception):
    """A refusal the user should read."""


def path():
    return Path(os.environ.get("BIKES_DB", "bikes.json"))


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


def customer(data, name):
    for c in data["customers"]:
        if c["name"].lower() == name.lower():
            return c
    raise ShopError(t("no_customer", name=name))


def bike(data, bike_id):
    for b in data["bikes"]:
        if b["id"] == bike_id:
            return b
    raise ShopError(t("no_bike", id=bike_id))


def owner(data, bike_row):
    return next(c for c in data["customers"] if c["id"] == bike_row["customer_id"])


def part(data, code):
    for p in data["parts"]:
        if p["code"] == code:
            return p
    raise ShopError(t("no_part", code=code))


def job(data, job_id, status=None):
    """The job, refused when it is not in the status the caller needs."""
    for j in data["jobs"]:
        if j["id"] == job_id:
            if status and j["status"] != status:
                raise ShopError(t("wrong_status", id=job_id, status=t(j["status"])))
            return j
    raise ShopError(t("no_job", id=job_id))
