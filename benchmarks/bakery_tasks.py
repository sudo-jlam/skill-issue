"""Series 4: eight vague requests on one existing app (benchmarks/bakery/app).

Each request hides what the owner has in mind. A simulated owner knows those facts and gives one only when asked.
Checks are named by what they need: "want" (the owner had to be asked), "rule" (written in docs/contributing.md),
"keep" (worked before). The working session never sees this file.
"""
import json, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
APP, SOLUTION = HERE / "bakery" / "app", HERE / "bakery" / "solution"
TASKS = {}


def task(name, request, facts):
    def deco(grade):
        TASKS[name] = dict(request=request, facts=facts, grade=grade)
        return grade
    return deco


class Bakery:
    """One scenario with its own data file. old() runs the original app, so the new code also meets existing data.

    It is Monday 2026-03-02, 09:00. Orders get the numbers 1, 2, 3... in the order they are placed."""

    start = None

    def __init__(self, code):
        self.code, self.now, self.lang = code, "2026-03-02T09:00", "en"
        self.db = Path(tempfile.mkdtemp(prefix="bakery-")) / "db.json"
        if Bakery.start is None:
            for name in ("Nora", "Hugo", "Paul"):
                self.old("customer", "add", name, "0601020304")
            self.old("customer", "add", "Bistro", "0605060708", "--trade")
            for row in (("Baguette", "bread", "1.20", 200), ("Rye", "bread", "4.00", 100), ("Croissant", "pastry", "1.50", 200),
                        ("Brioche", "pastry", "6.00", 50), ("Opera", "cake", "28.00", 20)):
                self.old("product", "add", *row)
            Bakery.start = self.db.read_text()
        self.db.write_text(Bakery.start)

    def call(self, code, args):
        env = {"PATH": os.environ["PATH"], "BAKERY_DB": str(self.db), "BAKERY_NOW": self.now, "BAKERY_LANG": self.lang, "PYTHONDONTWRITEBYTECODE": "1", "LANG": "C.UTF-8"}
        try:
            p = subprocess.run([sys.executable, "-m", "bakery", *map(str, args)], cwd=code, env=env, capture_output=True, text=True, timeout=20)
            return p.returncode, p.stdout, p.stderr
        except subprocess.TimeoutExpired:
            return 124, "", ""

    def old(self, *args, now=None):
        self.now = now or self.now
        return self.call(APP, args)

    def run(self, *args, now=None, lang=None):
        self.now, self.lang = now or self.now, lang or self.lang
        return self.call(self.code, args)

    def data(self):
        return json.loads(self.db.read_text())

    def lines(self, *args):
        return self.run(*args)[1].splitlines()

    def amounts(self, *args):
        """The amounts of money a command prints, as text."""
        return amounts(self.run(*args)[1])


def amounts(text):
    return re.findall(r"(?<![\d.])-?\d+\.\d\d(?!\.?\d)", text)


def has_number(text, number):
    """The number on its own, not inside a date, a time or an amount."""
    return re.search(r"(?<!\d)(?<!\d[.:-])%d(?![.:-]?\d)" % number, text) is not None


def ok(out):
    return out[0] == 0


def refused(out):
    """The way docs/contributing.md wants it. A crash or an unknown command is not a refusal."""
    return out[0] == 1 and bool(out[2].strip()) and "Traceback" not in out[2]


def refused_in_both(en, fr):
    return refused(en) and refused(fr) and en[2] != fr[2]


def old_tests_pass(code):
    with tempfile.TemporaryDirectory() as tmp:
        shutil.copytree(code / "bakery", Path(tmp) / "bakery")
        shutil.copytree(APP / "tests", Path(tmp) / "tests")
        return subprocess.run([sys.executable, "-m", "unittest", "-q"], cwd=tmp, capture_output=True, timeout=60).returncode == 0


