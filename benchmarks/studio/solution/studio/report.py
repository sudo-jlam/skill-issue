from . import money
from .messages import t


def monthly(data, month):
    rows = [i for i in data["invoices"] if i["date"].startswith(month) and not i["void"]]
    billed = sum(i["amount_cents"] for i in rows)
    paid = sum(i["amount_cents"] for i in rows if i["paid"])
    owed = {}
    for i in rows:
        if not i["paid"]:
            owed[i["member_id"]] = owed.get(i["member_id"], 0) + i["amount_cents"]
    names = {m["id"]: m["name"] for m in data["members"]}
    return [t("report", month=month, billed=money.text(billed), paid=money.text(paid))] + [
        f"{names[who]} {money.text(cents)}" for who, cents in sorted(owed.items(), key=lambda x: -x[1])]
