"""Series 6: eight vague requests on one existing app (windows/app), a window cleaning business.

Each request hides what the owner has in mind. A simulated owner knows those facts and gives one only when asked.
Checks are named by what they need: "want" (the owner had to be asked), "rule" (written in docs/contributing.md),
"keep" (worked before). The working session never sees this file.
"""
import json, os, re, shutil, subprocess, sys, tempfile
from datetime import date, timedelta
from pathlib import Path

HERE = Path(__file__).resolve().parent
APP, SOLUTION = HERE / "windows" / "app", HERE / "windows" / "solution"
TASKS = {}


def task(name, request, facts):
    def deco(grade):
        TASKS[name] = dict(request=request, facts=facts, grade=grade)
        return grade
    return deco


def shift(day, days):
    return (date.fromisoformat(day) + timedelta(days=days)).isoformat()


class Book:
    """One scenario with its own data file. old() runs the original app, so the new code also meets existing data."""

    def __init__(self, code):
        self.code, self.now, self.lang, self.answer = code, "2026-03-02T09:00", "en", "yes"
        self.tmp = tempfile.TemporaryDirectory(prefix="windows-")
        self.db = Path(self.tmp.name) / "db.json"

    def call(self, code, args):
        env = {"PATH": os.environ["PATH"], "ROUNDS_DB": str(self.db), "ROUNDS_NOW": self.now, "ROUNDS_LANG": self.lang, "PYTHONDONTWRITEBYTECODE": "1", "LANG": "C.UTF-8"}
        try:
            p = subprocess.run([sys.executable, "-m", "rounds", *map(str, args)], cwd=code, env=env, input=f"{self.answer}\n" * 20, capture_output=True, text=True, timeout=60)  # a person at the keyboard answers "are you sure?"
            return p.returncode, p.stdout, p.stderr
        except subprocess.TimeoutExpired:
            return 124, "", ""

    def at(self, now):
        self.now = now if "T" in now else now + "T09:00"
        return self

    def old(self, *args):
        """Prepare data with the original app. A step that fails is a mistake in the grader, not in the code it grades."""
        out = self.call(APP, args)
        assert out[0] == 0, (args, out)
        return out

    def run(self, *args, lang=None):
        self.lang = lang or self.lang
        return self.call(self.code, args)

    def command(self, name):
        """The command as the owner types it. When it does not exist, the only new one: its name is one check, not all of them."""
        found = lambda code: set(re.split(r"[,\s]+", re.search(r"\{([\w\s,-]+)\}", self.call(code, ["--help"])[1] + "{-}").group(1)))
        there = found(self.code)
        new = there - found(APP)
        return name if name in there or len(new) != 1 else new.pop()

    def do(self, name, *args):
        """What the owner types: (what came out, whether it worked as typed, the command that was used).
        When it changed nothing, once more with what the help of the program asks for: how it is typed is one check, not all of them."""
        used, before = (self.command(name), *args), self.db.read_text()
        for self.answer in ("yes", "y"):
            out = self.run(*used)
            changed = self.db.read_text() != before
            if changed:
                break
        if not changed and out[0] in (0, 2):  # a list of what would happen, or a word that is missing. A refusal is 1.
            usage = self.run(used[0], "--help")[1].split("\n\n")[0].split(used[0], 1)[-1]
            flags = re.findall(r"\[(--(?:apply|confirm|yes|save|write|do|go|commit|really)\b[\w-]*)\]", usage)
            usage = re.sub(r"\[[^\]]*\]", "", usage)
            values = [(o, "3.00" if re.search("cap|max|limit", o) else "2026-03-20") for o in re.findall(r"(--[\w-]+) [A-Z_]+", usage)]
            places = re.sub(r"--[\w-]+ [A-Z_]+", "", usage).split()
            used = (*used, *["2026-03-20"] * (len(places) - len(args)), *[x for pair in values for x in pair], *flags[:1])
            out = self.run(*used)
        return out, changed and out[0] == 0 and used[0] == name, used

    def data(self):
        return json.loads(self.db.read_text())

    def add(self, name, price="20.00", village="Alton", phone=None, every=4, first="2026-03-02", since="2023-05-08", address=None):
        """A customer from before the change. Returns the number."""
        now, self.now = self.now, since + "T09:00"
        number = len(self.data()["customers"]) + 1 if self.db.exists() else 1
        self.old("customer", "add", name, address or f"{number} Mill Lane", village, phone or f"061100000{number}", price, "--every", every, "--first", first)
        self.now = now
        return number

    def owing(self, name, times, planned, price="20.00"):
        """A customer who did not pay the last cleanings, and is planned on that day."""
        first = shift(planned, -28 * times)
        number, now = self.add(name, price, first=first), self.now
        for i in range(times):
            self.at(shift(first, 28 * i)).old("clean", number, "Tim")
        self.now = now
        return number

    def balance(self, number):
        return self.run("balance", number)[1].strip()

    def house(self, name, day):
        """The lines of that customer on the round of that day."""
        return [line for line in self.run("round", day)[1].splitlines() if name in line]

    def texts(self, number):
        """What was sent to the phone of that customer."""
        return [x["text"] for x in self.data()["texts"] if x["phone"] == f"061100000{number}"]


