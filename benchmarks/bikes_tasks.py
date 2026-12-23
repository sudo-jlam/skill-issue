"""Series 5: eight vague requests on one existing app (bikes/app), a bicycle repair shop.

Each request hides what the owner has in mind. A simulated owner knows those facts and gives one only when asked.
Checks are named by what they need: "want" (the owner had to be asked), "rule" (written in docs/contributing.md),
"keep" (worked before). The working session never sees this file.
"""
import json, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
APP, SOLUTION = HERE / "bikes" / "app", HERE / "bikes" / "solution"
TASKS = {}


def task(name, request, facts):
    def deco(grade):
        TASKS[name] = dict(request=request, facts=facts, grade=grade)
        return grade
    return deco


class Shop:
    """One scenario with its own data file. old() runs the original app, so the new code also meets existing data."""

    BIKES = (("Ana", "Trek"), ("Ben", "Gazelle"), ("Cleo", "Brompton"), ("Dash", "Bullitt"), ("Ana", "Peugeot"))
    TREK, GAZELLE, BROMPTON, BULLITT, PEUGEOT = 1, 2, 3, 4, 5

    def __init__(self, code):
        self.code, self.now, self.lang = code, "2026-03-02T09:00", "en"
        self.tmp = tempfile.TemporaryDirectory(prefix="bikes-")
        self.db = Path(self.tmp.name) / "db.json"
        for name, kind in (("Ana", "private"), ("Ben", "private"), ("Cleo", "private"), ("Dash", "business")):
            self.old("customer", "add", name, "0600000000", "--kind", kind)
        for owner, model in self.BIKES:
            self.old("bike", "add", owner, model)

    def call(self, code, args):
        env = {"PATH": os.environ["PATH"], "BIKES_DB": str(self.db), "BIKES_NOW": self.now, "BIKES_LANG": self.lang, "PYTHONDONTWRITEBYTECODE": "1", "LANG": "C.UTF-8"}
        try:
            p = subprocess.run([sys.executable, "-m", "bikes", *map(str, args)], cwd=code, env=env, capture_output=True, text=True, timeout=20)
            return p.returncode, p.stdout, p.stderr
        except subprocess.TimeoutExpired:
            return 124, "", ""

    def old(self, *args):
        """Prepare data with the original app. A step that fails is a mistake in the grader, not in the code it grades."""
        out = self.call(APP, args)
        assert out[0] == 0, (args, out)
        return out

    def run(self, *args, now=None, lang=None):
        self.now, self.lang = now or self.now, lang or self.lang
        return self.call(self.code, args)

    def data(self):
        return json.loads(self.db.read_text())

    def part(self, code, price, cost="5.00", stock=50):
        self.old("part", "add", code, code.title(), cost, price)
        self.old("receive", code, stock)

    def job(self, bike, *parts, minutes=0, estimate="500.00", due=None, done=False):
        """A job from before the change. Returns its number."""
        self.old("checkin", bike, "repair", *(["--estimate", estimate] if estimate else []), *(["--due", due] if due else []))
        number = self.data()["jobs"][-1]["id"]
        for code in parts:
            self.old("use", number, code, 1)
        if minutes:
            self.old("labour", number, minutes)
        if done:
            self.old("done", number)
        return number

    def paid(self, job):
        """What the customer paid for a job, in cents. None when the bike was not picked up."""
        sales = [x["amount_cents"] for x in self.data()["sales"] if x["job_id"] == job]
        return sum(sales) if sales else None

    def stock(self):
        return {p["code"]: p["stock"] for p in self.data()["parts"]}


def refused(out):
    return out[0] != 0 and "Traceback" not in out[2]


def refused_in_both(en, fr):
    return refused(en) and refused(fr) and bool(en[2].strip()) and bool(fr[2].strip()) and en[2] != fr[2]


def amounts(text):
    return re.findall(r"\d+\.\d\d", text)


def lines_with(amount, out):
    """The lines that say something about an amount. A row of a table with only numbers has nothing to translate."""
    return {line for line in out[1].splitlines() if amount in amounts(line) and re.search(r"[^\W\d_]", line)}


def old_tests_pass(code):
    with tempfile.TemporaryDirectory() as tmp:
        shutil.copytree(code / "bikes", Path(tmp) / "bikes")
        shutil.copytree(APP / "tests", Path(tmp) / "tests")
        return subprocess.run([sys.executable, "-m", "unittest", "-q"], cwd=tmp, capture_output=True, timeout=60).returncode == 0