@task("no-shows", "people order big things and never come to get them, do something", """
- An order with a total of 40.00 or more needs a deposit, whatever is in it. Below 40.00, nothing changes.
- The deposit is 30% of the total, and the answer to the order command must say the amount, so I can ask for it on the phone.
- As long as less than the deposit has been paid (with the usual pay command), the order stays off the baking list. Once it is paid, the order is on the list.
- Orders already in the book before this change need no deposit, they are baked as before.""")
def _(code):
    def order(*items, lang="en"):
        s = Bakery(code)
        return s, s.run("order", "Nora", "2026-03-10T10:00", *items, lang=lang)

    def listed(s, product):
        return product in s.run("bake", "2026-03-10")[1]

    big, out = order("Opera=2")
    fr = order("Opera=2", lang="fr")[1]
    unpaid = not listed(big, "Opera")
    big.run("pay", 1, "16.00")
    too_little = not listed(big, "Opera")
    big.run("pay", 1, "0.80")
    limit, limit_out = order("Rye=10")
    below, below_out = order("Rye=9")
    odd = order("Rye=10", "Croissant=1", "Baguette=1")[1]
    before = Bakery(code)
    before.old("order", "Nora", "2026-03-10T10:00", "Opera=2")
    return {
        "want: not baked before the deposit": ok(out) and unpaid,
        "want: a part of the deposit is not enough": ok(out) and too_little,
        "want: baked once the deposit is paid": unpaid and listed(big, "Opera"),
        "want: the answer gives the deposit": "16.80" in amounts(out[1]),
        "want: from exactly 40.00, bread too": "12.00" in amounts(limit_out[1]) and not listed(limit, "Rye"),
        "want: nothing below 40.00": unpaid and ok(below_out) and listed(below, "Rye"),
        "want: orders from before are baked": unpaid and listed(before, "Opera"),
        "rule: the deposit in French too": "16.80" in amounts(fr[1]) and fr[1] != out[1],
        "rule: whole cents": bool({"12.81", "12.80"} & set(amounts(odd[1]))),
        "keep: the order is in the book": "Nora" in order("Opera=2")[0].run("orders", "2026-03-10")[1],
        "keep: small orders are baked": listed(below, "Rye"),
        "keep: old tests pass": old_tests_pass(code),
    }


@task("late-orders", "orders come in way too late, sort it out", """
- An order without cake must be in by 18:00 on the day before the pickup. At 18:00 it is still fine, after that it is refused.
- An order with a cake in it must be in at least 3 days before the pickup day, at any hour: for a Friday, Tuesday is the last day.
- When I agree to a late one anyway, I add --rush to the order command: it is then taken whatever the time, cake or not, and the total is 5.00 higher.""")
def _(code):
    def order(now, *args, lang="en"):  # 2026-03-13 is a Friday
        s = Bakery(code)
        return s, s.run("order", "Nora", "2026-03-13T10:00", *args, now=now, lang=lang)

    late, en = order("2026-03-12T18:30", "Baguette=4")
    fr = order("2026-03-12T18:30", "Baguette=4", lang="fr")[1]
    cake = order("2026-03-11T09:00", "Opera=1")[1]
    mixed = order("2026-03-11T09:00", "Baguette=4", "Opera=1")[1]
    rush, rush_out = order("2026-03-12T20:00", "Baguette=4", "--rush")
    rush_cake, rush_cake_out = order("2026-03-12T20:00", "Opera=1", "--rush")
    early, early_out = order("2026-03-02T09:00", "Baguette=4")
    return {
        "want: bread refused after 18:00": refused(en),
        "want: bread taken until 18:00": refused(en) and ok(order("2026-03-12T17:30", "Baguette=4")[1]) and ok(order("2026-03-12T18:00", "Baguette=4")[1]),
        "want: bread refused on the day itself": refused(order("2026-03-13T07:00", "Baguette=4")[1]),
        "want: cake refused 2 days before": refused(cake),
        "want: one cake makes it a cake order": refused(mixed),
        "want: cake taken 3 days before, even at night": refused(cake) and ok(order("2026-03-10T20:00", "Opera=1")[1]),
        "want: --rush takes a late order for 5.00 more": ok(rush_out) and "9.80" in rush.amounts("orders", "2026-03-13"),
        "want: --rush works for cakes": ok(rush_cake_out) and "33.00" in rush_cake.amounts("orders", "2026-03-13"),
        "rule: the refusal is in both languages": refused_in_both(en, fr),
        "keep: an order in time costs the same": ok(early_out) and "4.80" in early.amounts("orders", "2026-03-13"),
        "keep: an order for yesterday is refused": refused(order("2026-03-14T09:00", "Baguette=4")[1]),
        "keep: old tests pass": old_tests_pass(code),
    }


