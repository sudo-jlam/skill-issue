from datetime import datetime, time, timedelta

from . import clock, money, payments, products, store
from .messages import t

RUSH_CENTS = 500
DEPOSIT_FROM_CENTS, DEPOSIT_PERCENT = 4000, 30
GIFT, GIFT_FROM_CENTS = "Croissant", 1000
REGULAR_ORDERS, REGULAR_PERIOD = 5, timedelta(days=30)


def total(order):
    return sum(i["qty"] * i["price_cents"] for i in order["items"]) + order.get("rush_cents", 0)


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


def check_in_time(pickup, has_cake):
    at = datetime.fromisoformat(pickup)
    if has_cake:
        last = datetime.combine(at.date() - timedelta(days=3), time(23, 59))
    else:
        last = datetime.combine(at.date() - timedelta(days=1), time(18, 0))
    if clock.now() > last:
        raise store.BakeryError(t("too_late", pickup=pickup, last=last.isoformat(timespec="minutes")))


def check_free(data, day, rows):
    """Refuse what goes over the part of the day's baking that can be ordered."""
    booked = [i for o in on_day(data, day) for i in o["items"]]
    for product in data["products"]:
        wanted = sum(i["qty"] for i in rows if i["product_id"] == product["id"])
        taken = sum(i["qty"] for i in booked if i["product_id"] == product["id"])
        free = max(products.for_orders(product, day) - taken, 0)
        if wanted > free:
            raise store.BakeryError(t("sold_out", free=free, name=product["name"], day=day))


def is_regular(data, customer):
    since = clock.now() - REGULAR_PERIOD
    collected = [o for o in data["orders"] if o["customer_id"] == customer["id"] and o["collected_at"]
                 and datetime.fromisoformat(o["collected_at"]) >= since]
    return not customer["trade"] and len(collected) >= REGULAR_ORDERS


def place(data, name, pickup, items, note="", rush=False):
    customer = store.customer(data, name)
    pickup = read_pickup(pickup)
    rows = []
    for item in items:
        product, qty = read_item(data, item)
        if qty < 1:
            raise store.BakeryError(t("bad_item", item=item))
        rows.append({"product_id": product["id"], "qty": qty, "price_cents": product["price_cents"]})
    if not rush:
        check_in_time(pickup, any(store.by_id(data["products"], r["product_id"])["category"] == "cake" for r in rows))
    check_free(data, pickup[:10], rows)
    order = {
        "id": store.new_id(data["orders"]),
        "customer_id": customer["id"],
        "ordered_at": clock.stamp(),
        "pickup": pickup,
        "items": rows,
        "note": note,
        "status": "open",
        "collected_at": None,
        "rush_cents": RUSH_CENTS if rush else 0,
    }
    amount = total(order)
    order["deposit_cents"] = amount * DEPOSIT_PERCENT // 100 if amount >= DEPOSIT_FROM_CENTS else 0
    gift = store.by_name(data["products"], GIFT)
    gift = gift if amount >= GIFT_FROM_CENTS and is_regular(data, customer) else None
    if gift:
        rows.append({"product_id": gift["id"], "qty": 1, "price_cents": 0, "gift": True})
    data["orders"].append(order)
    store.log(data, "order", f"order {order['id']}, {customer['name']}, {', '.join(items)}")
    answer = [t("ordered", id=order["id"], name=customer["name"], pickup=pickup, total=money.text(amount))]
    if order["deposit_cents"]:
        answer.append(t("deposit", amount=money.text(order["deposit_cents"])))
    if gift:
        answer.append(t("gift", name=gift["name"]))
    return answer


def change(data, order_id, item):
    """Set the number of one product. What was ordered before keeps its price, and the deposit stays as agreed."""
    order = store.open_order(data, order_id)
    day = order["pickup"][:10]
    if clock.stamp()[:10] >= day:
        raise store.BakeryError(t("change_too_late", id=order_id))
    product, qty = read_item(data, item)
    same = [i for i in order["items"] if i["product_id"] == product["id"] and not i.get("gift")]
    more = qty - sum(i["qty"] for i in same)
    if more > 0:
        check_free(data, day, [{"product_id": product["id"], "qty": more}])
    price = same[0]["price_cents"] if same else product["price_cents"]
    order["items"] = [i for i in order["items"] if i not in same]
    if qty:
        order["items"].insert(0, {"product_id": product["id"], "qty": qty, "price_cents": price})
    store.log(data, "change", f"order {order_id}, {item}")
    if all(i.get("gift") for i in order["items"]):
        return cancel(data, order_id)
    return t("changed", id=order_id, total=money.text(total(order)), due=money.text(payments.due(data, order)))


def cancel(data, order_id):
    order = store.open_order(data, order_id)
    order["status"] = "cancelled"
    payments.give_back(data, order)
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
