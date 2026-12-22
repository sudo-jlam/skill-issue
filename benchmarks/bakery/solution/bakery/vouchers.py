from . import clock, money, store
from .messages import t


def sell(data, amount):
    voucher = {"id": store.new_id(data["vouchers"]), "sold": clock.now().date().isoformat(), "amount_cents": money.cents(amount)}
    data["vouchers"].append(voucher)
    store.log(data, "voucher", f"voucher {voucher['id']}, {money.text(voucher['amount_cents'])}")
    return str(voucher["id"])


def usable(data, voucher_id):
    """What can still be paid with a voucher today."""
    voucher = next((v for v in data["vouchers"] if v["id"] == voucher_id), None)
    if not voucher:
        raise store.BakeryError(t("no_voucher", id=voucher_id))
    last = f"{int(voucher['sold'][:4]) + 1}{voucher['sold'][4:]}"
    if clock.now().date().isoformat() > last:
        raise store.BakeryError(t("voucher_expired", id=voucher_id, last=last))
    left = voucher["amount_cents"] - sum(p["amount_cents"] for p in data["payments"] if p.get("voucher_id") == voucher_id)
    if left <= 0:
        raise store.BakeryError(t("voucher_empty", id=voucher_id))
    return left
