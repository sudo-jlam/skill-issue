from datetime import date, timedelta

from . import clock, money, payments, store, tools
from .messages import t


def check_days(days):
    if days < 1:
        raise store.RentalError(t("bad_days"))


def open_rental(data, rental_id):
    rental = store.rental(data, rental_id)
    if rental["back"]:
        raise store.RentalError(t("already_back", id=rental_id))
    return rental


def out(data, name, tool_id, days):
    customer = store.customer(data, name)
    tool = store.tool(data, tool_id)
    check_days(days)
    tools.require(data, tool, "in")
    rent = days * tool["day_cents"]
    deposit = tool["deposit_cents"]
    due = (clock.today() + timedelta(days=days)).isoformat()
    rental = store.add(data["rentals"], customer_id=customer["id"], tool_id=tool["id"], days=days, due=due,
                       out=clock.now().isoformat(timespec="minutes"), back=None, deposit_cents=deposit)
    payments.record(data, rental, "rent", rent)
    payments.record(data, rental, "deposit", deposit)
    store.log(data, "out", f"rental {rental['id']}, {tool['name']} to {customer['name']}, {days} days")
    return t("went_out", id=rental["id"], tool=tool["name"], name=customer["name"], due=due,
             rent=money.text(rent), deposit=money.text(deposit))


def extend(data, rental_id, days):
    rental = open_rental(data, rental_id)
    tool = store.tool(data, rental["tool_id"])
    check_days(days)
    rent = days * tool["day_cents"]
    rental["days"] += days
    rental["due"] = (date.fromisoformat(rental["due"]) + timedelta(days=days)).isoformat()
    payments.record(data, rental, "rent", rent)
    store.log(data, "extend", f"rental {rental_id}, {days} more days")
    return t("extended", id=rental_id, due=rental["due"], rent=money.text(rent))


def back(data, rental_id):
    rental = open_rental(data, rental_id)
    tool = store.tool(data, rental["tool_id"])
    rental["back"] = clock.now().isoformat(timespec="minutes")
    payments.record(data, rental, "refund", -rental["deposit_cents"])
    store.log(data, "back", f"rental {rental_id}, {tool['name']}")
    return t("came_back", id=rental_id, tool=tool["name"], deposit=money.text(rental["deposit_cents"]))
