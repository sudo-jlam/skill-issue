from . import clock, money, store
from .messages import t

LOW, FULL, DEAR_CENTS = 2, 10, 10000


def add(data, code, name, cost, price):
    if any(p["code"] == code for p in data["parts"]):
        raise store.ShopError(t("code_taken", code=code))
    data["parts"].append({"code": code, "name": name, "cost_cents": cost, "price_cents": price, "stock": 0})
    store.log(data, "part", code)
    return t("part_added", code=code, name=name)


def move(data, part, change, reason):
    """Put parts on the shelf (+) or take them off (-), and write it on the card of the part."""
    if part["stock"] + change < 0:
        raise store.ShopError(t("not_enough", name=part["name"], stock=part["stock"]))
    part["stock"] += change
    data["moves"].append({"date": clock.today(), "code": part["code"], "change": change, "reason": reason})


def receive(data, code, count):
    part = store.part(data, code)
    move(data, part, count, "delivery")
    store.log(data, "receive", f"{code}, {count}")
    return t("received", name=part["name"], stock=part["stock"])


def listing(data):
    return [f"{p['code']} {p['name']} {money.text(p['price_cents'])} x{p['stock']}" for p in data["parts"]]


def order(data):
    """What to buy: "code count". The dear parts are bought only for a customer who asked."""
    return [f"{p['code']} {FULL - p['stock']}" for p in data["parts"] if p["stock"] <= LOW and p["cost_cents"] < DEAR_CENTS]


def card(data, code):
    part = store.part(data, code)
    return [f"{m['date']} {m['change']:+d} {m['reason']}" for m in data["moves"] if m["code"] == part["code"]]