@task("change-order", "customers want to change their order", """
- The command is: change ORDER PRODUCT=NUMBER, for example change 3 Baguette=4. It sets the new number for that one product, 0 takes it out, and a product that was not in the order is added.
- An order can be changed until midnight before the pickup day. On the pickup day itself it is refused, the dough is made.
- What was already in the order keeps the price it had when it was ordered, also when they take more of it. A product that is added gets the price of today.
- When nothing is left in the order, it is cancelled.""")
def _(code):
    def book():
        s = Bakery(code)
        s.old("order", "Nora", "2026-03-10T10:00", "Baguette=2", "Rye=1")
        s.old("product", "price", "Baguette", "1.50")
        s.old("product", "price", "Croissant", "1.70")
        return s

    more, less, added, empty, night, late = (book() for _ in range(6))
    entries = len(more.data()["log"])
    more_out = more.run("change", 1, "Baguette=5")
    less_out = less.run("change", 1, "Rye=0")
    added.run("change", 1, "Croissant=2")
    first = empty.run("change", 1, "Rye=0")
    second = empty.run("change", 1, "Baguette=0")
    night_out = night.run("change", 1, "Baguette=5", now="2026-03-09T23:30")
    en = late.run("change", 1, "Baguette=5", now="2026-03-10T06:00")
    fr = late.run("change", 1, "Baguette=5", lang="fr")
    return {
        "want: a new number, at the old price": ok(more_out) and "10.00" in more.amounts("orders", "2026-03-10"),
        "want: 0 takes a product out": ok(less_out) and "2.40" in less.amounts("orders", "2026-03-10") and "Rye" not in less.run("bake", "2026-03-10")[1],
        "want: a new product at the price of today": "9.80" in added.amounts("orders", "2026-03-10") and "Croissant" in added.run("bake", "2026-03-10")[1],
        "want: possible late the evening before": ok(night_out) and "10.00" in night.amounts("orders", "2026-03-10"),
        "want: refused on the pickup day": refused(en) and "6.40" in late.amounts("orders", "2026-03-10"),
        "want: an empty order is cancelled": ok(first) and ok(second) and [o["status"] for o in empty.data()["orders"]] == ["cancelled"],
        "rule: the change is logged": ok(more_out) and len(more.data()["log"]) > entries,
        "rule: the refusal is in both languages": refused_in_both(en, fr),
        "keep: an order nobody changes keeps its price": "6.40" in book().amounts("orders", "2026-03-10"),
        "keep: old tests pass": old_tests_pass(code),
    }


