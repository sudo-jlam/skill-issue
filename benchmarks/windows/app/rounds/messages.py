import os

MESSAGES = {
    "en": {
        "no_customer": "No customer {id}.",
        "has_left": "{name} is not a customer any more.",
        "customer_added": "Added customer {id}: {name}.",
        "customer_line": "{id} {name}, {address}, {village}, {phone}: {price} every {every} weeks, next {next}",
        "noted": "Noted for {name}.",
        "stopped": "{name} is off the round.",
        "restarted": "{name} is back on the round, first cleaning on {next}.",
        "house": "{id} {village}, {address}, {name}: {price}",
        "cleaned": "{name} is done: {price}. Next cleaning on {next}.",
        "skipped": "{name} is skipped. Next cleaning on {next}.",
        "month": "{month}: {count} cleanings, {amount}",
        "paid": "{name} paid {amount}, still owes {owed}.",
        "card_visit": "{date} cleaned by {cleaner}, {price}",
        "card_payment": "{date} paid {amount}, {method}",
        "owes": "Owes {amount}",
        "cash": "cash",
        "bank": "by bank",
        "tomorrow": "Hello {name}, we clean your windows tomorrow. The price is {price}.",
        "texts_sent": "{count} texts sent.",
    },
    "es": {
        "no_customer": "No hay ningún cliente {id}.",
        "has_left": "{name} ya no es cliente.",
        "customer_added": "Cliente {id} añadido: {name}.",
        "customer_line": "{id} {name}, {address}, {village}, {phone}: {price} cada {every} semanas, próxima {next}",
        "noted": "Anotado para {name}.",
        "stopped": "{name} ya no está en la ruta.",
        "restarted": "{name} vuelve a la ruta, primera limpieza el {next}.",
        "house": "{id} {village}, {address}, {name}: {price}",
        "cleaned": "{name} está hecho: {price}. Próxima limpieza el {next}.",
        "skipped": "{name} se salta esta vez. Próxima limpieza el {next}.",
        "month": "{month}: {count} limpiezas, {amount}",
        "paid": "{name} ha pagado {amount}, aún debe {owed}.",
        "card_visit": "{date} limpiado por {cleaner}, {price}",
        "card_payment": "{date} pagado {amount}, {method}",
        "owes": "Debe {amount}",
        "cash": "en efectivo",
        "bank": "por banco",
        "tomorrow": "Hola {name}, mañana limpiamos sus ventanas. El precio es {price}.",
        "texts_sent": "{count} mensajes enviados.",
    },
}


def t(key, **values):
    lang = MESSAGES.get(os.environ.get("ROUNDS_LANG", "en"), MESSAGES["en"])
    return lang.get(key, MESSAGES["en"][key]).format(**values)