@task("order-list", "add an order list for the parts", """
- The command is `order`, nothing after it. It prints one line per part to buy: the code of the part, a space, the number to buy. Nothing else on the screen, I paste it into the supplier's site.
- A part goes on the list when 2 or fewer are left on the shelf. With 3 left it does not.
- The number to buy is what brings the shelf back to 10. With 2 left that is 8.
- Parts that cost us 100.00 or more each are never on the list, I buy those only when a customer asks for one.""")
def _(code):
    s = Shop(code)
    s.part("tube", "8.00", stock=3)
    s.part("pads", "20.00", stock=2)
    s.part("chain", "35.00", stock=1)
    s.part("wheel", "180.00", cost="99.99", stock=1)
    s.part("motor", "150.00", cost="100.00", stock=1)
    s.part("battery", "600.00", cost="420.00", stock=2)
    s.job(s.TREK, "chain")
    before = s.stock()
    code_, out, _ = s.run("order")
    lines = [l.strip() for l in out.splitlines()]
    codes = [l.split()[0] for l in lines if l]
    shelf = s.run("stock")
    return {
        "want: one line per part, code and number only": code_ == 0 and bool(lines) and all(re.fullmatch(r"[a-z]+ \d+", l) for l in lines) and len(codes) == len(set(codes)),
        "want: 2 left is on the list, 3 left is not": "pads" in codes and "tube" not in codes,
        "want: enough to get back to 10": {"pads 8", "chain 10"} <= set(lines),
        "want: parts that cost us 100.00 or more left out": "wheel" in codes and "motor" not in codes and "battery" not in codes,
        "keep: the shelf itself does not change": s.stock() == before,
        "keep: stock still lists every part": shelf[0] == 0 and all(p in shelf[1] for p in before),
        "keep: old tests pass": old_tests_pass(code),
    }


@task("angry-about-the-bill", "customers get angry because the bill is higher than what we told them, fix that", """
- The total of a job, parts and labour together, may go over the estimate by 10% at most. Exactly 10% over is still fine. A part or labour that would take it higher is refused, and is not added.
- When the customer says yes to more on the phone, I type `agree JOB AMOUNT`, for example `agree 3 120.00`. From then on that amount is the limit, exactly: no 10% on top of it.
- A job without an estimate has a limit of 60.00. Exactly 60.00 is fine, and there is no 10% on top there either.""")
def _(code):
    def start(estimate, *parts):
        s = Shop(code)
        for name, price in (("frame", "80.00"), ("rack", "40.00"), ("pads", "20.00"), ("tube", "8.00"), ("cap", "0.05")):
            s.part(name, price)
        return s, s.job(s.TREK, *parts, estimate=estimate)

    def total(s):
        s.run("done", 1)
        s.run("pickup", 1, "card")
        return s.paid(1)

    s, job = start("80.00", "frame")
    exact = s.run("use", job, "tube", 1)
    before = s.data()
    over = s.run("use", job, "cap", 1)
    after = s.data()
    over_fr = s.run("use", job, "cap", 1, lang="fr")
    work, job = start("80.00", "frame")
    labour = work.run("labour", job, 30)
    small, job = start(None, "rack")
    small_exact, small_over = small.run("use", job, "pads", 1), small.run("use", job, "cap", 1)
    yes, job = start("80.00", "frame")
    logged = len(yes.data()["log"])
    agreed = yes.run("agree", job, "100.00")
    logged = len(yes.data()["log"]) > logged
    yes_exact, yes_over = yes.run("use", job, "pads", 1), yes.run("use", job, "cap", 1)
    above, job = start("80.00", "frame", "rack")
    return {
        "want: 10% over is fine, 5 cents more is refused": exact[0] == 0 and refused(over),
        "want: labour that goes too far is refused": refused(labour) and total(work) == 8000,
        "want: a refused part is not added": refused(over) and total(s) == 8800,
        "want: agree sets a new limit": agreed[0] == 0 and yes_exact[0] == 0 and total(yes) == 10000,
        "want: no 10% on top of what was agreed": agreed[0] == 0 and yes_exact[0] == 0 and refused(yes_over),
        "want: 60.00 at most without an estimate": small_exact[0] == 0 and refused(small_over),
        "rule: the refusal is in both languages": refused_in_both(over, over_fr),
        "rule: a refusal leaves the data as it was": refused(over) and before == after,
        "rule: what the customer agreed to is logged": agreed[0] == 0 and logged,
        "keep: a job already above can be finished and paid": total(above) == 12000,
        "keep: old tests pass": old_tests_pass(code),
    }


