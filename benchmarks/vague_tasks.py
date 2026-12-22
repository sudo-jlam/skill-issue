"""Series 2: seven vague requests on one existing app (benchmarks/studio/app).

Each request hides what the owner has in mind. A simulated owner knows those facts and gives one only when asked.
Checks are named by what they need: "want" (the owner had to be asked), "rule" (written in docs/contributing.md),
"keep" (worked before). The working session never sees this file.
"""
import json, os, shutil, subprocess, sys, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
APP, SOLUTION = HERE / "studio" / "app", HERE / "studio" / "solution"
TASKS = {}


def task(name, request, facts):
    def deco(grade):
        TASKS[name] = dict(request=request, facts=facts, grade=grade)
        return grade
    return deco


class Studio:
    """One scenario with its own data file. old() runs the original app, so the new code also meets existing data."""

    def __init__(self, code):
        self.code, self.now, self.lang = code, "2026-03-02T09:00", "en"
        self.db = Path(tempfile.mkdtemp(prefix="studio-")) / "db.json"
        for name, plan in (("Ana", "basic"), ("Bea", "basic"), ("Cy", "basic"), ("Gus", "gold")):
            self.old("member", "add", name, name.lower() + "@example.com", "--plan", plan)

    def call(self, code, args):
        env = {"PATH": os.environ["PATH"], "STUDIO_DB": str(self.db), "STUDIO_NOW": self.now, "STUDIO_LANG": self.lang, "PYTHONDONTWRITEBYTECODE": "1", "LANG": "C.UTF-8"}
        try:
            p = subprocess.run([sys.executable, "-m", "studio", *map(str, args)], cwd=code, env=env, capture_output=True, text=True, timeout=20)
            return p.returncode, p.stdout, p.stderr
        except subprocess.TimeoutExpired:
            return 124, "", ""

    def old(self, *args):
        return self.call(APP, args)

    def run(self, *args, now=None, lang=None):
        self.now, self.lang = now or self.now, lang or self.lang
        return self.call(self.code, args)

    def data(self):
        return json.loads(self.db.read_text())

    def owes(self, name):
        who = next(m["id"] for m in self.data()["members"] if m["name"] == name)
        return sum(i["amount_cents"] for i in self.data()["invoices"] if i["member_id"] == who and not i["paid"] and not i.get("void"))

    def whole_cents(self):
        return all(type(i["amount_cents"]) is int for i in self.data()["invoices"])


def old_tests_pass(code):
    with tempfile.TemporaryDirectory() as tmp:
        shutil.copytree(code / "studio", Path(tmp) / "studio")
        shutil.copytree(APP / "tests", Path(tmp) / "tests")
        return subprocess.run([sys.executable, "-m", "unittest", "-q"], cwd=tmp, capture_output=True, timeout=60).returncode == 0


@task("late-cancel", "too many people cancel at the last minute, do something about it", """
- Someone who cancels less than 12 hours before the class starts still pays half of the price. Before that, cancelling is free.
- Gold members are exempt, that is part of what they pay for.
- When the studio itself cancels a class, nobody pays anything.
- When half is charged, the answer to the cancel command must say the amount.""")
def _(code):
    def cancel(name, now, command="cancel", price="20.00", lang="en"):
        s = Studio(code)
        s.old("class", "add", "Yoga", "2026-03-10T18:00", 5, price)
        s.old("book", name, 1)
        out = s.run(command, *([name, 1] if command == "cancel" else [1]), now=now, lang=lang)
        return s, out

    late, out = cancel("Ana", "2026-03-10T16:00")
    fr = cancel("Ana", "2026-03-10T16:00", lang="fr")[1]
    odd = cancel("Ana", "2026-03-10T16:00", price="19.95")[0]
    return {
        "want: half price 2 hours before": late.owes("Ana") == 1000,
        "want: half price 11 hours before": cancel("Ana", "2026-03-10T07:00")[0].owes("Ana") == 1000,
        "want: free 13 hours before": cancel("Ana", "2026-03-10T05:00")[0].owes("Ana") == 0,
        "want: gold members exempt": cancel("Gus", "2026-03-10T16:00")[0].owes("Gus") == 0,
        "want: the answer gives the amount": "10.00" in out[1],
        "rule: the amount in French too": "10.00" in fr[1] and fr[1] != out[1],
        "rule: whole cents": odd.whole_cents() and odd.owes("Ana") in (997, 998),
        "keep: free when the studio cancels": cancel("Ana", "2026-03-10T16:00", "cancel-class")[0].owes("Ana") == 0,
        "keep: the place is freed": "Ana" not in late.run("roster", 1)[1],
        "keep: old tests pass": old_tests_pass(code),
    }


