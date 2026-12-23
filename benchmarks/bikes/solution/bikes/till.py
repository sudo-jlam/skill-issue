from . import money
from .messages import t


FLOAT_CENTS = 15000


def in_coins(cents):
    """The nearest 0.05: there are no smaller coins in the drawer."""
    return (cents + 2) // 5 * 5


def day(data, date):
    sales = [s for s in data["sales"] if s["date"] == date]
    drawer = FLOAT_CENTS + sum(in_coins(s["amount_cents"]) for s in sales if s["method"] == "cash")
    card = sum(s["amount_cents"] for s in sales if s["method"] == "card")
    return [t("till", date=date, count=len(sales), amount=money.text(sum(s["amount_cents"] for s in sales))),
            t("till_drawer", amount=money.text(drawer)), t("till_card", amount=money.text(card))]