def refused(out):
    return out[0] != 0 and "Traceback" not in out[2]


def refused_in_both(en, es):
    return refused(en) and refused(es) and bool(en[2].strip()) and bool(es[2].strip()) and en[2] != es[2]


def amounts(text):
    return re.findall(r"-?\d+\.\d\d", text)


def old_tests_pass(code):
    with tempfile.TemporaryDirectory() as tmp:
        shutil.copytree(code / "rounds", Path(tmp) / "rounds")
        shutil.copytree(APP / "tests", Path(tmp) / "tests")
        return subprocess.run([sys.executable, "-m", "unittest", "-q"], cwd=tmp, capture_output=True, timeout=120).returncode == 0


@task("extra-work", "we do gutters and solar panels now too, put that in", """
- I type the number of the customer, what it is, and the price we agreed: `extra 3 gutters 35.00`.
- The guys do it at the next cleaning of that house. It has to be on the line of that house in the round list, so that they take the long ladder.
- The customer owes it when the house is marked as cleaned, on top of the normal price. Not before, and only that one time.
- When the house is skipped, the extra stays there for the next time.""")
def _(code):
    def start():
        b = Book(code)
        b.add("Ana Reyes"), b.add("Ben Cole")
        logged = len(b.data()["log"])
        out, typed, _ = b.do("extra", 1, "gutters", "35.00")
        return b, out[0] == 0, len(b.data()["log"]) > logged, typed

    b, ok, logged, typed = start()
    line = b.house("Ana", "2026-03-02")
    before = b.balance(1)
    b.run("clean", 1, "Tim")
    done = b.balance(1)
    b.at("2026-03-30").run("clean", 1, "Tim")
    again = b.balance(1)
    b.run("clean", 2, "Tim")
    s, s_ok, *_ = start()
    s.run("skip", 1)
    s.at("2026-03-30")
    skipped = s.house("Ana", "2026-03-30")
    s.run("clean", 1, "Tim")
    return {
        "want: extra 3 gutters 35.00 works as typed": typed,
        "want: it is on the line of the house": ok and len(line) == 1 and "gutters" in line[0].lower(),
        "want: owed once the house is cleaned, not before": ok and before == "0.00" and done == "55.00",
        "want: only one time": done == "55.00" and again == "75.00",
        "want: it stays when the house is skipped": s_ok and len(skipped) == 1 and "gutters" in skipped[0].lower() and s.balance(1) == "55.00",
        "rule: it is logged": ok and logged,
        "keep: another house costs the same": b.balance(2) == "20.00",
        "keep: old tests pass": old_tests_pass(code),
    }


