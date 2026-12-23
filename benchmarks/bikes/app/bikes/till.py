from . import money
from .messages import t


def day(data, date):
    sales = [s for s in data["sales"] if s["date"] == date]
    return [t("till", date=date, count=len(sales), amount=money.text(sum(s["amount_cents"] for s in sales)))]
