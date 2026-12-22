import os

MESSAGES = {
    "en": {
        "no_member": "No member called {name}.",
        "no_class": "No class {id}.",
        "member_added": "Added {name}.",
        "tagged": "Tagged {name}: {tag}.",
        "class_added": "Added class {id}: {title}.",
        "booked": "{name} is booked for {title}.",
        "already": "{name} is already booked for {title}.",
        "full": "{title} is full.",
        "closed": "{title} is cancelled.",
        "not_booked": "{name} is not booked for {title}.",
        "cancelled": "{name} is no longer booked for {title}.",
        "class_cancelled": "{title} is cancelled, {count} people to tell.",
        "paid": "Invoice {id} is paid.",
        "no_invoice": "No invoice {id}.",
        "report": "{month}: billed {billed}, paid {paid}",
        "reminder": "{name} <{email}>: {title} at {starts}",
        "cleaned": "Removed {count} old records.",
        "waiting": "{title} is full, {name} is on the waiting list.",
        "too_many": "{name} already has {count} coming classes.",
        "late_fee": "Late cancellation: {amount} is due.",
    },
    "fr": {
        "no_member": "Aucun membre nommé {name}.",
        "no_class": "Aucun cours {id}.",
        "member_added": "{name} est inscrit.",
        "tagged": "{name} porte l'étiquette {tag}.",
        "class_added": "Cours {id} créé : {title}.",
        "booked": "{name} a une place pour {title}.",
        "already": "{name} a déjà une place pour {title}.",
        "full": "{title} est complet.",
        "closed": "{title} est annulé.",
        "not_booked": "{name} n'a pas de place pour {title}.",
        "cancelled": "{name} n'a plus de place pour {title}.",
        "class_cancelled": "{title} est annulé, {count} personnes à prévenir.",
        "paid": "La facture {id} est payée.",
        "no_invoice": "Aucune facture {id}.",
        "report": "{month} : facturé {billed}, payé {paid}",
        "reminder": "{name} <{email}> : {title} le {starts}",
        "cleaned": "{count} anciens éléments supprimés.",
        "waiting": "{title} est complet, {name} est sur la liste d'attente.",
        "too_many": "{name} a déjà {count} cours à venir.",
        "late_fee": "Annulation tardive : {amount} à payer.",
    },
}


def t(key, **values):
    lang = MESSAGES.get(os.environ.get("STUDIO_LANG", "en"), MESSAGES["en"])
    return lang.get(key, MESSAGES["en"][key]).format(**values)
