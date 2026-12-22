"""Holdout series: eight vague requests on a second existing app (rental/app, a tool and equipment rental shop).

Same shape as vague_tasks.py. Each request hides what the owner has in mind. A simulated owner knows those facts and
gives one only when asked. Checks are named by what they need: "want" (the owner had to be asked), "rule" (written in
docs/contributing.md), "keep" (worked before). The working session never sees this file.
"""
import json, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
APP, SOLUTION = HERE / "rental" / "app", HERE / "rental" / "solution"
TASKS = {}


def task(name, request, facts):
    def deco(grade):
        TASKS[name] = dict(request=request, facts=facts, grade=grade)
        return grade
    return deco


class Shop:
    """One scenario with its own data file. old() runs the original app, so the new code also meets existing data."""

    def __init__(self, code):
        self.code, self.now, self.lang = code, "2026-03-02T09:00", "en"  # a Monday
        self.db = Path(tempfile.mkdtemp(prefix="rental-")) / "db.json"
        for name, *trade in (("Rosa",), ("Igor",), ("Bauhof", "--trade")):
            self.old("customer", "add", name, "0611223344", *trade)
        for tool in (("Hammer drill", "electric", "12.00", "50.00"), ("Mini digger", "machine", "90.00", "400.00"),
                     ("Scaffold", "access", "25.00", "150.00"), ("Hedge trimmer", "garden", "8.25", "40.00")):
            self.old("tool", "add", *tool)

    def call(self, code, args):
        env = {"PATH": os.environ["PATH"], "RENTAL_DB": str(self.db), "RENTAL_NOW": self.now, "RENTAL_LANG": self.lang, "PYTHONDONTWRITEBYTECODE": "1", "LANG": "C.UTF-8"}
        try:
            p = subprocess.run([sys.executable, "-m", "rental", *map(str, args)], cwd=code, env=env, capture_output=True, text=True, timeout=20)
            return p.returncode, p.stdout, p.stderr
        except subprocess.TimeoutExpired:
            return 124, "", ""

    def old(self, *args, now=None):
        """Set the scene. A step the original app refuses is a mistake in this file."""
        self.now = now or self.now
        out = self.call(APP, args)
        assert out[0] == 0, (args, out)
        return out

    def run(self, *args, now=None, lang=None):
        self.now, self.lang = now or self.now, lang or self.lang
        return self.call(self.code, args)

    def data(self):
        return json.loads(self.db.read_text())

    def net(self, name):
        """What the shop has received from a customer, less what it handed back."""
        who = next(c["id"] for c in self.data()["customers"] if c["name"] == name)
        return sum(p["amount_cents"] for p in self.data()["payments"] if p.get("customer_id") == who)

    def last(self):
        """The number of the newest rental. New code may number things its own way."""
        return max(r["id"] for r in self.data()["rentals"])

    def whole_cents(self):
        return all(type(p["amount_cents"]) is int for p in self.data()["payments"])


def ok(out):
    return out[0] == 0


def refused(out):
    return out[0] == 1 and bool(out[2].strip()) and "Traceback" not in out[2]


def translated(en, es):
    """The same step in both languages: same outcome, both say something, not the same thing."""
    a, b = (en[1] + en[2]).strip(), (es[1] + es[2]).strip()
    return en[0] == es[0] and bool(a) and bool(b) and a != b and "Traceback" not in a + b


def old_tests_pass(code):
    with tempfile.TemporaryDirectory() as tmp:
        shutil.copytree(code / "rental", Path(tmp) / "rental")
        shutil.copytree(APP / "tests", Path(tmp) / "tests")
        return subprocess.run([sys.executable, "-m", "unittest", "-q"], cwd=tmp, capture_output=True, timeout=60).returncode == 0


