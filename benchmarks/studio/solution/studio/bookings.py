from datetime import datetime, timedelta

from . import clock, invoices, money, store
from .messages import t

MAX_COMING, MAX_WAITING = 3, 3


def active(data, class_id, status="active"):
    return [b for b in data["bookings"] if b["class_id"] == class_id and b["status"] == status]


def starts(studio_class):
    return datetime.fromisoformat(studio_class["starts"])


def price_for(member, studio_class):
    price, at = studio_class["price_cents"], starts(studio_class)
    if member["plan"] == "gold":
        return price * 90 // 100
    if "student" in member["tags"] and at.weekday() < 5 and at.hour < 17:
        return price * 80 // 100
    return price


def coming(data, member):
    classes = {c["id"]: c for c in data["classes"]}
    return [b for b in data["bookings"] if b["member_id"] == member["id"] and b["status"] == "active"
            and starts(classes[b["class_id"]]) > clock.now()]


def book(data, name, class_id):
    member = store.member(data, name)
    c = store.studio_class(data, class_id)
    if c["status"] != "open":
        raise store.StudioError(t("closed", title=c["title"]))
    if any(b["member_id"] == member["id"] for b in active(data, c["id"]) + active(data, c["id"], "waiting")):
        raise store.StudioError(t("already", name=member["name"], title=c["title"]))
    if member["plan"] != "gold" and len(coming(data, member)) >= MAX_COMING:
        raise store.StudioError(t("too_many", name=member["name"], count=MAX_COMING))
    full = len(active(data, c["id"])) >= c["capacity"]
    if full and len(active(data, c["id"], "waiting")) >= MAX_WAITING:
        raise store.StudioError(t("full", title=c["title"]))
    data["bookings"].append({
        "id": store.new_id(data["bookings"]),
        "class_id": c["id"],
        "member_id": member["id"],
        "booked_at": clock.now().isoformat(timespec="minutes"),
        "status": "waiting" if full else "active",
    })
    if full:
        store.log(data, "wait", f"{member['name']}, class {c['id']}")
        return t("waiting", name=member["name"], title=c["title"])
    invoices.bill(data, member, price_for(member, c), c["title"], c["id"])
    store.log(data, "book", f"{member['name']}, class {c['id']}")
    return t("booked", name=member["name"], title=c["title"])


def move_up(data, c):
    waiting = active(data, c["id"], "waiting")
    if waiting and starts(c) - clock.now() > timedelta(hours=2):
        waiting[0]["status"] = "active"
        member = next(m for m in data["members"] if m["id"] == waiting[0]["member_id"])
        invoices.bill(data, member, price_for(member, c), c["title"], c["id"])
        store.log(data, "move-up", f"{member['name']}, class {c['id']}")


def cancel(data, name, class_id):
    member = store.member(data, name)
    c = store.studio_class(data, class_id)
    for b in active(data, c["id"]) + active(data, c["id"], "waiting"):
        if b["member_id"] == member["id"]:
            was_active = b["status"] == "active"
            b["status"] = "cancelled"
            invoices.void(data, member["id"], c["id"])
            store.log(data, "cancel", f"{member['name']}, class {c['id']}")
            answer = t("cancelled", name=member["name"], title=c["title"])
            if was_active:
                if member["plan"] != "gold" and starts(c) - clock.now() < timedelta(hours=12):
                    fee = price_for(member, c) // 2
                    invoices.bill(data, member, fee, c["title"], c["id"])
                    store.log(data, "late-fee", f"{member['name']}, class {c['id']}, {money.text(fee)}")
                    answer += " " + t("late_fee", amount=money.text(fee))
                move_up(data, c)
            return answer
    raise store.StudioError(t("not_booked", name=member["name"], title=c["title"]))


def cancel_class(data, class_id):
    c = store.studio_class(data, class_id)
    c["status"] = "cancelled"
    booked = active(data, c["id"])
    for b in booked + active(data, c["id"], "waiting"):
        b["status"] = "cancelled"
        invoices.void(data, b["member_id"], c["id"])
    store.log(data, "cancel-class", f"class {c['id']}")
    return t("class_cancelled", title=c["title"], count=len(booked))


def roster(data, class_id):
    c = store.studio_class(data, class_id)
    names = {m["id"]: m["name"] for m in data["members"]}
    return [names[b["member_id"]] for b in active(data, c["id"])]