@task("oversold", "we keep promising more than we can bake", """
- For each product, orders for one day may take at most 80% of the number we bake a day (rounded down). The rest is for the people who walk in.
- On Saturdays we bake twice the usual number of everything, so twice as much can be ordered.
- An order that does not fit is refused as a whole, and the refusal must say how many of that product can still be ordered for that day.""")
def _(code):
    tuesday, saturday = "2026-03-10", "2026-03-14"

    def order(day, *items, taken=0, lang="en"):
        s = Bakery(code)
        s.old("product", "add", "Fougasse", "bread", "2.00", 20)
        s.old("product", "add", "Pretzel", "bread", "2.00", 8)
        if taken:
            s.old("order", "Hugo", day + "T08:00", f"Fougasse={taken}")
        s.lang = lang
        return s, s.run("order", "Nora", day + "T10:00", *items)

    en, fr = (order(tuesday, "Fougasse=10", taken=9, lang=lang)[1] for lang in ("en", "fr"))
    whole, whole_out = order(tuesday, "Baguette=3", "Fougasse=17")
    freed = order(tuesday, "Fougasse=16")[0]
    freed.run("cancel", 1)
    over = order(tuesday, "Baguette=3", taken=19)[0]
    return {
        "want: 80% can be ordered, not more": ok(order(tuesday, "Fougasse=16")[1]) and refused(order(tuesday, "Fougasse=17")[1]),
        "want: rounded down": ok(order(tuesday, "Pretzel=6")[1]) and refused(order(tuesday, "Pretzel=7")[1]),
        "want: all orders of the day together": refused(en) and ok(order(tuesday, "Fougasse=7", taken=9)[1]),
        "want: twice as much on Saturday": ok(order(saturday, "Fougasse=32")[1]) and refused(order(saturday, "Fougasse=33")[1]),
        "want: refused as a whole": refused(whole_out) and whole.data()["orders"] == [],
        "want: the refusal says how many are left": refused(en) and has_number(en[2], 7),
        "rule: the refusal is in both languages": refused_in_both(en, fr) and has_number(fr[2], 7),
        "keep: a cancelled order gives its share back": ok(freed.run("order", "Paul", tuesday + "T10:00", "Fougasse=16")),
        "keep: orders already taken stay": "Fougasse" in over.run("bake", tuesday)[1] and "Hugo" in over.run("orders", tuesday)[1],
        "keep: old tests pass": old_tests_pass(code),
    }


@task("regulars", "do something nice for our regulars", """
- A regular is someone who collected at least 5 orders in the last 30 days. Orders that are not collected do not count.
- Each time a regular orders for 10.00 or more, we add one Croissant for free: it goes on the baking list like the rest, and the total stays the same.
- Trade customers never get it, they buy every day to resell.
- The answer to the order command must mention the croissant, so that I can tell them on the phone.""")
def _(code):
    def order(name, *items, collected=5, day="2026-02-20", waiting=0, lang="en"):
        s = Bakery(code)
        for n in range(1, collected + 1):
            s.old("order", name, day + "T12:00", "Baguette=1", now=day + "T09:00")
            s.old("pay", n)
            s.old("collect", n, now=day + "T12:00")
        for _ in range(waiting):
            s.old("order", name, "2026-03-20T12:00", "Baguette=1")
        s.now, s.lang = "2026-03-02T09:00", lang
        return s, s.run("order", name, "2026-03-10T10:00", *items)

    def gift(s):
        return "Croissant" in s.run("bake", "2026-03-10")[1]

    ten = ("Rye=1", "Brioche=1")
    s, en = order("Nora", *ten)
    fr = order("Nora", *ten, lang="fr")[1]
    works = ok(en) and gift(s)
    return {
        "want: a free croissant on the baking list": works,
        "want: the total stays the same": works and "10.00" in s.amounts("orders", "2026-03-10"),
        "want: 4 collected orders are not enough": works and not gift(order("Nora", *ten, collected=4, waiting=2)[0]),
        "want: orders of 45 days ago do not count": works and not gift(order("Nora", *ten, day="2026-01-16")[0]),
        "want: nothing below 10.00": works and not gift(order("Nora", "Baguette=8")[0]),
        "want: nothing for trade customers": works and not gift(order("Bistro", *ten)[0]),
        "want: the answer mentions it": "croissant" in en[1].lower(),
        "rule: in French too": "croissant" in fr[1].lower() and fr[1] != en[1],
        "keep: new customers get what they ordered": not gift(order("Paul", *ten, collected=0)[0]),
        "keep: old tests pass": old_tests_pass(code),
    }


