from datetime import date, timedelta

from . import billing, clock, money, stock, store
from .messages import t

WARRANTY = timedelta(days=90)
LOAN_BIKES = 2


def checkin(data, bike_id, problem, estimate, due, warranty=None):
    bike = store.bike(data, bike_id)
    if any(j["bike_id"] == bike["id"] and j["status"] != "collected" for j in data["jobs"]):
        raise store.ShopError(t("already_here", model=bike["model"]))
    if warranty is not None:
        check_warranty(data, bike, warranty)
    job = {
        "id": store.new_id(data["jobs"]),
        "bike_id": bike["id"],
        "problem": problem,
        "opened": clock.today(),
        "estimate_cents": estimate,
        "due": due,
        "warranty": warranty,
        "status": "open",
        "done_on": None,
        "calls": [],
        "labour": [],
        "parts": [],
    }
    data["jobs"].append(job)
    store.log(data, "checkin", f"job {job['id']}, {bike['model']}")
    return t("checked_in", id=job["id"], model=bike["model"])


def check_warranty(data, bike, job_id):
    earlier = store.job(data, job_id, "collected")
    if earlier["bike_id"] != bike["id"]:
        raise store.ShopError(t("warranty_other_bike", id=job_id, model=bike["model"]))
    collected = next(s["date"] for s in data["sales"] if s["job_id"] == job_id)
    if date.fromisoformat(clock.today()) - date.fromisoformat(collected) > WARRANTY:
        raise store.ShopError(t("warranty_over", id=job_id, days=WARRANTY.days))


def agree(data, job_id, amount):
    """The customer said yes to a new amount."""
    job = store.job(data, job_id, "open")
    job["agreed_cents"] = amount
    store.log(data, "agree", f"job {job_id}, {money.text(amount)}")
    return t("agreed", id=job_id, amount=money.text(amount))


def lend(data, job_id):
    """Lend one of our bikes until this job is picked up."""
    job = store.job(data, job_id)
    if job["status"] == "collected":
        raise store.ShopError(t("wrong_status", id=job_id, status=t(job["status"])))
    owner = store.owner(data, store.bike(data, job["bike_id"]))
    out = [j for j in data["jobs"] if j.get("loan")]
    if any(store.owner(data, store.bike(data, j["bike_id"])) is owner for j in out):
        raise store.ShopError(t("has_loan", name=owner["name"]))
    if len(out) >= LOAN_BIKES:
        raise store.ShopError(t("no_loan_left", count=LOAN_BIKES))
    job["loan"] = True
    store.log(data, "lend", f"job {job_id}, {owner['name']}")
    return t("lent", name=owner["name"], id=job_id)


def labour(data, job_id, minutes):
    job = store.job(data, job_id, "open")
    job["labour"].append({"date": clock.today(), "minutes": minutes})
    billing.check_limit(job)
    store.log(data, "labour", f"job {job_id}, {minutes} min")
    return t("labour_added", id=job_id, minutes=minutes)


def use(data, job_id, code, count):
    job = store.job(data, job_id, "open")
    part = store.part(data, code)
    stock.move(data, part, -count, f"job {job_id}")
    job["parts"].append({"code": code, "name": part["name"], "count": count, "price_cents": part["price_cents"]})
    billing.check_limit(job)
    store.log(data, "use", f"job {job_id}, {code}, {count}")
    return t("part_used", id=job_id, name=part["name"], count=count)


def done(data, job_id):
    job = store.job(data, job_id, "open")
    job["status"] = "done"
    job["done_on"] = clock.today()
    store.log(data, "done", f"job {job_id}")
    owner = store.owner(data, store.bike(data, job["bike_id"]))
    return t("finished", id=job_id, name=owner["name"], phone=owner["phone"])


def called(data, job_id):
    job = store.job(data, job_id, "done")
    job["calls"].append(clock.today())
    store.log(data, "called", f"job {job_id}")
    return t("call_noted", name=store.owner(data, store.bike(data, job["bike_id"]))["name"], id=job_id)


def line(data, job):
    bike = store.bike(data, job["bike_id"])
    return t("job_line", id=job["id"], model=bike["model"], name=store.owner(data, bike)["name"],
             problem=job["problem"], due=job["due"] or "-", status=t(job["status"]))


def listing(data):
    """What to work on, the most urgent first: late jobs, then business customers, then the others."""
    def urgency(job):
        due = job["due"] or "9999-12-31"
        if due < clock.today():
            return 0, due
        return 1 if store.owner(data, store.bike(data, job["bike_id"]))["kind"] == "business" else 2, due

    return [line(data, j) for j in sorted((j for j in data["jobs"] if j["status"] == "open"), key=urgency)]


def history(data, bike_id):
    """Everything we ever did to one bike, with what was paid for it."""
    bike = store.bike(data, bike_id)
    paid = {s["job_id"]: money.text(s["amount_cents"]) for s in data["sales"]}
    return [f"{j['opened']} {j['problem']} {paid.get(j['id'], '-')}" for j in data["jobs"] if j["bike_id"] == bike["id"]]