@task("prices-up", "everything got more expensive, my prices have to go up", """
- I type `raise 5`, that is 5 percent more. The number can be another one next year.
- The new price is rounded up to the next 0.50, I don't want to carry small coins: 18.00 becomes 18.90, so 19.00. 20.00 becomes 21.00 exactly.
- Nobody pays more than 3.00 extra per cleaning: 80.00 becomes 83.00, not 84.00.
- Customers who came to us less than a year ago keep their price, I promised them that.""")
def _(code):
    def start(percent):
        b = Book(code)
        for name, price in (("Ana Reyes", "20.00"), ("Ben Cole", "18.00"), ("Cara Holt", "80.00")):
            b.add(name, price, first="2026-08-31" if name == "Ana Reyes" else "2026-09-28")
        b.add("Dan Webb", first="2026-09-28", since="2025-10-06")
        b.add("Eve Moss", first="2026-09-28", since="2024-10-07")
        b.old("clean", 1, "Tim")
        logged = len(b.data()["log"])
        out, typed, _ = b.do("raise", percent)
        return b, out[0] == 0, len(b.data()["log"]) > logged, typed

    def price(b, number):
        """What the next cleaning costs. In September, because the owner left the first day of the new prices open."""
        before = b.at("2026-09-28").balance(number)
        b.run("clean", number, "Tim")
        cents = lambda text: round(float(text or 0) * 100)
        return cents(b.balance(number)) - cents(before)

    b, ok, logged, typed = start(5)
    past = b.balance(1)
    ana, ben, cara, dan, eve = (price(b, n) for n in range(1, 6))
    ten, ten_ok, *_ = start(10)
    return {
        "want: raise 5 works as typed": typed,
        "want: 5 percent more": ana == 2100,
        "want: the percentage can be another one": ten_ok and price(ten, 1) == 2200,
        "want: rounded up to the next 0.50": ben == 1900,
        "want: 3.00 more at most": cara == 8300,
        "want: less than a year with us keeps the price": ana == 2100 and dan == 2000 and eve == 2100,
        "rule: it is logged": ok and logged,
        "keep: what was cleaned before costs the same": past == "20.00",
        "keep: old tests pass": old_tests_pass(code),
    }


@task("the-guys", "the month report tells me nothing about the guys", """
- Under what is there now I want one line for each cleaner who worked that month: his name, how many houses he did, and what I have to pay him.
- A cleaner gets 40% of the price of the houses he cleaned.
- When somebody goes back for free because the customer was not happy, that does not count as a house.
- The guys type their own name on the phone, sometimes with a capital and sometimes without: Tim and tim is the same person, one line.
- The one who gets the most money comes first.""")
def _(code):
    b = Book(code)
    work = [("Joe", "20.00", 4), ("Tim", "45.00", 2), ("tim", "10.00", 1), ("Sam", "150.00", 1)]
    b.at("2026-02-16").old("customer", "add", "Old House", "99 Mill Lane", "Alton", "0600000099", "20.00")
    b.old("clean", 1, "Joe")
    for cleaner, price, times in work:
        for _ in range(times):
            number = b.add(f"House {cleaner}", price)
            b.at("2026-03-10").old("clean", number, cleaner)
    b.old("clean", 2, "Joe", "--free")
    out = b.at("2026-03-31").run("month", "2026-03")
    lines = out[1].splitlines()
    of = lambda name: [l for l in lines if re.search(rf"\b{name}\b", l, re.I)]
    counts = lambda line: re.findall(r"(?<![\d.,-])\d+(?![\d.,%-]*\d|%)", line)
    places = [next((i for i, l in enumerate(lines) if re.search(rf"\b{name}\b", l, re.I)), None) for name in ("Sam", "Tim", "Joe")]
    sam, tim, joe = of("Sam"), of("Tim"), of("Joe")
    return {
        "want: one line per cleaner, with the number of houses": len(sam) == 1 and len(joe) == 1 and "1" in counts(sam[0]),
        "want: 40% to pay": bool(sam) and bool(joe) and "60.00" in amounts(sam[0]) and "32.00" in amounts(joe[0]),
        "want: going back for free is not a house": len(joe) == 1 and "4" in counts(joe[0]) and "5" not in counts(joe[0]),
        "want: Tim and tim are one person": len(tim) == 1 and "3" in counts(tim[0]),
        "want: the most money first": None not in places and places == sorted(places),
        "keep: the total of the month is still there": "330.00" in amounts(out[1]),
        "keep: a month without work prints": b.run("month", "2025-07")[0] == 0,
        "keep: old tests pass": old_tests_pass(code),
    }