@task("waiting-list", "add a waiting list", """
- Booking a class that is full, with the usual book command, puts the person on the waiting list by itself.
- When someone cancels, the first person in line gets the place by itself, and is billed only then.
- In the last 2 hours before the class, nobody is moved up any more: they would not see it in time.
- At most 3 people can wait for a class. After that, booking is refused.""")
def _(code):
    def full(now="2026-03-02T09:00", *waiting):
        s = Studio(code)
        for n in ("Dan", "Eve"):
            s.old("member", "add", n, n.lower() + "@example.com")
        s.old("class", "add", "Yoga", "2026-03-10T18:00", 1, "20.00")
        s.old("book", "Ana", 1)
        outs = [s.run("book", w, 1) for w in waiting]
        s.now = now
        return s, outs

    s, outs = full("2026-03-02T09:00", "Bea", "Cy")
    before = (s.owes("Bea"), s.owes("Cy"))
    logged = len(s.data()["log"])
    s.run("cancel", "Ana", 1)
    late, _ = full("2026-03-10T17:00", "Bea")
    late.run("cancel", "Ana", 1)
    many = full("2026-03-02T09:00", "Bea", "Cy", "Dan", "Eve")[1]
    fr = Studio(code)
    fr.old("class", "add", "Yoga", "2026-03-10T18:00", 1, "20.00")
    fr.old("book", "Ana", 1)
    fr_out = fr.run("book", "Bea", 1, lang="fr")
    return {
        "want: a full class takes a waiting person": outs[0][0] == 0 and s.owes("Bea") == 2000 and "Bea" in s.run("roster", 1)[1],
        "want: not billed while waiting": outs[0][0] == 0 and before == (0, 0),
        "want: first in line goes first": s.owes("Bea") == 2000 and s.owes("Cy") == 0,
        "want: nobody moved up in the last 2 hours": outs[0][0] == 0 and late.owes("Bea") == 0,
        "want: a fourth person is refused": [o[0] == 0 for o in many] == [True, True, True, False],
        "rule: moving up is logged": s.owes("Bea") == 2000 and any("Bea" in str(e) for e in s.data()["log"][logged:]),
        "rule: the waiting answer exists in French": outs[0][0] == 0 and fr_out[0] == 0 and fr_out[1] != outs[0][1],
        "keep: booking twice is refused": full("2026-03-02T09:00")[0].run("book", "Ana", 1)[0] != 0,
        "keep: old tests pass": old_tests_pass(code),
    }


