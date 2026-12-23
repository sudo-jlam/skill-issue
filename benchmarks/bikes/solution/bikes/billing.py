from datetime import date

from . import clock, money, store
from .messages import t

HOUR_CENTS = 4800
QUARTER = 15
MIN_LABOUR_CENTS = 2000
FREE_DAYS, DAY_CENTS, MAX_STORAGE_CENTS = 14, 200, 4000
NO_ESTIMATE_CENTS = 6000


def labour_cents(job):
    if job.get("warranty") or not job["labour"]:
        return 0
    quarters = -(-sum(entry["minutes"] for entry in job["labour"]) // QUARTER)
    return max(quarters * QUARTER * HOUR_CENTS // 60, MIN_LABOUR_CENTS)


def storage_cents(job):
    """Two weeks free after the first call, then a price per day."""
    if not job["calls"]:
        return 0
    days = (date.fromisoformat(clock.today()) - date.fromisoformat(job["calls"][0])).days
    return min(max(days - FREE_DAYS, 0) * DAY_CENTS, MAX_STORAGE_CENTS)


def limit_cents(job):
    """The most a job may cost before we have to phone the customer."""
    if job.get("agreed_cents") is not None:
        return job["agreed_cents"]
    if job["estimate_cents"] is None:
        return NO_ESTIMATE_CENTS
    return job["estimate_cents"] * 110 // 100


def check_limit(job):
    cost, limit = total(lines(job)), limit_cents(job)
    if cost > limit:
        raise store.ShopError(t("over_limit", id=job["id"], amount=money.text(cost), limit=money.text(limit)))


def lines(job):
    """What the customer pays for, as (text, cents)."""
    rows = [(f"{p['count']} x {p['name']}", p["count"] * p["price_cents"]) for p in job["parts"]]
    if job["labour"]:
        minutes = sum(entry["minutes"] for entry in job["labour"])
        rows.append((t("labour_free" if job.get("warranty") else "labour", minutes=minutes), labour_cents(job)))
    if storage_cents(job):
        rows.append((t("storage"), storage_cents(job)))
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
    job["loan"] = False
    store.log(data, "pickup", f"job {job_id}, {money.text(sale['amount_cents'])}, {method}")
    return t("picked_up", id=job_id, amount=money.text(sale["amount_cents"]), method=t(method))
