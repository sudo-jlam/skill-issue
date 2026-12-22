from . import money
from .messages import t


def day(data, wanted):
    rent = sum(p["amount_cents"] for p in data["payments"] if p["day"] == wanted and p["kind"] == "rent")
    return [t("till", day=wanted, rent=money.text(rent))]
