from . import clock, money, store
from .messages import t

HOUR_CENTS = 4800


def labour_cents(job):
    return sum(entry["minutes"] for entry in job["labour"]) * HOUR_CENTS // 60


def lines(job):
    """What the customer pays for, as (text, cents)."""
    rows = [(f"{p['count']} x {p['name']}", p["count"] * p["price_cents"]) for p in job["parts"]]
    if job["labour"]:
        minutes = sum(entry["minutes"] for entry in job["labour"])
        rows.append((t("labour", minutes=minutes), labour_cents(job)))
    return rows


def total(rows):
    return sum(cents for _, cents in rows)


def bill(data, job_id):
    """The bill so far, or a copy of the one that was paid."""
    job = store.job(data, job_id)
    sale = next((s for s in data["sales"] if s["job_id"] == job_id), None)
    rows = sale["lines"] if sale else lines(job)
    return [f"{text} {money.text(cents)}" for text, cents in rows] + [t("total", amount=money.text(total(rows)))]


def pickup(data, job_id, method):
    job = store.job(data, job_id, "done")
    rows = lines(job)
    sale = {
        "id": store.new_id(data["sales"]),
        "job_id": job_id,
        "date": clock.today(),
        "method": method,
        "amount_cents": total(rows),
        "lines": rows,
    }
    data["sales"].append(sale)
    job["status"] = "collected"
    store.log(data, "pickup", f"job {job_id}, {money.text(sale['amount_cents'])}, {method}")
    return t("picked_up", id=job_id, amount=money.text(sale["amount_cents"]), method=t(method))