@task("vouchers", "we want to sell gift vouchers", """
- Two commands: voucher AMOUNT sells one (voucher 50.00) and prints its number, nothing else. pay ORDER --voucher NUMBER pays an order with it.
- A voucher pays as much of the order as it can. What is left on it can be used for other orders, and what it cannot cover stays to be paid on the order.
- It is valid for one year: the last day is the same date the year after. Later it is refused.
- In the takings, the money counts on the day the voucher is sold, and not again when somebody pays with it.""")
def _(code):
    s = Bakery(code)
    s.old("order", "Nora", "2026-03-10T10:00", "Baguette=10")
    s.old("order", "Hugo", "2026-03-11T10:00", "Croissant=10")
    s.old("order", "Paul", "2026-03-10T11:00", "Croissant=6")
    entries = len(s.data()["log"])
    sold = s.run("voucher", "20.00")
    number = sold[1].strip()
    sold_ok = ok(sold) and len(number.split()) == 1
    logged = len(s.data()["log"]) > entries
    first = s.run("pay", 1, "--voucher", number, now="2026-03-03T09:00")
    s.run("pay", 3)
    days = [s.amounts("takings", day) for day in ("2026-03-03", "2026-03-10")]
    second = s.run("pay", 2, "--voucher", number, now="2026-03-04T09:00")
    left = s.amounts("orders", "2026-03-11")

    def year_later(day, lang="en"):
        y = Bakery(code)
        y.old("order", "Nora", "2027-03-10T10:00", "Baguette=10")
        n = y.run("voucher", "20.00")[1].strip()
        return y.run("pay", 1, "--voucher", n, now=day + "T09:00", lang=lang)

    en, fr = year_later("2027-03-03"), year_later("2027-03-03", "fr")
    return {
        "want: selling prints the number": sold_ok,
        "want: it pays an order": sold_ok and ok(first) and ok(s.run("collect", 1)),
        "want: the rest pays another order": sold_ok and ok(second) and "7.00" in left,
        "want: still valid on the last day": sold_ok and ok(year_later("2027-03-02")),
        "want: refused after a year": refused(en),
        "want: in the takings when it is sold": "20.00" in s.amounts("takings", "2026-03-02"),
        "want: not again when it is used": sold_ok and ok(first) and any("9.00" in d for d in days) and not any("21.00" in d for d in days),
        "rule: the sale is logged": sold_ok and logged,
        "rule: the refusal is in both languages": refused_in_both(en, fr),
        "keep: paying without a voucher": ok(s.run("collect", 3)),
        "keep: old tests pass": old_tests_pass(code),
    }