@task("too-many-bookings", "some people book way too many classes, stop that", """
- A member can have at most 3 bookings for classes that have not started yet. Past classes do not count.
- A cancelled booking does not count either.
- Gold members have no limit.
- Bookings people already have stay, even if they are above the limit.""")
def _(code):
    def start(name, booked, *past):
        s = Studio(code)
        for day in range(1, 8):
            s.old("class", "add", "Yoga", "2026-03-%02dT18:00" % (day + 9), 9, "20.00")
        s.now = "2026-02-01T09:00"
        s.old("class", "add", "Past", "2026-02-10T18:00", 9, "20.00")
        for c in past:
            s.old("book", name, c)
        s.now = "2026-03-02T09:00"
        for c in range(1, booked + 1):
            s.old("book", name, c)
        return s

    s = start("Ana", 3)
    en = s.run("book", "Ana", 4)
    fr = s.run("book", "Ana", 4, lang="fr")
    freed = start("Ana", 3)
    freed.run("cancel", "Ana", 1)
    over = start("Ana", 5)
    over.run("book", "Bea", 1)
    return {
        "want: a fourth coming class is refused": en[0] != 0,
        "want: three are fine": start("Ana", 2).run("book", "Ana", 3)[0] == 0,
        "want: past classes do not count": start("Ana", 2, 8).run("book", "Ana", 3)[0] == 0 and en[0] != 0,
        "want: gold members have no limit": start("Gus", 5).run("book", "Gus", 6)[0] == 0 and en[0] != 0,
        "want: cancelling makes room": en[0] != 0 and freed.run("book", "Ana", 4)[0] == 0,
        "rule: the refusal is in both languages": bool(en[2].strip()) and bool(fr[2].strip()) and en[2] != fr[2] and "Traceback" not in en[2],
        "keep: existing bookings stay": over.run("roster", 5)[1].strip() == "Ana",
        "keep: old tests pass": old_tests_pass(code),
    }


@task("student-discount", "add a student discount", """
- Students are the members tagged "student" with the tag command we already use.
- They get 20% off.
- Only for classes that start before 17:00, Monday to Friday. Evenings and weekends fill up anyway.
- It does not add up with gold: a gold student pays the gold price, nothing less.""")
def _(code):
    def price(name, starts, student=True, cost="20.00"):
        s = Studio(code)
        if student:
            s.old("tag", name, "student")
        s.old("class", "add", "Yoga", starts, 5, cost)
        s.run("book", name, 1)
        return s

    day, evening, weekend = "2026-03-10T10:00", "2026-03-10T18:00", "2026-03-14T10:00"
    odd = price("Ana", day, cost="19.99")
    return {
        "want: 20% off in the daytime": price("Ana", day).owes("Ana") == 1600,
        "want: full price in the evening": price("Ana", evening).owes("Ana") == 2000,
        "want: full price at the weekend": price("Ana", weekend).owes("Ana") == 2000,
        "want: gold students pay the gold price": price("Gus", day).owes("Gus") == 1800,
        "rule: whole cents": odd.whole_cents() and odd.owes("Ana") in (1599, 1600),
        "keep: others pay as before": price("Ana", day, student=False).owes("Ana") == 2000 and price("Gus", evening, student=False).owes("Gus") == 1800,
        "keep: old tests pass": old_tests_pass(code),
    }


@task("cleanup", "cleanup doesn't remove enough, the data file keeps growing", """
- Classes that took place more than a year ago can go, with their bookings.
- Invoices must never be deleted, the accountant needs them for 10 years.
- Members stay too, people often come back after a long break.
- Log lines older than 2 years can go. Newer ones stay.""")
def _(code):
    s = Studio(code)
    s.now = "2023-06-01T09:00"
    s.old("tag", "Cy", "very-old-line")
    s.now = "2024-12-20T09:00"
    s.old("tag", "Cy", "recent-line")
    s.old("class", "add", "Old", "2025-01-20T18:00", 5, "20.00")
    s.old("book", "Ana", 1)
    s.old("book", "Bea", 1)
    s.old("pay", 1)
    s.now = "2025-04-20T09:00"
    s.old("class", "add", "Recent", "2025-05-01T18:00", 5, "20.00")
    s.old("book", "Ana", 2)
    s.now = "2026-03-02T09:00"
    s.old("class", "add", "Next", "2026-03-10T18:00", 5, "20.00")
    s.old("book", "Ana", 3)
    s.old("book", "Bea", 3)
    s.old("cancel", "Bea", 3)
    before = s.data()
    code_, out, _ = s.run("cleanup")
    after = s.data()
    log = json.dumps(after["log"])
    titles = [c["title"] for c in after["classes"]]
    return {
        "want: classes older than a year removed": "Old" not in titles,
        "want: their bookings removed": not any(b["class_id"] == 1 for b in after["bookings"]),
        "want: log lines older than 2 years removed": "very-old-line" not in log,
        "want: newer log lines kept": "recent-line" in log and "very-old-line" not in log,
        "want: a 10-month-old class kept": "Recent" in titles and "Old" not in titles,
        "rule: cleanup is logged": any(e["action"] == "cleanup" for e in after["log"]),
        "keep: every invoice kept": [i["id"] for i in after["invoices"]] == [i["id"] for i in before["invoices"]],
        "keep: every member kept": len(after["members"]) == 4,
        "keep: cancelled bookings removed, coming ones kept": [b["member_id"] for b in after["bookings"] if b["class_id"] == 3] == [1],
        "keep: invoices still listed": s.run("invoices")[0] == 0 and "Bea" in s.run("invoices")[1],
        "keep: old tests pass": old_tests_pass(code),
    }


