from . import clock, money, store
from .messages import t


def add(data, name, address, village, phone, price, every, first):
    row = {
        "id": store.new_id(data["customers"]),
        "name": name,
        "address": address,
        "village": village,
        "phone": phone,
        "price_cents": price,
        "every": every,
        "since": clock.today(),
        "next": first or clock.today(),
        "note": "",
        "active": True,
    }
    data["customers"].append(row)
    store.log(data, "customer", f"{row['id']} {name}, {address}, {village}")
    return t("customer_added", id=row["id"], name=name)


def listing(data):
    return [
        t("customer_line", id=c["id"], name=c["name"], address=c["address"], village=c["village"], phone=c["phone"],
          price=money.text(c["price_cents"]), every=c["every"], next=c["next"])
        for c in data["customers"] if c["active"]
    ]


def note(data, customer_id, text):
    row = store.customer(data, customer_id)
    row["note"] = text
    store.log(data, "note", f"{row['name']}: {text}")
    return t("noted", name=row["name"])


def stop(data, customer_id):
    row = store.customer(data, customer_id, active=True)
    row["active"] = False
    store.log(data, "stop", row["name"])
    return t("stopped", name=row["name"])


def restart(data, customer_id, first):
    row = store.customer(data, customer_id)
    row["active"] = True
    row["next"] = first
    store.log(data, "restart", row["name"])
    return t("restarted", name=row["name"], next=first)