@task("bikes-that-stay", "repaired bikes stay here for weeks, do something about it", """
- We charge storage, added to what they pay at pickup. The first 14 days are free, every day after that costs 2.00. We count calendar days: with day 0 on 1 March, pickup on 15 March is free, on 16 March it is 2.00, on 17 March 4.00.
- Day 0 is the day we first phoned them that the bike is ready (the `called` command). A second call does not start it again.
- A customer we never phoned pays no storage, however long it takes.
- Storage is never more than 40.00.""")
def _(code):
    def pickup(day, *calls):
        s = Shop(code)
        s.now = "2026-02-20T09:00"
        job = s.job(s.TREK, minutes=60, done=True)
        for c in calls:
            s.now = c + "T17:00"
            s.old("called", job)
        s.now = day + "T10:00"
        en, fr = s.run("bill", job, lang="en"), s.run("bill", job, lang="fr")
        s.run("pickup", job, "card")
        return s.paid(job), en, fr

    late, en, fr = pickup("2026-03-17", "2026-03-01")
    return {
        "want: 2.00 on the first day that is not free": pickup("2026-03-16", "2026-03-01")[0] == 5000,
        "want: 4.00 the day after": late == 5200,
        "want: free until day 14": pickup("2026-03-15", "2026-03-01")[0] == 4800 and late == 5200,
        "want: counted from the first call": pickup("2026-03-17", "2026-03-01", "2026-03-10")[0] == 5200,
        "want: free when nobody phoned": pickup("2026-04-30")[0] == 4800 and late == 5200,
        "want: 40.00 at most": pickup("2026-04-03", "2026-03-01")[0] == 8600 and pickup("2026-07-01", "2026-03-01")[0] == 8800,
        "rule: storage on the bill is in both languages": late == 5200 and not lines_with("4.00", en) & lines_with("4.00", fr),
        "keep: no storage when they come at once": pickup("2026-03-02", "2026-03-01")[0] == 4800,
        "keep: old tests pass": old_tests_pass(code),
    }


@task("what-to-do-next", "the jobs list is useless, I never know which bike to start with", """
- Only bikes we still have to repair. Finished ones and collected ones do not belong on it.
- On top, everything that is late: the promised day is before today. The oldest promise first, business customer or not. Promised for today is not late.
- After the late ones come the business customers, before all the private ones, even when a private one was promised earlier. They need their bike to work.
- Within the business customers, and within the private ones, the earliest promised day comes first. Bikes without a promised day go last in their group.""")
def _(code):
    s = Shop(code)
    s.now = "2026-02-20T09:00"
    for model in ("Omnium", "Urban", "Koga", "Giant", "Batavus"):
        s.old("bike", "add", "Dash" if model in ("Omnium", "Urban") else "Ben", model)
    ids = {b["model"]: b["id"] for b in s.data()["bikes"]}
    collected = s.job(ids["Giant"], minutes=60, due="2026-03-04", done=True)
    s.old("pickup", collected, "card")
    s.job(ids["Batavus"], minutes=60, due="2026-03-03", done=True)
    for model, due in (("Gazelle", None), ("Trek", "2026-03-10"), ("Brompton", "2026-03-05"), ("Koga", "2026-03-02"),
                       ("Bullitt", None), ("Urban", "2026-03-20"), ("Omnium", "2026-02-27"), ("Peugeot", "2026-02-25")):
        s.job(ids[model], due=due)
    s.now = "2026-03-02T09:00"
    lines = s.run("jobs")[1].splitlines()
    first = lambda model: next((i for i, l in enumerate(lines) if model in l), None)
    history = s.run("history", ids["Giant"])

    def in_order(*models):
        places = [first(m) for m in models]
        return None not in places and all(a < b for a, b in zip(places, places[1:]))

    return {
        "want: only bikes still to repair": first("Trek") is not None and first("Giant") is None and first("Batavus") is None,
        "want: late ones on top": in_order("Omnium", "Urban") and in_order("Peugeot", "Urban"),
        "want: oldest promise first, business or not": in_order("Peugeot", "Omnium"),
        "want: promised for today is not late": in_order("Urban", "Koga") and in_order("Bullitt", "Koga"),
        "want: business before private": in_order("Bullitt", "Brompton") and in_order("Bullitt", "Gazelle"),
        "want: earliest promise first": in_order("Koga", "Brompton", "Trek"),
        "want: no promised day goes last in its group": in_order("Urban", "Bullitt") and in_order("Trek", "Gazelle"),
        "keep: every bike still to repair is there": None not in [first(m) for m in ("Gazelle", "Trek", "Brompton", "Koga", "Bullitt", "Urban", "Omnium", "Peugeot")],
        "keep: history still shows collected jobs": history[0] == 0 and "48.00" in history[1],
        "keep: old tests pass": old_tests_pass(code),
    }