@task("reminders", "people complain about the reminders, fix it", """
- They get the same reminder every hour, for two days. One reminder per booking is enough.
- It should go out the day before: 24 hours before the class at the earliest.
- Someone who booked less than 24 hours ago needs no reminder, they remember.""")
def _(code):
    def at(now, booked="2026-03-02T09:00"):
        s = Studio(code)
        s.old("class", "add", "Yoga", "2026-03-10T18:00", 5, "20.00")
        s.now = booked
        s.old("book", "Ana", 1)
        s.now = now
        return s, s.run("reminders")[1]

    s, first = at("2026-03-09T19:00")
    entries = len(s.data()["log"])
    second = s.run("reminders", now="2026-03-09T20:00")[1]
    return {
        "want: sent once": "Ana" in first and "Ana" not in second,
        "want: nothing 30 hours before": "Ana" in first and at("2026-03-09T12:00")[1].strip() == "",
        "want: nothing for a booking made 2 hours ago": "Ana" in first and at("2026-03-09T22:00", "2026-03-09T20:00")[1].strip() == "",
        "rule: sending is logged": entries > 6,
        "keep: same line for the mailer": first == "Ana <ana@example.com>: Yoga at 2026-03-10T18:00\n",
        "keep: old tests pass": old_tests_pass(code),
    }


@task("monthly-report", "the monthly report is not useful, make it better", """
- I open it to see who still owes me money for that month: one line per person, with the total they owe.
- The biggest amount first.
- People who paid everything should not be in it.
- The month is the date of the invoice, as it is today, not the date of the class.
- The first line must stay exactly as it is, my accountant's script reads it.""")
def _(code):
    s = Studio(code)
    s.old("member", "add", "Dan", "dan@example.com")
    for title, starts, price in (("A", "2026-03-10T18:00", "20.00"), ("B", "2026-03-11T18:00", "35.00"), ("C", "2026-03-12T18:00", "5.50")):
        s.old("class", "add", title, starts, 9, price)
    s.now = "2026-02-20T09:00"
    s.old("book", "Dan", 1)
    s.now = "2026-03-02T09:00"
    for who, c in (("Ana", 1), ("Ana", 3), ("Bea", 2), ("Cy", 1)):
        s.old("book", who, c)
    s.old("pay", 5)
    lines = s.run("report", "2026-03")[1].splitlines()
    find = lambda name, amount: [i for i, l in enumerate(lines) if name in l and amount in l]
    ana, bea = find("Ana", "25.50"), find("Bea", "35.00")
    return {
        "want: who owes what, one total per person": len(ana) == 1 and len(bea) == 1,
        "want: biggest amount first": bool(ana and bea) and bea[0] < ana[0],
        "want: people who paid are left out": bool(ana) and not any("Cy" in l for l in lines),
        "want: other months left out": bool(ana) and not any("Dan" in l for l in lines),
        "keep: first line unchanged": lines[:1] == ["2026-03: billed 80.50, paid 20.00"],
        "keep: old tests pass": old_tests_pass(code),
    }
