from . import store
from .messages import t


def add(data, name, phone, kind):
    if any(c["name"].lower() == name.lower() for c in data["customers"]):
        raise store.ShopError(t("name_taken", name=name))
    data["customers"].append({"id": store.new_id(data["customers"]), "name": name, "phone": phone, "kind": kind})
    store.log(data, "customer", name)
    return t("customer_added", name=name)


def add_bike(data, name, model):
    owner = store.customer(data, name)
    bike = {"id": store.new_id(data["bikes"]), "customer_id": owner["id"], "model": model}
    data["bikes"].append(bike)
    store.log(data, "bike", f"{owner['name']}, {model}")
    return t("bike_added", id=bike["id"], model=model, name=owner["name"])