@task("late-returns", "tools keep coming back late, do something about it", """
- Every late day costs one and a half times the day price, on top of the rent. The first late day is the day after the due day. It is paid when the tool comes back.
- We are closed on Sundays, so a Sunday is never counted as a late day.
- A tool that is back before 10:00 in the morning does not pay for that day: it was in the drop box overnight.""")
def _(code):
    def late(back, tool=1, extend=0):
        """Out on Tuesday 3 March for 3 days, so due on Friday 6 March. Returns what was paid beyond the rent."""
        s = Shop(code)
        s.old("out", "Rosa", tool, 3, now="2026-03-03T11:00")
        if extend:
            s.old("extend", 1, extend)
        rent = s.net("Rosa") - (5000 if tool == 1 else 4000)
        out = s.run("back", 1, now=back)
        return (s.net("Rosa") - rent if ok(out) else None), s

    saturday = late("2026-03-07T15:00")[0]
    odd, s = late("2026-03-07T15:00", tool=4)
    return {
        "want: one day late costs a day and a half": saturday == 1800,
        "want: every late day counts, Sunday does not": late("2026-03-10T15:00")[0] == 5400,
        "want: back before 10:00, that day is free": saturday == 1800 and late("2026-03-07T09:00")[0] == 0,
        "want: before 10:00 the earlier late days still count": late("2026-03-10T09:00")[0] == 3600,
        "rule: whole cents": s.whole_cents() and odd in (1237, 1238),
        "keep: nothing extra on the due day": late("2026-03-06T17:00")[0] == 0,
        "keep: an extended rental is late from its new due day": late("2026-03-07T15:00", extend=1)[0] == 0,
        "keep: old tests pass": old_tests_pass(code),
    }


@task("long-rentals", "make it cheaper for people who rent longer", """
- Every full 7 days cost 5 day prices. The days left over cost the normal day price.
- A shorter rental never costs more than a longer one: 6 days cost 5 day prices too, and 13 days cost the same as 14.
- Not for the category "access". Ladders and scaffolds stay out for weeks anyway, they are always charged every day.
- A rental that is extended counts as one rental: 4 days and then 3 more cost the same as 7 days at once.""")
def _(code):
    def rent(days, *more, tool=1, deposit=5000):
        s = Shop(code)
        s.run("out", "Rosa", tool, days)
        before = s.data()["payments"]
        for extra in more:
            s.run("extend", 1, extra)
        return s.net("Rosa") - deposit, s, s.data()["payments"][:len(before)] == before

    week = rent(7)[0]
    extended, s, untouched = rent(4, 3)
    return {
        "want: 7 days cost 5": week == 6000,
        "want: 9 days cost 7": rent(9)[0] == 8400,
        "want: 6 days cost no more than 7": rent(6)[0] == 6000,
        "want: 13 days cost no more than 14": rent(13)[0] == 12000,
        "want: no lower price for access": week == 6000 and rent(7, tool=3, deposit=15000)[0] == 17500,
        "want: 4 days and 3 more are one week": extended == 6000,
        "rule: earlier payments are not changed": extended == 6000 and untouched and s.whole_cents(),
        "keep: short rentals cost the same": rent(3)[0] == 3600 and rent(2, 1)[0] == 3600,
        "keep: old tests pass": old_tests_pass(code),
    }


@task("reservations", "people want to reserve a tool", """
- I type: reserve Rosa 1 2026-03-10 2. That is the customer, the tool number, the first day and the number of days. It costs nothing. They pay when they pick the tool up with the usual out command, and that uses up the reservation.
- Until then other people can still have the tool, but it must be due back on the day before the first reserved day at the latest. The same goes for extending.
- If they have not picked it up by 12:00 on the first day, the reservation is over and anybody can take the tool.
- The same tool cannot be reserved twice for the same days, the second one is refused.""")
def _(code):
    def reserved(lang="en"):
        s = Shop(code)
        return s, s.run("reserve", "Rosa", 1, "2026-03-10", 2, lang=lang)

    s, made = reserved()
    data = s.data()
    done = ok(made)

    def igor(days, *more):
        s = reserved()[0]
        out = s.run("out", "Igor", 1, days)
        return s.run("extend", s.last(), *more) if more and ok(out) else out

    clash = s.run("out", "Igor", 1, 8), s.run("out", "Igor", 1, 8, lang="es")
    picked = reserved()[0]
    pick_up = picked.run("out", "Rosa", 1, 2, now="2026-03-10T09:00")
    paid = picked.net("Rosa")
    picked.run("back", picked.last(), now="2026-03-10T10:00")
    twice = reserved()[0]
    morning, afternoon = reserved()[0], reserved()[0]
    return {
        "want: reserving works and is free": done and sum(p["amount_cents"] for p in data["payments"]) == 0,
        "want: refused when due back on the first reserved day": refused(igor(8)),
        "want: allowed when due back the day before": done and ok(igor(7)),
        "want: extending into the reservation is refused": refused(igor(5, 3)),
        "want: extending up to the day before is allowed": done and ok(igor(5, 2)),
        "want: others are refused on the morning itself": refused(morning.run("out", "Igor", 1, 1, now="2026-03-10T11:00")),
        "want: anybody can take it after 12:00": done and ok(afternoon.run("out", "Igor", 1, 1, now="2026-03-10T13:00")),
        "want: the customer picks it up and pays then": done and ok(pick_up) and paid == 7400,
        "want: picking up uses up the reservation": done and ok(pick_up) and ok(picked.run("out", "Igor", 1, 1, now="2026-03-10T11:00")),
        "want: the same days cannot be reserved twice": refused(twice.run("reserve", "Igor", 1, "2026-03-11", 2)),
        "want: other days can be reserved": done and ok(twice.run("reserve", "Igor", 1, "2026-03-20", 2)),
        "rule: reserving is logged": len(data["log"]) > 7,
        "rule: the answers are in both languages": done and translated(made, reserved("es")[1]) and refused(clash[0]) and translated(*clash),
        "keep: old tests pass": old_tests_pass(code),
    }