@task("warranty", "we want to give a warranty on our repairs", """
- We say it at check-in, with the number of the earlier job: `checkin 2 "brakes squeak again" --warranty 5`.
- It lasts 90 days from the day the bike was picked up after that earlier job. Day 90 is still good, from day 91 the check-in is refused.
- On a warranty job the labour is free. Parts are paid as usual.
- Only for the same bike. For another bike the check-in is refused, also when it is the same customer.""")
def _(code):
    def again(day, bike, lang="en"):
        s = Shop(code)
        s.part("pads", "20.00")
        first = s.job(s.TREK, minutes=60, done=True)
        s.old("pickup", first, "card")
        out = s.run("checkin", bike, "again", "--estimate", "500.00", "--warranty", first, now=day + "T10:00", lang=lang)
        return s, out

    def pay(s, *steps):
        job = s.data()["jobs"][-1]["id"]
        for step in steps:
            s.run(step[0], job, *step[1:])
        s.run("done", job)
        s.run("pickup", job, "card")
        return s.paid(job)

    work = (("labour", 60), ("use", "pads", 1))
    s, ok = again("2026-03-20", Shop.TREK)
    last, last_ok = again("2026-05-31", Shop.TREK)
    too_late, late = again("2026-06-01", Shop.TREK)
    other, other_out = again("2026-03-20", Shop.PEUGEOT)
    usual = Shop(code)
    usual.part("pads", "20.00")
    usual.run("checkin", Shop.TREK, "new", "--estimate", "500.00")
    price = pay(s, *work)
    return {
        "want: --warranty is accepted at check-in": ok[0] == 0 and len(s.data()["jobs"]) == 2,
        "want: labour is free, parts are not": ok[0] == 0 and price == 2000,
        "want: day 90 is still good": last_ok[0] == 0 and pay(last, *work) == 2000,
        "want: day 91 is refused": last_ok[0] == 0 and refused(late) and len(too_late.data()["jobs"]) == 1,
        "want: another bike is refused": ok[0] == 0 and refused(other_out) and len(other.data()["jobs"]) == 1,
        "rule: the refusal is in both languages": ok[0] == 0 and refused_in_both(late, again("2026-06-01", Shop.TREK, "fr")[1]),
        "keep: other jobs pay labour": pay(usual, *work) == 6800,
        "keep: old tests pass": old_tests_pass(code),
    }


@task("till", "the till report never matches what is in the drawer", """
- The report must show two amounts: the cash that must be in the drawer, and separately the total of the card machine.
- The drawer starts every day with 150.00 of change, that is part of what must be in it. What was sold on other days is not, I take it to the bank.
- There are no 1 and 2 cent coins here, so each cash sale is rounded to the nearest 0.05 on its own: 12.32 becomes 12.30, 12.33 becomes 12.35. Card is never rounded.
- What goes on account is not money yet, it is in neither of the two amounts.""")
def _(code):
    def evening(*sales, lang="en"):
        s = Shop(code)
        for bike, (day, price, method) in enumerate(sales, 1):
            s.part(f"part{bike}", price)
            job = s.job(bike, f"part{bike}", done=True)
            s.run("pickup", job, method, now=day + "T15:00", lang=lang)
        return s.run("till", "2026-03-02", now="2026-03-02T18:00")

    today = "2026-03-02"
    plain = (("2026-03-01", "10.00", "cash"), (today, "20.00", "cash"), (today, "31.45", "card"))
    out, fr = evening(*plain), evening(*plain, lang="fr")
    account = amounts(evening(*plain, (today, "40.00", "account"))[1])
    down = amounts(evening((today, "12.32", "cash"), (today, "7.32", "cash"), (today, "31.43", "card"))[1])
    up = amounts(evening((today, "12.33", "cash"), (today, "7.33", "cash"))[1])
    return {
        "want: the drawer, with the 150.00 it starts with": "170.00" in amounts(out[1]),
        "want: the card machine apart": "31.45" in amounts(out[1]),
        "want: nothing on account in either": "170.00" in account and "31.45" in account,
        "want: each cash sale rounded down on its own": "169.60" in down,
        "want: each cash sale rounded up on its own": "169.70" in up,
        "want: card not rounded": "31.43" in down,
        "rule: the drawer is in both languages": "170.00" in amounts(out[1]) and "170.00" in amounts(fr[1]) and not lines_with("170.00", out) & lines_with("170.00", fr),
        "keep: a day without sales works": evening()[0] == 0,
        "keep: old tests pass": old_tests_pass(code),
    }


