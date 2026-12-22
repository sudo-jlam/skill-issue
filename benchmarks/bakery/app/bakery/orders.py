from datetime import datetime

from . import clock, money, payments, store
from .messages import t


def total(order):
    return sum(i["qty"] * i["price_cents"] for i in order["items"])


def on_day(data, day):
    """The orders to pick up on a day (2026-03-14), earliest first, without the cancelled ones."""
    found = [o for o in data["orders"] if o["pickup"].startswith(day) and o["status"] != "cancelled"]
    return sorted(found, key=lambda o: o["pickup"])


def read_item(data, item):
    """Turn "Baguette=2" into a product and a number."""
    name, _, qty = item.rpartition("=")
    if not name or not qty.isdecimal():
        raise store.BakeryError(t("bad_item", item=item))
    return store.product(data, name), int(qty)


def read_pickup(pickup):
    try:
        at = datetime.strptime(pickup, "%Y-%m-%dT%H:%M")
    except ValueError:
        raise store.BakeryError(t("bad_pickup", pickup=pickup))
    if at <= clock.now():
        raise store.BakeryError(t("past", pickup=pickup))
    return at.isoformat(timespec="minutes")


def place(data, name, pickup, items, note=""):
    customer = store.customer(data, name)
    pickup = read_pickup(pickup)
    rows = []
    for item in items:
        product, qty = read_item(data, item)
        if qty < 1:
            raise store.BakeryError(t("bad_item", item=item))
        rows.append({"product_id": product["id"], "qty": qty, "price_cents": product["price_cents"]})
    order = {
        "id": store.new_id(data["orders"]),
        "customer_id": customer["id"],
        "ordered_at": clock.stamp(),
        "pickup": pickup,
        "items": rows,
        "note": note,
        "status": "open",
        "collected_at": None,
    }
    data["orders"].append(order)
    store.log(data, "order", f"order {order['id']}, {customer['name']}, {', '.join(items)}")
    return t("ordered", id=order["id"], name=customer["name"], pickup=pickup, total=money.text(total(order)))


def cancel(data, order_id):
    order = store.open_order(data, order_id)
    order["status"] = "cancelled"
    store.log(data, "cancel", f"order {order_id}")
    return t("cancelled", id=order_id)


def collect(data, order_id):
    """Hand an order over. Only trade customers may take it before it is paid."""
    order = store.open_order(data, order_id)
    due = payments.due(data, order)
    if due > 0 and not store.by_id(data["customers"], order["customer_id"])["trade"]:
        raise store.BakeryError(t("not_paid", id=order_id, due=money.text(due)))
    order["status"] = "collected"
    order["collected_at"] = clock.stamp()
    store.log(data, "collect", f"order {order_id}")
    return t("collected", id=order_id)


def listing(data, day):
    lines = []
    for o in on_day(data, day):
        items = ", ".join(f"{i['qty']} {store.by_id(data['products'], i['product_id'])['name']}" for i in o["items"])
        line = t("order_line", id=o["id"], time=o["pickup"][11:], items=items, total=money.text(total(o)),
                 name=store.by_id(data["customers"], o["customer_id"])["name"], due=money.text(payments.due(data, o)))
        lines.append(f"{line} {t('order_note', note=o['note'])}" if o["note"] else line)
    return lines
