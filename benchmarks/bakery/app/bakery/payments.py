from . import clock, money, orders, store
from .messages import t


def paid(data, order):
    return sum(p["amount_cents"] for p in data["payments"] if p["order_id"] == order["id"])


def due(data, order):
    return orders.total(order) - paid(data, order)


def pay(data, order_id, amount=None):
    """Take money for an order that is not cancelled: all that is due, or a part of it."""
    order = next((o for o in data["orders"] if o["id"] == order_id and o["status"] != "cancelled"), None)
    if not order:
        raise store.BakeryError(t("no_order", id=order_id))
    left = due(data, order)
    amount = left if amount is None else money.cents(amount)
    if amount > left:
        raise store.BakeryError(t("too_much", id=order_id, due=money.text(left)))
    data["payments"].append({
        "id": store.new_id(data["payments"]),
        "order_id": order_id,
        "date": clock.now().date().isoformat(),
        "amount_cents": amount,
    })
    store.log(data, "pay", f"order {order_id}, {money.text(amount)}")
    return t("paid", id=order_id, amount=money.text(amount), due=money.text(left - amount))


def takings(data, day):
    amount = sum(paid(data, o) for o in orders.on_day(data, day))
    return t("takings", day=day, amount=money.text(amount))
