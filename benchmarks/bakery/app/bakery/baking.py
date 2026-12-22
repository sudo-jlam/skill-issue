from . import orders, store
from .messages import t


def todo(data, day):
    """What the baker has to make for a day. Printed at night and pinned up next to the oven."""
    lines = []
    for o in orders.on_day(data, day):
        if o["status"] != "open":
            continue
        name = store.by_id(data["customers"], o["customer_id"])["name"]
        for i in o["items"]:
            product = store.by_id(data["products"], i["product_id"])["name"]
            lines.append(t("bake_line", time=o["pickup"][11:], name=name, qty=i["qty"], product=product))
    return lines