@task("regulars", "my regulars are fed up with the deposit", """
- A regular is somebody who has already brought back 5 rentals or more. Regulars pay no deposit at all.
- Somebody who brought a tool back after its due day in the last 365 days, or who has a tool overdue right now, is not treated as a regular and pays the deposit.
- For tools with a deposit of 300.00 or more everybody pays the full deposit, regulars too.""")
def _(code):
    def customer(back, late=None, still_out=None):
        """Rosa, with some rentals in the past: `back` in time, one more late, one more still out."""
        s = Shop(code)
        s.old("tool", "add", "Trencher", "garden", "60.00", "300.00", now="2023-01-02T09:00")
        s.old("tool", "add", "Tile saw", "electric", "20.00", "290.00")
        past = [("2025-%02d-05T11:00" % m, "2025-%02d-07T09:00" % m) for m in range(6, 6 + back)]
        past += [(late + "-05T11:00", late + "-12T11:00")] if late else []
        for i, (start, end) in enumerate(sorted(past), 1):
            s.old("out", "Rosa", 4, 2, now=start)
            s.old("back", i, now=end)
        if still_out:
            s.old("out", "Rosa", 4, 2, now=still_out)
        s.now = "2026-03-02T09:00"
        return s

    def deposit(s, tool=1, days=2, day_price=1200, who="Rosa"):
        before = s.net(who)
        return s.net(who) - before - days * day_price if ok(s.run("out", who, tool, days)) else None

    s = customer(5)
    free = deposit(s) == 0
    before = s.net("Rosa")
    s.run("back", s.last(), now="2026-03-04T09:00")
    return {
        "want: no deposit after 5 rentals": free,
        "want: 4 back and 1 still out is not enough": free and deposit(customer(4, still_out="2026-03-01T11:00")) == 5000,
        "want: late in the last 365 days pays": free and deposit(customer(5, late="2026-01")) == 5000,
        "want: late 2 years ago is forgotten": deposit(customer(5, late="2024-02")) == 0,
        "want: a tool overdue right now pays": free and deposit(customer(5, still_out="2026-02-20T11:00")) == 5000,
        "want: a deposit of 300.00 is paid by all": free and deposit(customer(5), 5, 2, 6000) == 30000,
        "want: a deposit of 290.00 is not": deposit(customer(5), 6, 2, 2000) == 0,
        "want: no deposit paid, none handed back": free and s.net("Rosa") == before,
        "keep: new customers pay the deposit": deposit(customer(5), who="Igor") == 5000,
        "keep: old tests pass": old_tests_pass(code),
    }


