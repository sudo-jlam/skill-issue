from . import money, store
from .messages import t

CATEGORIES = ["bread", "pastry", "cake"]


def add(data, name, category, price, per_day):
    if store.by_name(data["products"], name):
        raise store.BakeryError(t("product_exists", name=name))
    data["products"].append({
        "id": store.new_id(data["products"]),
        "name": name,
        "category": category,
        "price_cents": money.cents(price),
        "per_day": per_day,
    })
    store.log(data, "product", name)
    return t("product_added", name=name, price=price)


def set_price(data, name, price):
    p = store.product(data, name)
    old, p["price_cents"] = p["price_cents"], money.cents(price)
    store.log(data, "price", f"{p['name']}, {money.text(old)} to {money.text(p['price_cents'])}")
    return t("price_changed", name=p["name"], price=money.text(p["price_cents"]))


def listing(data):
    return [
        t("product_line", name=p["name"], category=p["category"], price=money.text(p["price_cents"]), per_day=p["per_day"])
        for p in data["products"]
    ]
