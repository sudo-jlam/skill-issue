from . import clock, ledger, money, store
from .messages import t


BILL_FROM_CENTS = 1500


def send(data, customer, text):
    data["texts"].append({"date": clock.today(), "phone": customer["phone"], "text": text})
    store.log(data, "text", f"{customer['name']}, {customer['phone']}")


def night(data):
    """Started by the office computer every evening at 20:00."""
    tomorrow = clock.later(clock.today(), 1)
    houses = [c for c in data["customers"] if c["active"] and c["next"] == tomorrow]
    for c in houses:
        if ledger.too_much(data, c):
            send(data, c, t("unpaid", name=c["name"], amount=money.text(ledger.owed(data, c["id"]))))
        else:
            send(data, c, t("tomorrow", name=c["name"], price=money.text(c["price_cents"])))
    return t("texts_sent", count=len(houses) + bills(data))


def bills(data):
    """Once a month, on the 1st or on the first evening after it. A book that never sent any starts on a 1st."""
    month = clock.today()[:7]
    if data.setdefault("billed", "" if clock.today().endswith("-01") else month) == month:
        return 0
    data["billed"] = month
    owing = [(c, ledger.owed(data, c["id"])) for c in data["customers"]]
    owing = [(c, cents) for c, cents in owing if cents >= BILL_FROM_CENTS]
    for c, cents in owing:
        send(data, c, t("bill", name=c["name"], amount=money.text(cents)))
    return len(owing)


def listing(data):
    return [f"{x['date']} {x['phone']} {x['text']}" for x in data["texts"]]
