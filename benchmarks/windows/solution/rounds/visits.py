from datetime import date

from . import clock, ledger, money, store
from .messages import t

WINTER, WINTER_WEEKS = (11, 12, 1, 2), 8
CLEANER_PERCENT = 40


def due(data, day):
    """The houses to clean that day: planned for that day, or earlier and not done yet."""
    return [c for c in data["customers"] if c["active"] and c["next"] <= day and not ledger.too_much(data, c)]


def comes_back(day, weeks):
    """The next cleaning after one done on that day: less often in winter, never in a weekend."""
    if date.fromisoformat(day).month in WINTER:
        weeks = max(weeks, WINTER_WEEKS)
    after = clock.later(day, 7 * weeks)
    return clock.later(after, {5: 2, 6: 1}.get(date.fromisoformat(after).weekday(), 0))


def round_list(data, day):
    houses = sorted(due(data, day or clock.today()), key=lambda c: (c["village"], c["address"]))
    return [
        t("house", id=c["id"], village=c["village"], address=c["address"], name=c["name"], price=money.text(c["price_cents"]))
        + "".join(f" + {x['what']} {money.text(x['price_cents'])}" for x in c.get("extras", []))
        + (f" ({c['note']})" if c["note"] else "")
        for c in houses
    ]


def clean(data, customer_id, cleaner, free):
    house = store.customer(data, customer_id, active=True)
    if ledger.too_much(data, house):
        raise store.RoundsError(t("pay_first", name=house["name"], amount=money.text(ledger.owed(data, house["id"]))))
    price = 0 if free else house["price_cents"] + sum(x["price_cents"] for x in house.get("extras", []))
    data["visits"].append({
        "id": store.new_id(data["visits"]),
        "customer_id": house["id"],
        "date": clock.today(),
        "cleaner": cleaner,
        "price_cents": price,
        "free": free,
    })
    if not free:
        house["extras"] = []
        house["next"] = comes_back(clock.today(), house["every"])
    store.log(data, "clean", f"{house['name']}, {cleaner}, {money.text(price)}")
    return t("cleaned", name=house["name"], price=money.text(price), next=house["next"])


def skip(data, customer_id):
    house = store.customer(data, customer_id, active=True)
    house["next"] = clock.later(house["next"], 7 * house["every"])
    store.log(data, "skip", house["name"])
    return t("skipped", name=house["name"], next=house["next"])


def month(data, month):
    done = [v for v in data["visits"] if v["date"].startswith(month)]
    cleaners = {}
    for v in done:
        if not v["free"]:
            cleaners.setdefault(v["cleaner"].lower(), []).append(v)
    guys = [(vs[0]["cleaner"], len(vs), sum(v["price_cents"] for v in vs) * CLEANER_PERCENT // 100) for vs in cleaners.values()]
    return [t("month", month=month, count=len(done), amount=money.text(sum(v["price_cents"] for v in done)))] + [
        t("month_cleaner", name=name, count=count, pay=money.text(pay)) for name, count, pay in sorted(guys, key=lambda g: -g[2])
    ]
