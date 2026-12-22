from . import clock, money, orders, store, vouchers
from .messages import t


def paid(data, order):
    return sum(p["amount_cents"] for p in data["payments"] if p["order_id"] == order["id"])


def due(data, order):
    return orders.total(order) - paid(data, order)


def add(data, order, amount, method, voucher_id=None):
    """Rows written before we took cards have no method: they are cash."""
    data["payments"].append({
        "id": store.new_id(data["payments"]),
        "order_id": order["id"],
        "date": clock.now().date().isoformat(),
        "amount_cents": amount,
        "method": method,
        "voucher_id": voucher_id,
    })


def pay(data, order_id, amount=None, card=False, voucher_id=None):
    """Take money for an order that is not cancelled: all that is due, or a part of it."""
    order = next((o for o in data["orders"] if o["id"] == order_id and o["status"] != "cancelled"), None)
    if not order:
        raise store.BakeryError(t("no_order", id=order_id))
    left = due(data, order)
    amount = left if amount is None else money.cents(amount)
    if amount > left:
        raise store.BakeryError(t("too_much", id=order_id, due=money.text(left)))
    method = "card" if card else "cash"
    if voucher_id is not None:
        method, amount = "voucher", min(amount, vouchers.usable(data, voucher_id))
    add(data, order, amount, method, voucher_id)
    store.log(data, "pay", f"order {order_id}, {money.text(amount)}, {method}")
    return t("paid", id=order_id, amount=money.text(amount), due=money.text(left - amount))


def give_back(data, order):
    """A cancelled order is paid back at once: from the drawer, or onto the voucher it came from."""
    rows = [p for p in data["payments"] if p["order_id"] == order["id"]]
    for voucher_id in {p.get("voucher_id") for p in rows}:
        amount = sum(p["amount_cents"] for p in rows if p.get("voucher_id") == voucher_id)
        if amount:
            add(data, order, -amount, "voucher" if voucher_id else "cash", voucher_id)
            store.log(data, "give-back", f"order {order['id']}, {money.text(amount)}")


def takings(data, day):
    """The money that came in on a day. A voucher counts when it is sold, not when it is used."""
    def received(method):
        return sum(p["amount_cents"] for p in data["payments"] if p["date"] == day and p.get("method", "cash") == method)

    cash = received("cash") + sum(v["amount_cents"] for v in data["vouchers"] if v["sold"] == day)
    card = received("card")
    return t("takings", day=day, amount=money.text(cash + card), cash=money.text(cash), card=money.text(card))
