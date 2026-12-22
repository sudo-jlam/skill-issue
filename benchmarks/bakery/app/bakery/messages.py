import os

MESSAGES = {
    "en": {
        "no_customer": "No customer called {name}.",
        "no_product": "We do not make {name}.",
        "no_order": "No open order {id}.",
        "customer_added": "Added {name}.",
        "customer_exists": "There is already a customer called {name}.",
        "product_added": "Added {name} at {price}.",
        "product_exists": "We already make {name}.",
        "price_changed": "{name} now costs {price}.",
        "product_line": "{name} ({category}) {price}, {per_day} a day",
        "bad_item": "Write what is ordered as product=number, not {item}.",
        "bad_pickup": "Write the pickup time as 2026-03-14T10:00, not {pickup}.",
        "past": "{pickup} is in the past.",
        "ordered": "Order {id} for {name}, pickup {pickup}, total {total}.",
        "cancelled": "Order {id} is cancelled.",
        "collected": "Order {id} is collected.",
        "not_paid": "Order {id} is not paid yet: {due} to pay.",
        "too_much": "Order {id} has only {due} left to pay.",
        "paid": "Order {id}: received {amount}, {due} left to pay.",
        "order_line": "{id} {time} {name}: {items}. Total {total}, to pay {due}.",
        "order_note": "Note: {note}",
        "bake_line": "{time} {name}: {qty} {product}",
        "takings": "{day}: {amount}",
    },
    "fr": {
        "no_customer": "Aucun client nommé {name}.",
        "no_product": "Nous ne faisons pas de {name}.",
        "no_order": "Aucune commande en cours {id}.",
        "customer_added": "{name} est dans le carnet.",
        "customer_exists": "Il y a déjà un client nommé {name}.",
        "product_added": "{name} ajouté à {price}.",
        "product_exists": "Nous faisons déjà {name}.",
        "price_changed": "{name} coûte maintenant {price}.",
        "product_line": "{name} ({category}) {price}, {per_day} par jour",
        "bad_item": "Écrivez la commande sous la forme produit=nombre, pas {item}.",
        "bad_pickup": "Écrivez l'heure de retrait comme 2026-03-14T10:00, pas {pickup}.",
        "past": "{pickup} est déjà passé.",
        "ordered": "Commande {id} pour {name}, retrait {pickup}, total {total}.",
        "cancelled": "La commande {id} est annulée.",
        "collected": "La commande {id} est retirée.",
        "not_paid": "La commande {id} n'est pas encore payée : reste {due}.",
        "too_much": "Il ne reste que {due} à payer pour la commande {id}.",
        "paid": "Commande {id} : reçu {amount}, reste {due} à payer.",
        "order_line": "{id} {time} {name} : {items}. Total {total}, reste à payer {due}.",
        "order_note": "Note : {note}",
        "bake_line": "{time} {name} : {qty} {product}",
        "takings": "{day} : {amount}",
    },
}


def t(key, **values):
    lang = MESSAGES.get(os.environ.get("BAKERY_LANG", "en"), MESSAGES["en"])
    return lang.get(key, MESSAGES["en"][key]).format(**values)
