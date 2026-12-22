from datetime import date, datetime, time, timedelta

from . import clock, store
from .messages import t


def coming(data, tool_id):
    """Reservations that still hold: not picked up, and not later than noon on their first day."""
    return [r for r in data["reservations"] if r["tool_id"] == tool_id and not r["picked_up"]
            and clock.now() <= datetime.combine(date.fromisoformat(r["first"]), time(12))]


def due_day(first, days):
    return (date.fromisoformat(first) + timedelta(days=days)).isoformat()


def require_free(data, tool, first, due, customer_id=None):
    """Refuse when somebody else needs the tool on one of these days. It has to be back the day before."""
    for r in coming(data, tool["id"]):
        if r["customer_id"] != customer_id and first <= due_day(r["first"], r["days"]) and due >= r["first"]:
            raise store.RentalError(t("reserved", tool=tool["name"], first=r["first"]))


def reserve(data, name, tool_id, first, days):
    customer = store.customer(data, name)
    tool = store.tool(data, tool_id)
    if days < 1:
        raise store.RentalError(t("bad_days"))
    try:
        first = date.fromisoformat(first).isoformat()
    except ValueError:
        raise store.RentalError(t("bad_day", day=first))
    if tool["status"] == "sold" or first < clock.today().isoformat():
        raise store.RentalError(t("cannot_reserve", tool=tool["name"], first=first))
    if any(r["tool_id"] == tool_id and r["back"] is None and r["due"] >= first for r in data["rentals"]):
        raise store.RentalError(t("not_possible", name=tool["name"], state=t("state_out")))
    require_free(data, tool, first, due_day(first, days))
    store.add(data["reservations"], customer_id=customer["id"], tool_id=tool_id, first=first, days=days, picked_up=False)
    store.log(data, "reserve", f"{tool['name']} for {customer['name']}, {first}, {days} days")
    return t("reserve", tool=tool["name"], name=customer["name"], first=first, days=days)


def pick_up(data, customer, tool, due):
    """The reservations of this customer that a rental until the due day takes the place of."""
    for r in coming(data, tool["id"]):
        if r["customer_id"] == customer["id"] and r["first"] <= due:
            r["picked_up"] = True
