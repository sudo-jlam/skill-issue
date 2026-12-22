import os

MESSAGES = {
    "en": {
        "no_customer": "No customer called {name}.",
        "no_tool": "No tool {id}.",
        "no_rental": "No rental {id}.",
        "customer_exists": "There is already a customer called {name}.",
        "customer_added": "Added {name}.",
        "tool_added": "Added tool {id}: {name}.",
        "tool_line": "{id} {name} ({category}), {price} a day, deposit {deposit}: {state}",
        "tool_status": "{name}: {state}.",
        "not_possible": "Not possible, {name}: {state}.",
        "state_in": "in the shop",
        "state_out": "out",
        "state_repair": "in repair",
        "state_sold": "sold",
        "bad_days": "The number of days must be 1 or more.",
        "already_back": "Rental {id} is already back.",
        "went_out": "Rental {id}: {tool} to {name}, due {due}. To pay: rent {rent}, deposit {deposit}.",
        "extended": "Rental {id} is now due {due}. To pay: {rent}.",
        "came_back": "Rental {id} is back: {tool}. Deposit to hand back: {deposit}.",
        "kind_rent": "rent",
        "kind_deposit": "deposit",
        "kind_refund": "deposit back",
        "overdue": "{name} ({phone}): {tool}, due {due}",
        "till": "{day}: rent {rent}",
    },
    "es": {
        "no_customer": "No hay ningún cliente llamado {name}.",
        "no_tool": "No existe la herramienta {id}.",
        "no_rental": "No existe el alquiler {id}.",
        "customer_exists": "Ya hay un cliente llamado {name}.",
        "customer_added": "{name} está en la lista de clientes.",
        "tool_added": "Herramienta {id} añadida: {name}.",
        "tool_line": "{id} {name} ({category}), {price} al día, fianza {deposit}: {state}",
        "tool_status": "{name}: ahora {state}.",
        "not_possible": "No es posible, {name}: {state}.",
        "state_in": "en la tienda",
        "state_out": "alquilada",
        "state_repair": "en reparación",
        "state_sold": "vendida",
        "bad_days": "El número de días debe ser 1 o más.",
        "already_back": "El alquiler {id} ya está devuelto.",
        "went_out": "Alquiler {id}: {tool} para {name}, hasta el {due}. A pagar: alquiler {rent}, fianza {deposit}.",
        "extended": "El alquiler {id} llega ahora hasta el {due}. A pagar: {rent}.",
        "came_back": "Alquiler {id} devuelto: {tool}. Fianza a devolver: {deposit}.",
        "kind_rent": "alquiler",
        "kind_deposit": "fianza",
        "kind_refund": "fianza devuelta",
        "overdue": "{name} ({phone}): {tool}, para el {due}",
        "till": "{day}: alquileres {rent}",
    },
}


def t(key, **values):
    lang = MESSAGES.get(os.environ.get("RENTAL_LANG", "en"), MESSAGES["en"])
    return lang.get(key, MESSAGES["en"][key]).format(**values)
