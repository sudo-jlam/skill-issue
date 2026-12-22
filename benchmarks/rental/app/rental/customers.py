from . import store
from .messages import t


def add(data, name, phone, trade=False):
    if any(c["name"].lower() == name.lower() for c in data["customers"]):
        raise store.RentalError(t("customer_exists", name=name))
    store.add(data["customers"], name=name, phone=phone, kind="trade" if trade else "private")
    store.log(data, "customer", name)
    return t("customer_added", name=name)