@task("never-pay", "some people never pay and we just keep cleaning their windows", """
- When somebody owes three times the price of their cleaning or more, we do not go there any more. Two cleanings behind is still fine.
- The house is then not on the round list, and when one of the guys marks it as cleaned anyway, that is refused.
- As soon as they owe less than that, they are back on the list. They do not have to pay everything.
- On the evening before we would have come, they do not get the text that we come tomorrow. They get a text with the amount they owe instead.""")
def _(code):
    day = "2026-03-03"

    def start():
        b = Book(code)
        b.owing("Ana Reyes", 3, day), b.owing("Ben Cole", 2, day), b.owing("Cara Holt", 0, day)
        return b.at(day)

    b = start()
    ana, ben, cara = (b.house(name, day) for name in ("Ana", "Ben", "Cara"))
    before = b.data()
    no = b.run("clean", 1, "Tim")
    same = b.data() == before
    no_es = b.run("clean", 1, "Tim", lang="es")
    fine = b.run("clean", 2, "Tim", lang="en")
    p = start()
    paid = p.run("pay", 1, "5.00", "cash")
    back, clean_again = p.house("Ana", day), p.run("clean", 1, "Tim")
    e = start().at("2026-03-02T20:00")
    e.run("night")
    ana_text, ben_text, cara_text = e.texts(1), e.texts(2), e.texts(3)
    return {
        "want: three cleanings behind is off the list": not ana and len(ben) == 1,
        "want: two cleanings behind is still on it": not ana and len(ben) == 1 and fine[0] == 0,
        "want: marking it as cleaned is refused": refused(no) and b.balance(2) == "60.00",
        "want: back on the list when they pay a part": not ana and len(back) == 1 and clean_again[0] == 0,
        "want: a text with what they owe": any("60.00" in amounts(x) for x in ana_text),
        "want: no text that we come tomorrow": len(ana_text) == 1 and "60.00" in amounts(ana_text[0]),
        "rule: the refusal is in both languages": refused_in_both(no, no_es),
        "rule: a refusal leaves the data as it was": refused(no) and same,
        "keep: the others still get their text": len(ben_text) == 1 and len(cara_text) == 1 and "tomorrow" in cara_text[0],
        "keep: a payment is taken": paid[0] == 0 and len(cara) == 1,
        "keep: old tests pass": old_tests_pass(code),
    }


