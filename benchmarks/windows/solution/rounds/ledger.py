from . import clock, money, store
from .messages import t


def owed(data, customer_id):
    """What the customer still has to pay, in cents. Below zero when they paid ahead."""
    cleaned = sum(v["price_cents"] for v in data["visits"] if v["customer_id"] == customer_id)
    return cleaned - sum(p["amount_cents"] for p in data["payments"] if p["customer_id"] == customer_id)


def too_much(data, customer):
    """Three cleanings not paid, or more: we stop going there."""
    return 0 < 3 * customer["price_cents"] <= owed(data, customer["id"])


def pay(data, customer_id, amount, method):
    row = store.customer(data, customer_id)
    data["payments"].append({
        "id": store.new_id(data["payments"]),
        "customer_id": row["id"],
        "date": clock.today(),
        "amount_cents": amount,
        "method": method,
    })
    store.log(data, "pay", f"{row['name']}, {money.text(amount)}, {method}")
    return t("paid", name=row["name"], amount=money.text(amount), owed=money.text(owed(data, row["id"])))


def balance(data, customer_id):
    return money.text(owed(data, store.customer(data, customer_id)["id"]))


def card(data, customer_id):
    """Everything between us and one customer, oldest first."""
    row = store.customer(data, customer_id)
    lines = [(v["date"], t("card_visit", date=v["date"], cleaner=v["cleaner"], price=money.text(v["price_cents"])))
             for v in data["visits"] if v["customer_id"] == row["id"]]
    lines += [(p["date"], t("card_payment", date=p["date"], amount=money.text(p["amount_cents"]), method=t(p["method"])))
              for p in data["payments"] if p["customer_id"] == row["id"]]
    return [line for _, line in sorted(lines, key=lambda x: x[0])] + [t("owes", amount=money.text(owed(data, row["id"])))]
