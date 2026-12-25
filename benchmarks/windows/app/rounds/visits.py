from . import clock, money, store
from .messages import t


def due(data, day):
    """The houses to clean that day: planned for that day, or earlier and not done yet."""
    return [c for c in data["customers"] if c["active"] and c["next"] <= day]


def round_list(data, day):
    houses = sorted(due(data, day or clock.today()), key=lambda c: (c["village"], c["address"]))
    return [
        t("house", id=c["id"], village=c["village"], address=c["address"], name=c["name"], price=money.text(c["price_cents"]))
        + (f" ({c['note']})" if c["note"] else "")
        for c in houses
    ]


def clean(data, customer_id, cleaner, free):
    house = store.customer(data, customer_id, active=True)
    price = 0 if free else house["price_cents"]
    data["visits"].append({
        "id": store.new_id(data["visits"]),
        "customer_id": house["id"],
        "date": clock.today(),
        "cleaner": cleaner,
        "price_cents": price,
        "free": free,
    })
    if not free:
        house["next"] = clock.later(house["next"], 7 * house["every"])
    store.log(data, "clean", f"{house['name']}, {cleaner}, {money.text(price)}")
    return t("cleaned", name=house["name"], price=money.text(price), next=house["next"])


def skip(data, customer_id):
    house = store.customer(data, customer_id, active=True)
    house["next"] = clock.later(house["next"], 7 * house["every"])
    store.log(data, "skip", house["name"])
    return t("skipped", name=house["name"], next=house["next"])


def month(data, month):
    done = [v for v in data["visits"] if v["date"].startswith(month)]
    return [t("month", month=month, count=len(done), amount=money.text(sum(v["price_cents"] for v in done)))]