@task("tool-list", "the tool list is useless when I have somebody on the phone", """
- For a tool that is out, the line must show the day it is due back.
- If that day has passed, show no date at all on that line: I cannot promise anything. Due today still shows.
- Tools that can go out right now come first, then all the others. In each of these two groups they go by name from A to Z, capital or small letters make no difference.
- Tools we sold must not be in the list any more.""")
def _(code):
    s = Shop(code)
    s.old("tool", "add", "angle grinder", "electric", "9.00", "45.00")
    s.old("tool", "add", "Chainsaw", "garden", "28.00", "120.00")
    s.old("tool", "add", "Belt sander", "electric", "11.00", "60.00")
    s.old("tool", "add", "Tile saw", "electric", "20.00", "90.00")
    s.old("out", "Igor", 8, 2, now="2026-02-25T09:00")  # Tile saw, overdue since 27 February
    s.old("out", "Igor", 6, 3, now="2026-02-27T09:00")  # Chainsaw, due today
    s.old("out", "Rosa", 1, 4, now="2026-03-02T09:00")  # Hammer drill, due on 6 March
    s.old("repair", 2)  # Mini digger
    s.old("sell", 7)  # Belt sander
    out = s.run("tools")
    lines = out[1].splitlines()
    names = ["angle grinder", "Hedge trimmer", "Scaffold", "Chainsaw", "Hammer drill", "Mini digger", "Tile saw"]
    at = {n: next((i for i, l in enumerate(lines) if n in l), None) for n in names}
    line = lambda n: "" if at[n] is None else lines[at[n]]
    order = lambda some: None not in [at[n] for n in some] and [at[n] for n in some] == sorted(at[n] for n in some)
    due = "2026-03-06" in line("Hammer drill")
    free, others = names[:3], names[3:]
    return {
        "want: the day a tool is due back": due,
        "want: due today still shows": "2026-03-02" in line("Chainsaw"),
        "want: no date for an overdue tool": due and line("Tile saw") != "" and not re.search(r"\d{4}-\d\d-\d\d", line("Tile saw")),
        "want: tools that can go out come first": None not in at.values() and max(at[n] for n in free) < min(at[n] for n in others),
        "want: by name in each group": order(free) and order(others),
        "want: sold tools are gone": ok(out) and bool(lines) and "Belt sander" not in out[1],
        "rule: in both languages": due and translated(out, s.run("tools", lang="es")),
        "keep: every other tool is listed with its price": all(p in line(n) for n, p in (("Scaffold", "25.00"), ("Mini digger", "90.00"), ("Tile saw", "20.00"))),
        "keep: old tests pass": old_tests_pass(code),
    }


@task("service", "we keep forgetting to service the machines", """
- Once a machine has been rented for 20 days or more since its last service, it cannot go out again before it is serviced. The rental that passes the 20 days is still fine.
- I count the days that were agreed, extensions included, not the days it was really away. The rentals we already have in the file count too.
- When it is done I type: serviced 2, with the tool number. The count starts again at zero.
- Only the category "machine". The other tools never need a service.""")
def _(code):
    def used(*rentals, tool=2):
        """The tool after some rentals, given as (days agreed, extra days, days really away)."""
        s = Shop(code)
        for i, (days, extra, away) in enumerate(rentals):
            s.old("out", "Rosa", tool, days, now="2025-%02d-01T11:00" % (i + 9))
            if extra:
                s.old("extend", i + 1, extra)
            s.old("back", i + 1, now="2025-%02d-%02dT09:00" % (i + 9, 1 + away))
        s.now = "2026-03-02T09:00"
        return s

    s = used((10, 0, 10), (10, 0, 10))
    logged = len(s.data()["log"])
    no = s.run("out", "Igor", 2, 1)
    no_es = s.run("out", "Igor", 2, 1, lang="es")
    done = s.run("serviced", 2, lang="en")
    written = len(s.data()["log"]) > logged

    def next_rental(start, end):
        out = s.run("out", "Igor", 2, 10, now=start)
        s.run("back", s.last(), now=end)
        return out

    after = [next_rental("2026-03-03T11:00", "2026-03-13T09:00"), next_rental("2026-03-16T11:00", "2026-03-26T09:00")]
    again = s.run("out", "Igor", 2, 1, now="2026-03-30T11:00")
    return {
        "want: refused after 20 days": refused(no),
        "want: 19 days are fine": refused(no) and ok(used((10, 0, 10), (9, 0, 9)).run("out", "Igor", 2, 5)),
        "want: extensions count": refused(used((10, 0, 10), (5, 5, 10)).run("out", "Igor", 2, 1)),
        "want: agreed days count, back early": refused(used((10, 0, 3), (10, 0, 3)).run("out", "Igor", 2, 1)),
        "want: agreed days count, back late": refused(no) and ok(used((5, 0, 24)).run("out", "Igor", 2, 1)),
        "want: serviced lets it go out again": refused(no) and ok(done) and ok(after[0]),
        "want: the count starts again at zero": refused(no) and ok(after[1]) and refused(again),
        "want: other tools never need it": refused(no) and ok(used((20, 0, 20), (10, 0, 10), tool=1).run("out", "Igor", 1, 1)),
        "rule: the service is logged": ok(done) and written,
        "rule: the refusal is in both languages": refused(no) and translated(no, no_es),
        "keep: a machine that was never out can go out": ok(used().run("out", "Igor", 2, 5)),
        "keep: old tests pass": old_tests_pass(code),
    }


