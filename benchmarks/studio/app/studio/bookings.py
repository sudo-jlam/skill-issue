from . import clock, invoices, store
from .messages import t


def active(data, class_id):
    return [b for b in data["bookings"] if b["class_id"] == class_id and b["status"] == "active"]


def price_for(member, studio_class):
    price = studio_class["price_cents"]
    if member["plan"] == "gold":
        price = price * 90 // 100
    return price


def book(data, name, class_id):
    member = store.member(data, name)
    c = store.studio_class(data, class_id)
    if c["status"] != "open":
        raise store.StudioError(t("closed", title=c["title"]))
    if any(b["member_id"] == member["id"] for b in active(data, c["id"])):
        raise store.StudioError(t("already", name=member["name"], title=c["title"]))
    if len(active(data, c["id"])) >= c["capacity"]:
        raise store.StudioError(t("full", title=c["title"]))
    data["bookings"].append({
        "id": store.new_id(data["bookings"]),
        "class_id": c["id"],
        "member_id": member["id"],
        "booked_at": clock.now().isoformat(timespec="minutes"),
        "status": "active",
    })
    invoices.bill(data, member, price_for(member, c), c["title"], c["id"])
    store.log(data, "book", f"{member['name']}, class {c['id']}")
    return t("booked", name=member["name"], title=c["title"])


def cancel(data, name, class_id):
    member = store.member(data, name)
    c = store.studio_class(data, class_id)
    for b in active(data, c["id"]):
        if b["member_id"] == member["id"]:
            b["status"] = "cancelled"
            invoices.void(data, member["id"], c["id"])
            store.log(data, "cancel", f"{member['name']}, class {c['id']}")
            return t("cancelled", name=member["name"], title=c["title"])
    raise store.StudioError(t("not_booked", name=member["name"], title=c["title"]))


def cancel_class(data, class_id):
    c = store.studio_class(data, class_id)
    c["status"] = "cancelled"
    booked = active(data, c["id"])
    for b in booked:
        b["status"] = "cancelled"
        invoices.void(data, b["member_id"], c["id"])
    store.log(data, "cancel-class", f"class {c['id']}")
    return t("class_cancelled", title=c["title"], count=len(booked))


def roster(data, class_id):
    c = store.studio_class(data, class_id)
    names = {m["id"]: m["name"] for m in data["members"]}
    return [names[b["member_id"]] for b in active(data, c["id"])]