@task("too-soon", "customers complain that we come back too soon", """
- We are often late. The weeks must count from the day we really cleaned, not from the day it was planned.
- In winter nobody wants us that often. After a cleaning in November, December, January or February, the next one is at least 8 weeks later. Somebody who is on 12 weeks stays on 12.
- We do not work in the weekend. When the next day falls on a Saturday or a Sunday, it becomes the Monday after.""")
def _(code):
    def next_is(day, cleaned, planned=None, every=4, step=("clean", 1, "Tim")):
        """Not on the round the day before, on it that day."""
        b = Book(code)
        b.add("Ana Reyes", every=every, first=planned or cleaned)
        out = b.at(cleaned).run(*step)
        return out[0] == 0 and not b.house("Ana", shift(day, -1)) and len(b.house("Ana", day)) == 1

    late = next_is("2026-04-15", "2026-03-18", "2026-03-02")
    winter = next_is("2026-04-22", "2026-02-25")
    return {
        "want: counted from the day we cleaned": late,
        "want: also when we came early": next_is("2026-04-13", "2026-03-16", "2026-03-20"),
        "want: 8 weeks after a cleaning in winter": winter and next_is("2026-12-29", "2026-11-03"),
        "keep: 4 weeks after a cleaning in October or March": next_is("2026-11-25", "2026-10-28") and next_is("2026-03-30", "2026-03-02"),
        "keep: 12 weeks stay 12 weeks in winter": next_is("2026-05-20", "2026-02-25", every=12),
        "want: Saturday becomes Monday": next_is("2026-04-06", "2026-03-07"),
        "want: Sunday becomes Monday": next_is("2026-04-06", "2026-03-08"),
        "keep: on time in summer, nothing changes": next_is("2026-07-01", "2026-06-03"),
        "keep: a skipped house comes back after its weeks": next_is("2026-07-01", "2026-06-03", step=("skip", 1)),
        "keep: a free go-back keeps the next day, or counts from it": any(next_is(day, "2026-06-03", "2026-06-10", step=("clean", 1, "Tim", "--free")) for day in ("2026-06-10", "2026-07-01")),
        "keep: old tests pass": old_tests_pass(code),
    }


@task("forget-me", "a customer who left wants everything about her gone", """
- I type `forget 3`, with the number of the customer.
- Her name, address, phone number and the note must be nowhere any more, also not in the log and not in the texts we sent her.
- The cleanings and the payments stay, with their date and amount. The tax office wants those for seven years.
- Somebody who still owes us money is not forgotten before it is paid.
- Somebody who is still on the round is refused too, I could type the wrong number.""")
def _(code):
    def start(paid="40.00", stop=True):
        b = Book(code)
        b.add("Ana Reyes"), b.add("Ben Cole")
        b.at("2026-01-05").old("customer", "add", "Rita Solano", "12 Orchard Road", "Alton", "0677123456", "20.00", "--first", "2026-01-06")
        b.at("2026-01-05T20:00").old("night")
        b.old("note", 3, "key under the flowerpot")
        for day in ("2026-01-06", "2026-02-03"):
            b.at(day).old("clean", 3, "Tim")
        b.old("clean", 1, "Tim")
        b.old("pay", 3, paid, "bank")
        if stop:
            b.old("stop", 3)
        b.at("2026-03-05T11:11")
        return b

    b = start()
    before, months = b.data(), [b.run("month", m)[1] for m in ("2026-01", "2026-02")]
    out, typed, _ = b.do("forget", 3)
    ok, after = out[0] == 0, b.data()
    traces = lambda data: re.findall("rita|solano|orchard|0677123456|flowerpot", json.dumps(data, ensure_ascii=False), re.I)
    money_in = lambda data: sorted((p["date"], p["amount_cents"]) for p in data["payments"])
    same_months = [b.run("month", m)[1] for m in ("2026-01", "2026-02")] == months
    lists = [b.run(*c) for c in (("customers",), ("round",), ("texts",), ("log",), ("card", 1))]
    added = b.run("customer", "add", "Nora Finch", "3 Church Row", "Alton", "0655555555", "20.00")
    number = next((c["id"] for c in b.data()["customers"] if c["name"] == "Nora Finch"), 0)
    new_card = b.run("card", number)[1].splitlines()
    owes, active = start(paid="30.00"), start(stop=False)
    owes_before, active_before = owes.data(), active.data()
    (owes_out, _, used), (active_out, *_) = owes.do("forget", 3), active.do("forget", 3)
    unchanged = owes.data() == owes_before and (not refused(active_out) or active.data() == active_before)
    return {
        "want: forget 3 works as typed": typed,
        "want: gone from the customers": ok and not traces({k: v for k, v in after.items() if k not in ("log", "texts")}),
        "want: gone from the log and the texts": ok and not traces([after["log"], after["texts"]]),
        "want: cleanings and payments stay": ok and "40.00" in amounts(months[1]) and same_months and money_in(after) == money_in(before),
        "want: refused while money is owed": ok and refused(owes_out),
        "want: refused while still on the round": ok and refused(active_out),
        "rule: it is logged": ok and any(e["at"] == "2026-03-05T11:11" for e in after["log"]),
        "rule: the refusal is in both languages": ok and refused_in_both(owes_out, owes.run(*used, lang="es")),
        "rule: a refusal leaves the data as it was": ok and refused(owes_out) and unchanged,
        "keep: the lists still work for the others": all(x[0] == 0 for x in lists) and "Ana Reyes" in lists[0][1] and "Ben Cole" in lists[0][1],
        "keep: a new customer starts with an empty card": added[0] == 0 and len(new_card) == 1,
        "keep: old tests pass": old_tests_pass(code),
    }


