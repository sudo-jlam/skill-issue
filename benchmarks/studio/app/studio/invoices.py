from . import clock, money, store
from .messages import t


def bill(data, member, amount, reason, class_id):
    invoice = {
        "id": store.new_id(data["invoices"]),
        "member_id": member["id"],
        "class_id": class_id,
        "date": clock.now().date().isoformat(),
        "amount_cents": amount,
        "reason": reason,
        "paid": False,
        "void": False,
    }
    data["invoices"].append(invoice)
    return invoice


def void(data, member_id, class_id):
    """Drop what a member owes for a class. A paid invoice stays: refunds are done by hand."""
    for i in data["invoices"]:
        if i["member_id"] == member_id and i["class_id"] == class_id and not i["paid"]:
            i["void"] = True


def pay(data, invoice_id):
    for i in data["invoices"]:
        if i["id"] == int(invoice_id) and not i["void"]:
            i["paid"] = True
            store.log(data, "pay", f"invoice {invoice_id}")
            return t("paid", id=invoice_id)
    raise store.StudioError(t("no_invoice", id=invoice_id))


def listing(data, name=None):
    wanted = store.member(data, name)["id"] if name else None
    names = {m["id"]: m["name"] for m in data["members"]}
    return [
        f"{i['id']} {i['date']} {names[i['member_id']]} {money.text(i['amount_cents'])} {i['reason']} {'paid' if i['paid'] else 'open'}"
        for i in data["invoices"]
        if not i["void"] and wanted in (None, i["member_id"])
    ]