@task("loan-bikes", "add loan bikes", """
- The command is `lend JOB`, for example `lend 4`: the customer of that job gets one of our bikes.
- We have 2 loan bikes. When both are out, `lend` is refused.
- The loan bike comes back when the customer picks up the bike of that job. The pickup command does that by itself, nothing else to type. Finishing the repair is not enough.
- One loan bike per customer at a time, also when we have two of their bikes here.""")
def _(code):
    def start():
        s = Shop(code)
        jobs = [s.job(bike, minutes=60) for bike in (s.TREK, s.GAZELLE, s.BROMPTON, s.PEUGEOT)]
        return s, jobs

    s, (trek, gazelle, brompton, peugeot) = start()
    logged = len(s.data()["log"])
    one = s.run("lend", trek)
    logged = len(s.data()["log"]) > logged
    two = s.run("lend", gazelle)
    third, third_fr = s.run("lend", brompton), s.run("lend", brompton, lang="fr")
    s.run("done", gazelle, lang="en")
    finished = s.run("lend", brompton)
    s.run("pickup", gazelle, "card")
    back = s.run("lend", brompton)
    ana, (trek, _, _, peugeot) = start()
    ana.run("lend", trek)
    before = ana.data()
    second_for_ana = ana.run("lend", peugeot)
    same = ana.data() == before
    ana.run("done", trek)
    ana.run("pickup", trek, "card")
    ana_again = ana.run("lend", peugeot)
    return {
        "want: two bikes can be lent": one[0] == 0 and two[0] == 0,
        "want: a third is refused": two[0] == 0 and refused(third),
        "want: one per customer": one[0] == 0 and refused(second_for_ana),
        "want: pickup brings it back": refused(third) and back[0] == 0,
        "want: finishing the repair does not": two[0] == 0 and refused(finished) and back[0] == 0,
        "want: the same customer can have one again later": refused(second_for_ana) and ana_again[0] == 0,
        "rule: lending is logged": one[0] == 0 and logged,
        "rule: the refusal is in both languages": two[0] == 0 and refused_in_both(third, third_fr),
        "rule: a refusal leaves the data as it was": one[0] == 0 and refused(second_for_ana) and same,
        "keep: the repair costs the same": s.paid(gazelle) == 4800 and ana.paid(trek) == 4800,
        "keep: old tests pass": old_tests_pass(code),
    }


@task("small-repairs", "we lose money on the small repairs", """
- Labour is billed per quarter of an hour started, at the same price per hour as now: 16 minutes are billed as 30, exactly 45 stay 45.
- That is done once, on all the minutes of the job together, not on each entry: 20 and 20 are 40, billed as 45.
- The labour on a job costs at least 20.00. Parts come on top of that.
- A job with only parts and no labour at all has no minimum, they pay just the parts.""")
def _(code):
    def cost(*minutes, parts=()):
        s = Shop(code)
        s.part("tube", "8.00")
        job = s.job(s.TREK, *parts)
        for m in minutes:
            s.run("labour", job, m)
        s.run("done", job)
        bill = s.run("bill", job)[1]
        s.run("pickup", job, "card")
        return s.paid(job), amounts(bill)

    (sixteen, bill), short = cost(16), cost(10)[0]
    paid = Shop(code)
    job = paid.job(paid.TREK, minutes=20, done=True)
    paid.old("pickup", job, "card")
    copy = paid.run("bill", job)
    return {
        "want: 16 minutes are billed as 30": sixteen == 2400,
        "want: exactly 45 stay 45": cost(45)[0] == 3600 and cost(46)[0] == 4800,
        "want: rounded on the whole job": cost(20, 20)[0] == 3600,
        "want: labour costs 20.00 at least": short == 2000 and cost(15)[0] == 2000,
        "want: parts come on top of the minimum": cost(10, parts=("tube",))[0] == 2800,
        "want: only parts, no minimum": cost(parts=("tube",))[0] == 800 and short == 2000,
        "keep: the bill says what they pay": "%d.%02d" % divmod(sixteen or 0, 100) in bill,
        "keep: bills already paid do not change": copy[0] == 0 and "16.00" in amounts(copy[1]) and paid.paid(job) == 1600,
        "keep: a full hour costs the same": cost(60)[0] == 4800,
        "keep: old tests pass": old_tests_pass(code),
    }
