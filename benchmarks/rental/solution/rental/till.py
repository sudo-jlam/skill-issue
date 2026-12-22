from . import money
from .messages import t

CHANGE = 10000


def day(data, wanted):
    lines = [p for p in data["payments"] if p["day"] == wanted]
    rent = sum(p["amount_cents"] for p in lines if p["kind"] == "rent")
    by_transfer = {c["id"] for c in data["customers"] if c["kind"] == "trade"}
    drawer = CHANGE + sum(p["amount_cents"] for p in lines if p["customer_id"] not in by_transfer)
    return [t("till", day=wanted, rent=money.text(rent)), t("drawer", amount=money.text(drawer))]