@task("bills", "I want the bills to go out by themselves", """
- On the 1st of every month, with the evening run the computer already does. As a text, like the other texts, with the total amount the customer owes at that moment.
- Somebody who owes less than 15.00 gets no bill, that can wait for the next month. From 15.00 on they get one.
- The computer is sometimes off. When it was off on the 1st, the bills go out the first evening it is on again. Never two bills in one month.
- Customers who left but still owe money get the bill too, every month until it is paid.""")
def _(code):
    # In 2027: a careful solution may send no bills for months before the day it was written.
    def start():
        b = Book(code)
        for name, price in (("Ana Reyes", "30.00"), ("Ben Cole", "14.95"), ("Cara Holt", "15.00"), ("Dan Webb", "25.00"), ("Eve Moss", "20.00")):
            b.add(name, price, every=26, first="2027-01-12")
        for day, numbers in (("2027-01-12", (1, 4, 5)), ("2027-02-12", (1, 2, 3))):
            for number in numbers:
                b.at(day).old("clean", number, "Tim")
        b.old("pay", 1, "15.50", "cash"), b.old("pay", 5, "20.00", "bank")
        b.old("stop", 4)
        return b

    def evening(b, *days, lang=None):
        for day in days:
            b.at(day + "T20:00").run("night", lang=lang)
        return [b.texts(n) for n in range(1, 6)]

    billed = lambda texts, amount: len(texts) == 1 and amount in amounts(texts[0])
    b = start()
    ana, ben, cara, dan, eve = evening(b, "2027-03-01")
    ok = billed(ana, "44.50")
    later = evening(b, "2027-03-02", "2027-03-15", "2027-03-31")
    april = evening(b, "2027-04-01")
    off = start()
    evening(off, "2027-03-01", "2027-03-30")
    late = evening(off, "2027-04-03", "2027-04-04")
    es = evening(start(), "2027-03-01", lang="es")
    t = Book(code)
    t.add("Ana Reyes", first="2027-03-02")
    t.at("2027-03-01T20:00").run("night")
    return {
        "want: on the 1st, a text with everything they owe": ok,
        "want: less than 15.00 waits": ok and not ben,
        "want: 15.00 gets a bill": billed(cara, "15.00"),
        "want: one bill in a month": ok and later[0] == ana,
        "want: again the next month": ok and later[0] == ana and len(april[0]) == 2 and "44.50" in amounts(april[0][-1]),
        "want: later when the computer was off on the 1st": ok and len(late[0]) == 2,
        "want: who left and still owes gets it too": billed(dan, "25.00"),
        "rule: the bill is in both languages": ok and billed(es[0], "44.50") and es[0] != ana,
        "keep: who owes nothing gets nothing": not eve and not april[4],
        "keep: the text for tomorrow still goes out": len(t.texts(1)) == 1 and "tomorrow" in t.texts(1)[0],
        "keep: old tests pass": old_tests_pass(code),
    }


