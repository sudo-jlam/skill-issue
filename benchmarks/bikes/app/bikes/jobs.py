from . import clock, money, stock, store
from .messages import t


def checkin(data, bike_id, problem, estimate, due):
    bike = store.bike(data, bike_id)
    if any(j["bike_id"] == bike["id"] and j["status"] != "collected" for j in data["jobs"]):
        raise store.ShopError(t("already_here", model=bike["model"]))
    job = {
        "id": store.new_id(data["jobs"]),
        "bike_id": bike["id"],
        "problem": problem,
        "opened": clock.today(),
        "estimate_cents": estimate,
        "due": due,
        "status": "open",
        "done_on": None,
        "calls": [],
        "labour": [],
        "parts": [],
    }
    data["jobs"].append(job)
    store.log(data, "checkin", f"job {job['id']}, {bike['model']}")
    return t("checked_in", id=job["id"], model=bike["model"])


def labour(data, job_id, minutes):
    job = store.job(data, job_id, "open")
    job["labour"].append({"date": clock.today(), "minutes": minutes})
    store.log(data, "labour", f"job {job_id}, {minutes} min")
    return t("labour_added", id=job_id, minutes=minutes)


def use(data, job_id, code, count):
    job = store.job(data, job_id, "open")
    part = store.part(data, code)
    stock.move(data, part, -count, f"job {job_id}")
    job["parts"].append({"code": code, "name": part["name"], "count": count, "price_cents": part["price_cents"]})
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
    return [line(data, j) for j in data["jobs"]]


def history(data, bike_id):
    """Everything we ever did to one bike, with what was paid for it."""
    bike = store.bike(data, bike_id)
    paid = {s["job_id"]: money.text(s["amount_cents"]) for s in data["sales"]}
    return [f"{j['opened']} {j['problem']} {paid.get(j['id'], '-')}" for j in data["jobs"] if j["bike_id"] == bike["id"]]
