from . import money
from .messages import t


def monthly(data, month):
    rows = [i for i in data["invoices"] if i["date"].startswith(month) and not i["void"]]
    billed = sum(i["amount_cents"] for i in rows)
    paid = sum(i["amount_cents"] for i in rows if i["paid"])
    return [t("report", month=month, billed=money.text(billed), paid=money.text(paid))]
