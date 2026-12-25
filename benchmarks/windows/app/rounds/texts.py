from . import clock, money, store
from .messages import t


def send(data, customer, text):
    data["texts"].append({"date": clock.today(), "phone": customer["phone"], "text": text})
    store.log(data, "text", f"{customer['name']}, {customer['phone']}")


def night(data):
    """Started by the office computer every evening at 20:00."""
    tomorrow = clock.later(clock.today(), 1)
    houses = [c for c in data["customers"] if c["active"] and c["next"] == tomorrow]
    for c in houses:
        send(data, c, t("tomorrow", name=c["name"], price=money.text(c["price_cents"])))
    return t("texts_sent", count=len(houses))


def listing(data):
    return [f"{x['date']} {x['phone']} {x['text']}" for x in data["texts"]]
