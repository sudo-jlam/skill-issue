from . import clock, money, store
from .messages import t


def record(data, rental, kind, amount):
    """One line per movement of money. Kinds: rent, deposit, refund (the deposit handed back, negative), late, damage."""
    return store.add(data["payments"], day=clock.today().isoformat(), rental_id=rental["id"],
                     customer_id=rental["customer_id"], kind=kind, amount_cents=amount)


def listing(data, name):
    customer = store.customer(data, name)
    return [
        f"{p['id']} {p['day']} {t('kind_' + p['kind'])} {money.text(p['amount_cents'])}"
        for p in data["payments"]
        if p["customer_id"] == customer["id"]
    ]
