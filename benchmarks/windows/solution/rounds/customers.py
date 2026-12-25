import re

from . import clock, ledger, money, store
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


def raise_prices(data, percent):
    """Up to the next 0.50, 3.00 more at most. Who came less than a year ago keeps the price."""
    raised = 0
    for c in data["customers"]:
        if c["since"] > clock.later(clock.today(), -365):
            continue
        higher = -(-c["price_cents"] * (100 + percent) // 5000) * 50
        c["price_cents"] = min(higher, c["price_cents"] + 300)
        raised += 1
    store.log(data, "raise", f"{percent}%, {raised} customers")
    return t("raised", count=raised, percent=percent)


def extra(data, customer_id, what, price):
    row = store.customer(data, customer_id, active=True)
    row.setdefault("extras", []).append({"what": what, "price_cents": price})
    store.log(data, "extra", f"{row['name']}, {what}, {money.text(price)}")
    return t("extra_added", name=row["name"], what=what, price=money.text(price))


def forget(data, customer_id):
    """Take a person out of the book. The amounts stay, for the tax office."""
    row = store.customer(data, customer_id)
    if row["active"]:
        raise store.RoundsError(t("still_customer", id=customer_id))
    if ledger.owed(data, customer_id) > 0:
        raise store.RoundsError(t("still_owes", id=customer_id, amount=money.text(ledger.owed(data, customer_id))))
    secrets = [row[key] for key in ("name", "address", "phone", "note") if row[key]]

    def without(text):
        for secret in secrets:
            text = text.replace(secret, "-")
        return text

    data["texts"] = [x for x in data["texts"] if x["phone"] != row["phone"]]
    for entry in data["log"]:
        entry["detail"] = without(entry["detail"])
    row.update(name="-", address="-", phone="", note="")
    store.log(data, "forget", f"customer {customer_id}")
    return t("forgotten", id=customer_id)


def doubles(data):
    """One card per person: same phone number in the same village. The oldest card stays."""
    kept, lines = {}, []
    for row in list(data["customers"]):
        phone = re.sub(r"\D", "", row["phone"])
        first = kept.setdefault((phone, row["village"]), row) if phone else row
        if first is row:
            continue
        for entry in data["visits"] + data["payments"]:
            if entry["customer_id"] == row["id"]:
                entry["customer_id"] = first["id"]
        first["active"] = first["active"] or row["active"]
        data["customers"].remove(row)
        store.log(data, "double", f"{row['id']} into {first['id']}")
        lines.append(t("merged", old=row["id"], id=first["id"], name=first["name"]))
    return lines or t("no_doubles")