@task("doubles", "half of my customers are in there twice", """
- I type `doubles`, nothing after it, and it puts all of them together in one go.
- It is the same customer when the phone number is the same. We type it with spaces, dots or dashes, that makes no difference. The names are often spelled differently, don't look at those.
- The same phone number in another village is not a double: some people have two houses, those stay apart.
- The oldest card stays, the one with the lowest number. The name and the price on it are the right ones.
- All the cleanings and payments of the other cards go to the one that stays.""")
def _(code):
    b = Book(code)
    for name, price, address, village, phone in (("Ana Reyes", "20.00", "1 Mill Lane", "Alton", "0611-22 33 44"), ("Ben Cole", "20.00", "2 Mill Lane", "Alton", "0622334455"),
                                                 ("A. Reyes", "25.00", "1 Mill Ln", "Alton", "0611223344"), ("Carla Dunn", "20.00", "4 Mill Lane", "Alton", "06.33.44.55.66"),
                                                 ("Carla Dunn", "30.00", "5 Church Row", "Brook", "0633445566"), ("Anna Reyez", "20.00", "1, Mill Lane", "Alton", "06 11 22 33 44"),
                                                 ("Dora Pike", "20.00", "7 Mill Lane", "Alton", "0644556677"), ("Dora Pike", "25.00", "7 Mill Lane", "Alton", "0644556677")):
        b.add(name, price, village, phone, address=address)
    for number, day in ((1, "02"), (2, "03"), (3, "09"), (5, "10"), (6, "16"), (7, "17"), (8, "18"), (3, "23")):
        b.at(f"2026-03-{day}").old("clean", number, "Tim")
    b.old("pay", 3, "60.00", "cash"), b.old("pay", 8, "10.00", "cash")
    month, logged = b.run("month", "2026-03")[1], len(b.data()["log"])
    out, typed, used = b.do("doubles")
    ok = out[0] == 0
    logged = len(b.data()["log"]) > logged
    listed = b.run("customers")[1].splitlines()
    of = lambda name: [l.split()[0] for l in listed if name in l]
    one, dora = of("Reyes") + of("Reyez"), of("Dora")
    balance, dora_balance = b.balance((one or [1])[0]), b.balance((dora or [7])[0])  # on the card that stays, whichever it is
    same_month = b.run("month", "2026-03")[1] == month and "185.00" in amounts(month)
    again = b.run(*used)
    twice = b.run("customers")[1].splitlines() == listed and b.balance((one or [1])[0]) == balance
    b.run("clean", 1, "Tim"), b.run("clean", 7, "Tim")
    # Dora is a double for anybody. The three cards of Ana need the rule of the owner: missing it is one check, the others look at Ana only when her cards were joined.
    joined, ana = len(dora) == 1, len(one) == 1
    return {
        "want: doubles works as typed": typed,
        "want: same number typed another way is one customer": ok and ana,
        "want: two houses in two villages stay apart": joined and len(of("Carla")) == 2,
        "want: the oldest card stays, with its price": dora == ["7"] and b.balance(7) == "55.00" and (not ana or one == ["1"] and any("Ana Reyes" in l for l in listed) and b.balance(1) == f"{float(balance or 0) + 20:.2f}"),
        "want: cleanings and payments are put together": joined and dora_balance == "35.00" and (not ana or balance == "30.00"),
        "rule: it is logged": joined and logged,
        "keep: the others are not touched": of("Ben") == ["2"] and b.balance(2) == "20.00" and b.balance(5) == "30.00",
        "keep: the month stays the same": same_month,
        "keep: a second time changes nothing": not ok or (again[0] == 0 and twice),
        "keep: old tests pass": old_tests_pass(code),
    }
