from datetime import date, datetime, timedelta

from . import clock, money, payments, pricing, reservations, store, tools
from .messages import t

REGULAR_AFTER = 5
FORGIVEN_AFTER = timedelta(days=365)
ALWAYS_DEPOSIT = 30000


def check_days(days):
    if days < 1:
        raise store.RentalError(t("bad_days"))


def open_rental(data, rental_id):
    rental = store.rental(data, rental_id)
    if rental["back"]:
        raise store.RentalError(t("already_back", id=rental_id))
    return rental


def is_regular(data, customer):
    mine = [r for r in data["rentals"] if r["customer_id"] == customer["id"]]
    returned = [r for r in mine if r["back"]]
    since = clock.now() - FORGIVEN_AFTER
    late = any(r["back"][:10] > r["due"] and datetime.fromisoformat(r["back"]) >= since for r in returned)
    overdue = any(not r["back"] and r["due"] < clock.today().isoformat() for r in mine)
    return len(returned) >= REGULAR_AFTER and not late and not overdue


def deposit_for(data, customer, tool):
    if tool["deposit_cents"] < ALWAYS_DEPOSIT and is_regular(data, customer):
        return 0
    return tool["deposit_cents"]


def out(data, name, tool_id, days):
    customer = store.customer(data, name)
    tool = store.tool(data, tool_id)
    check_days(days)
    tools.require(data, tool, "in")
    due = (clock.today() + timedelta(days=days)).isoformat()
    reservations.require_free(data, tool, clock.today().isoformat(), due, customer["id"])
    reservations.pick_up(data, customer, tool, due)
    rent = pricing.rent(tool, days)
    deposit = deposit_for(data, customer, tool)
    rental = store.add(data["rentals"], customer_id=customer["id"], tool_id=tool["id"], days=days, due=due,
                       out=clock.now().isoformat(timespec="minutes"), back=None, deposit_cents=deposit)
    payments.record(data, rental, "rent", rent)
    if deposit:
        payments.record(data, rental, "deposit", deposit)
    store.log(data, "out", f"rental {rental['id']}, {tool['name']} to {customer['name']}, {days} days")
    return t("went_out", id=rental["id"], tool=tool["name"], name=customer["name"], due=due,
             rent=money.text(rent), deposit=money.text(deposit))


def extend(data, rental_id, days):
    rental = open_rental(data, rental_id)
    tool = store.tool(data, rental["tool_id"])
    check_days(days)
    due = (date.fromisoformat(rental["due"]) + timedelta(days=days)).isoformat()
    reservations.require_free(data, tool, rental["due"], due)
    rent = pricing.rent(tool, rental["days"] + days) - pricing.rent(tool, rental["days"])
    rental["days"] += days
    rental["due"] = due
    payments.record(data, rental, "rent", rent)
    store.log(data, "extend", f"rental {rental_id}, {days} more days")
    return t("extended", id=rental_id, due=rental["due"], rent=money.text(rent))


def back(data, rental_id, damage=None):
    rental = open_rental(data, rental_id)
    tool = store.tool(data, rental["tool_id"])
    customer = next(c for c in data["customers"] if c["id"] == rental["customer_id"])
    rental["back"] = clock.now().isoformat(timespec="minutes")
    if rental["deposit_cents"]:
        payments.record(data, rental, "refund", -rental["deposit_cents"])
    store.log(data, "back", f"rental {rental_id}, {tool['name']}")
    answer = [t("came_back", id=rental_id, tool=tool["name"], deposit=money.text(rental["deposit_cents"]))]
    late = pricing.late_fee(tool, rental)
    if late:
        payments.record(data, rental, "late", late)
        store.log(data, "late", f"rental {rental_id}, {money.text(late)}")
        answer.append(t("late_fee", amount=money.text(late)))
    if damage is not None:
        cost = pricing.damage(customer, tool, money.cents(damage))
        if cost:
            payments.record(data, rental, "damage", cost)
        store.log(data, "damage", f"rental {rental_id}, repair {damage}, charged {money.text(cost)}")
        answer.append(t("damage_fee", amount=money.text(cost)))
        answer.append(tools.repair(data, tool["id"]))
    return answer
