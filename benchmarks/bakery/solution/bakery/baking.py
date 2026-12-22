from . import orders, payments, products, store


def todo(data, day):
    """What the baker has to make for a day: one total per product, but every cake order on its own line.
    Printed at night and pinned up next to the oven."""
    totals, cakes = {}, []
    for o in orders.on_day(data, day):
        if o["status"] != "open" or payments.paid(data, o) < o.get("deposit_cents", 0):
            continue
        name = store.by_id(data["customers"], o["customer_id"])["name"]
        for i in o["items"]:
            product = store.by_id(data["products"], i["product_id"])
            if product["category"] == "cake":
                cakes.append(f"{i['qty']} {product['name']}, {name}" + (f": {o['note']}" if o["note"] else ""))
            else:
                key = products.CATEGORIES.index(product["category"]), product["name"]
                totals[key] = totals.get(key, 0) + i["qty"]
    return [f"{qty} {name}" for (_, name), qty in sorted(totals.items())] + cakes