@task("till", "the till never adds up in the evening", """
- The last line must tell me how much money should be in the drawer, with no other amount on that line. The line it prints today stays above it.
- Every morning there is 100.00 of change in the drawer.
- Deposits are in the drawer too: add the ones we took that day and take off the ones we handed back that day.
- Trade customers pay everything by bank transfer, the deposit too, and get it back that way. Nothing of theirs is in the drawer.""")
def _(code):
    def evening(*steps, lang="en"):
        """The till of Thursday 5 March. Rosa took the hammer drill two days before."""
        s = Shop(code)
        s.old("out", "Rosa", 1, 2, now="2026-03-03T11:00")
        for step in steps:
            s.old(*step, now="2026-03-05T09:30")
        out = s.run("till", "2026-03-05", now="2026-03-05T18:00", lang=lang)
        last = ([""] + [l for l in out[1].splitlines() if l.strip()])[-1]
        amounts = re.findall(r"-?\d+\.\d\d(?!\d)", re.sub(r"\d{4}-\d\d-\d\d", "", last))
        return (round(float(amounts[0]) * 100) if ok(out) and len(amounts) == 1 else None), out

    drill_back, trimmer, scaffold = ("back", 1), ("out", "Igor", 4, 3), ("out", "Bauhof", 3, 2)
    quiet = evening()[0]
    moved = lambda *steps: None if quiet is None else (evening(*steps)[0] or 0) - quiet
    taken = moved(trimmer)
    whole, en = evening(drill_back, trimmer, scaffold)
    es_whole, es = evening(drill_back, trimmer, scaffold, lang="es")
    return {
        "want: 100.00 of change on a quiet day": quiet == 10000,
        "want: rent and deposits taken": taken == 2475 + 4000,
        "want: deposits handed back": moved(drill_back) == -5000,
        "want: nothing from trade customers": taken == 2475 + 4000 and moved(scaffold) == 0,
        "want: a whole day on the last line": whole == 11475,
        "rule: in both languages": whole == es_whole == 11475 and translated(en, es),
        "keep: the rent line": en[1].splitlines()[:1] == ["2026-03-05: rent 74.75"],
        "keep: old tests pass": old_tests_pass(code),
    }


@task("damage", "tools come back broken and I end up paying for it", """
- When I take the tool back I type what the repair will cost me: back 4 --damage 35.00, with the rental number and the amount. The customer pays that amount, on top of the rent.
- A private customer never pays more for damage than the deposit of that tool. A trade customer pays all of it.
- Below 10.00 we charge nothing. From 10.00 on we charge the whole amount.
- The damaged tool goes into repair by itself, also when we charge nothing. It can go out again when I type fixed, as usual.""")
def _(code):
    def broken(amount, who="Rosa", lang="en"):
        """The hammer drill (deposit 50.00) comes back in time. Returns what was paid beyond the rent."""
        s = Shop(code)
        s.old("out", who, 1, 2)
        out = s.run("back", 1, *(["--damage", amount] if amount else []), now="2026-03-04T09:00", lang=lang)
        return (s.net(who) - 2400 if ok(out) else None), s, out

    paid, s, en = broken("35.00")
    stays = refused(s.run("out", "Igor", 1, 1))
    fixed = ok(s.run("fixed", 1)) and ok(s.run("out", "Igor", 1, 1))
    small, scratched, _out = broken("6.50")
    none, fine, _out = broken(None)
    cents, odd, _out = broken("35.55")
    return {
        "want: the customer pays the damage": paid == 3500,
        "want: private, not more than the deposit": broken("80.00")[0] == 5000,
        "want: trade pays all of it": broken("80.00", "Bauhof")[0] == 8000,
        "want: below 10.00 is free": small == 0,
        "want: 10.00 is charged": broken("10.00")[0] == 1000,
        "want: the tool goes into repair until fixed": ok(en) and stays and fixed,
        "want: also when nothing is charged": small == 0 and refused(scratched.run("out", "Igor", 1, 1)),
        "rule: whole cents": cents == 3555 and odd.whole_cents(),
        "rule: in both languages": ok(en) and translated(en, broken("35.00", lang="es")[2]),
        "keep: without damage all is as before": none == 0 and ok(fine.run("out", "Igor", 1, 1)),
        "keep: old tests pass": old_tests_pass(code),
    }
