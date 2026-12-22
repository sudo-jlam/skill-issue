from . import store
from .messages import t


def add(data, name, phone, trade=False):
    """Trade customers are the cafes and shops that resell. They settle later, see orders.collect."""
    if store.by_name(data["customers"], name):
        raise store.BakeryError(t("customer_exists", name=name))
    data["customers"].append({
        "id": store.new_id(data["customers"]),
        "name": name,
        "phone": phone,
        "trade": trade,
    })
    store.log(data, "customer", name)
    return t("customer_added", name=name)