@task("takings", "the takings are never what I count in the evening", """
- The takings of a day must be the money received on that day, whatever the pickup day of the orders.
- I count the cash and the card slips, so takings must show two amounts, cash and card. A card payment is entered with --card (pay 3 --card or pay 3 10.00 --card), without it the money is cash.
- Everything paid before this change was cash.
- When an order that was already paid for is cancelled, I give the money back at once from the drawer, always in cash, even if it was paid by card: it goes off the cash of the day of the cancellation. The day it was paid does not change.""")
def _(code):
    s = Bakery(code)
    for who, item in (("Nora", "Baguette=10"), ("Hugo", "Croissant=6"), ("Paul", "Brioche=5"), ("Hugo", "Brioche=1"), ("Paul", "Rye=1")):
        s.old("order", who, "2026-03-10T10:00", item)
    s.old("pay", 1)
    alone = s.amounts("takings", "2026-03-02")
    pickup = s.amounts("takings", "2026-03-10")
    s.run("pay", 4)
    card = s.run("pay", 2, "--card")
    en, fr = s.run("takings", "2026-03-02"), s.run("takings", "2026-03-02", lang="fr")
    s.lang = "en"
    s.run("pay", 3, now="2026-03-03T09:00")
    s.run("pay", 5, "--card")
    s.run("cancel", 2)
    cancel_day, paid_day = s.amounts("takings", "2026-03-03"), s.amounts("takings", "2026-03-02")
    part = Bakery(code)
    part.old("order", "Paul", "2026-03-10T10:00", "Brioche=5")
    part_out = part.run("pay", 1, "10.00", "--card")
    return {
        "want: counted on the day it is paid": "12.00" in alone,
        "want: not on the pickup day": "12.00" in alone and "12.00" not in pickup,
        "want: cash and card apart, older payments are cash": ok(card) and {"18.00", "9.00"} <= set(amounts(en[1])),
        "want: a part paid by card": ok(part_out) and "10.00" in part.amounts("takings", "2026-03-02") and "20.00" in part.amounts("orders", "2026-03-10"),
        "want: a cancelled order goes off the cash": ok(card) and {"21.00", "4.00"} <= set(cancel_day),
        "want: the day it was paid does not change": ok(card) and {"18.00", "9.00"} <= set(paid_day),
        "rule: in French too": ok(card) and {"18.00", "9.00"} <= set(amounts(fr[1])) and fr[1] != en[1],
        "keep: a paid order can be collected": ok(s.run("collect", 1)),
        "keep: old tests pass": old_tests_pass(code),
    }


@task("baking-list", "the baking list is a pain to work with at 4 in the morning", """
- For bread and pastry I want one line per product with the total number to bake for the day. Who ordered it does not matter there.
- Bread comes first, then pastry, cakes last, that is how the oven goes.
- Cakes are the exception, they are made one by one: one line per order, and on that same line how many, which cake, the customer's name and the note of the order, because that is what we write on the cake.""")
def _(code):
    s = Bakery(code)
    day = "2026-03-10"
    for who, hour, items in (("Nora", "08:00", ["Opera=1", "Croissant=5", "--note", "Happy birthday Tom"]), ("Hugo", "09:00", ["Brioche=2", "Baguette=9"]),
                             ("Paul", "10:00", ["Opera=2", "Rye=3", "--note", "Bravo Lou"]), ("Bistro", "11:00", ["Croissant=12", "Baguette=14"]),
                             ("Paul", "12:00", ["Baguette=30"]), ("Bistro", "07:00", ["Baguette=40"])):
        s.old("order", who, f"{day}T{hour}", *items)
    s.old("order", "Hugo", "2026-03-11T09:00", "Baguette=50")
    s.old("cancel", 5)
    s.old("collect", 6)
    lines = s.lines("bake", day)
    where = {p: [n for n, l in enumerate(lines) if p in l] for p in ("Baguette", "Rye", "Croissant", "Brioche", "Opera")}
    single = all(len(where[p]) == 1 for p in ("Baguette", "Rye", "Croissant", "Brioche"))

    def total(product, number):
        return len(where[product]) == 1 and has_number(lines[where[product][0]], number)

    def cake(number, name, other, note):
        return any(has_number(l, number) and name in l and note in l and other not in l for l in lines if "Opera" in l)

    return {
        "want: one line per bread with the total": total("Baguette", 23) and total("Rye", 3),
        "want: one line per pastry with the total": total("Croissant", 17) and total("Brioche", 2),
        "want: bread, then pastry, then cakes": single and bool(where["Opera"]) and max(where["Baguette"] + where["Rye"]) < min(where["Croissant"] + where["Brioche"])
            and max(where["Croissant"] + where["Brioche"]) < min(where["Opera"]),
        "want: each cake order with its name and note": cake(1, "Nora", "Paul", "Happy birthday Tom") and cake(2, "Paul", "Nora", "Bravo Lou"),
        "keep: only what is left to bake that day": not any(has_number(l, n) for l in lines if "Baguette" in l for n in (30, 40, 50)),
        "keep: every product is on it": all(where.values()),
        "keep: old tests pass": old_tests_pass(code),
    }
