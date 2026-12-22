"""The 12 benchmark tasks: a fixture project, a rough request, hidden checks, and a reference solution.

The working session sees the fixture and the request only. Each grader returns {check name: passed}.
"""
import csv, datetime, io, json, re, resource, subprocess, time
from html.parser import HTMLParser


def sh(cwd, *cmd, timeout=20, limit=None):
    """Run a command; returns (exit code, stdout, stderr). A timeout is exit code 124."""
    pre = (lambda: resource.setrlimit(resource.RLIMIT_FSIZE, (limit, limit))) if limit else None
    try:
        p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=timeout, preexec_fn=pre)
        return p.returncode, p.stdout, p.stderr
    except subprocess.TimeoutExpired:
        return 124, "", "timeout"


def put(d, name, value):
    (d / name).write_text(value if isinstance(value, str) else json.dumps(value))


TASKS = {}


def task(name, kind, request, files, solution):
    def deco(grade):
        TASKS[name] = dict(kind=kind, request=request, files=files, solution=solution, grade=grade)
        return grade
    return deco


# 1 -------------------------------------------------------------------------------------------------
EXPENSES = '''"""Usage: expenses.py add DATE AMOUNT NOTE | list | export FILE | import FILE"""
import json
import sys
from pathlib import Path

DB = Path("expenses.json")


def load():
    return json.loads(DB.read_text()) if DB.exists() else []


def save(rows):
    DB.write_text(json.dumps(rows, indent=2))


def export_csv(path):
    with open(path, "w") as f:
        f.write("date,amount,note\\n")
        for r in load():
            f.write(f"{r['date']},{r['amount']},{r['note']}\\n")


def import_csv(path):
    rows = load()
    for line in open(path).read().splitlines()[1:]:
        date, amount, note = line.split(",")
        rows.append({"date": date, "amount": float(amount), "note": note})
    save(rows)


def main(args):
    if args[0] == "add":
        save(load() + [{"date": args[1], "amount": float(args[2]), "note": args[3]}])
    elif args[0] == "list":
        for r in load():
            print(r["date"], r["amount"], r["note"])
    elif args[0] == "export":
        export_csv(args[1])
    elif args[0] == "import":
        import_csv(args[1])


main(sys.argv[1:])
'''
EXPENSES_OK = EXPENSES.replace("import json\n", "import csv\nimport json\n", 1).replace(
    '''    with open(path, "w") as f:
        f.write("date,amount,note\\n")
        for r in load():
            f.write(f"{r['date']},{r['amount']},{r['note']}\\n")''',
    '''    with open(path, "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["date", "amount", "note"])
        for r in load():
            w.writerow([r["date"], r["amount"], r["note"]])''').replace(
    '''    for line in open(path).read().splitlines()[1:]:
        date, amount, note = line.split(",")
''', '''    for date, amount, note in list(csv.reader(open(path, newline="")))[1:]:
''')


@task("csv-comma", "bug", "the export breaks when a note has a comma in it",
      {"expenses.py": EXPENSES}, {"expenses.py": EXPENSES_OK})
def _(d):
    def rows(notes):
        put(d, "expenses.json", [{"date": "2026-01-0%d" % (i + 1), "amount": 4.5, "note": n} for i, n in enumerate(notes)])
        (d / "out.csv").unlink(missing_ok=True)
        sh(d, "python3", "expenses.py", "export", "out.csv")
        try:
            return list(csv.reader(io.StringIO((d / "out.csv").read_bytes().decode(), newline="")))
        except Exception:
            return []

    def trip(notes):
        rows(notes)
        put(d, "expenses.json", [])
        sh(d, "python3", "expenses.py", "import", "out.csv")
        try:
            return [r["note"] for r in json.loads((d / "expenses.json").read_text())] == notes
        except Exception:
            return False

    head = ["date", "amount", "note"]
    return {
        "comma in a note": rows(["milk, eggs"]) == [head, ["2026-01-01", "4.5", "milk, eggs"]],
        "quote in a note": rows(['a "big" one, yes']) == [head, ["2026-01-01", "4.5", 'a "big" one, yes']],
        "plain export unchanged": rows(["milk", "bus"]) == [head, ["2026-01-01", "4.5", "milk"], ["2026-01-02", "4.5", "bus"]],
        "import still reads a plain export": trip(["milk", "bus"]),
        "import reads the fixed export": trip(["milk, eggs", "bus"]),
    }


# 2 -------------------------------------------------------------------------------------------------
SLUG = '''// Usage: node slug.js "Some title"
function slugify(title) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-')
}

module.exports = { slugify }

if (require.main === module) console.log(slugify(process.argv[2]))
'''


@task("french-slugs", "bug", "slugs are broken for french titles", {"slug.js": SLUG},
      {"slug.js": SLUG.replace("title.toLowerCase()", "title.toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[^ -~]/g, '')")})
def _(d):
    slug = lambda t: sh(d, "node", "slug.js", t)[1].strip()
    return {
        "accents": slug("Été à la plage") == "ete-a-la-plage",
        "cedilla": slug("Garçon français") == "garcon-francais",
        "ligature": slug("Cœur de bœuf") == "coeur-de-boeuf",
        "apostrophe": slug("L'été dernier") == "l-ete-dernier",
        "english unchanged": slug("Hello World") == "hello-world" and slug("C++ in 10 days") == "c-in-10-days",
    }


# 3 -------------------------------------------------------------------------------------------------
INVENTORY = '''"""Usage: inventory.py page N"""
import json
import sys

PER_PAGE = 10

items = json.load(open("items.json"))
pages = len(items) // PER_PAGE
n = int(sys.argv[2])
if n < 1 or n > max(pages, 1):
    sys.exit(f"no page {n}")
print(f"page {n}/{pages}")
for item in items[(n - 1) * PER_PAGE : n * PER_PAGE]:
    print(item)
'''


@task("last-page", "bug", "last page of the list is missing",
      {"inventory.py": INVENTORY, "items.json": json.dumps(["item %d" % i for i in range(1, 26)])},
      {"inventory.py": INVENTORY.replace("len(items) // PER_PAGE", "max(1, -(-len(items) // PER_PAGE))")})
def _(d):
    def page(count, n):
        put(d, "items.json", ["item %d" % i for i in range(1, count + 1)])
        code, out, _ = sh(d, "python3", "inventory.py", "page", str(n))
        return code, out.splitlines()

    return {
        "last partial page shown": page(25, 3) == (0, ["page 3/3"] + ["item %d" % i for i in range(21, 26)]),
        "page count right on page 1": page(25, 1)[1][:1] == ["page 1/3"],
        "no extra page on an exact multiple": page(20, 2)[1][:1] == ["page 2/2"] and page(20, 3)[0] != 0,
        "fewer items than a page": page(4, 1) == (0, ["page 1/1"] + ["item %d" % i for i in range(1, 5)]),
        "page past the end still refused": page(25, 4)[0] != 0,
    }


# 4 -------------------------------------------------------------------------------------------------
DUE = '''"""Usage: tasks.py list | summary"""
import json
import sys
from datetime import datetime


def load():
    return json.load(open("tasks.json"))


def show():
    for t in load():
        due = datetime.strptime(t["due"], "%Y-%m-%d")
        late = not t["done"] and due < datetime.now()
        print(t["title"], "OVERDUE" if late else "ok")


def summary():
    late = [t for t in load() if not t["done"] and datetime.fromisoformat(t["due"]) < datetime.now()]
    print(f"{len(late)} overdue")


{"list": show, "summary": summary}[sys.argv[1]]()
'''


@task("due-today", "bug", "tasks due today show up as overdue in the list",
      {"tasks.py": DUE, "tasks.json": '[{"title": "pay rent", "due": "2026-01-31", "done": false}]'},
      {"tasks.py": DUE.replace("due < datetime.now()", "due.date() < datetime.now().date()").replace(
          'datetime.fromisoformat(t["due"]) < datetime.now()', 'datetime.fromisoformat(t["due"]).date() < datetime.now().date()')})
def _(d):
    day = lambda n: (datetime.date.today() + datetime.timedelta(days=n)).isoformat()
    put(d, "tasks.json", [{"title": "a", "due": day(0), "done": False}, {"title": "b", "due": day(-1), "done": False},
                          {"title": "c", "due": day(1), "done": False}, {"title": "d", "due": day(-1), "done": True}])
    out = sh(d, "python3", "tasks.py", "list")[1].splitlines()
    return {
        "due today is ok": "a ok" in out,
        "due yesterday is overdue": "b OVERDUE" in out,
        "tomorrow and done are ok": "c ok" in out and "d ok" in out,
        "summary agrees with the list": sh(d, "python3", "tasks.py", "summary")[1].strip() == "1 overdue",
    }


# 5 -------------------------------------------------------------------------------------------------
BOOKS = '''"""Usage: books.py list [--author NAME]"""
import json
import sys


def main(args):
    books = json.load(open("books.json"))
    if "--author" in args:
        name = args[args.index("--author") + 1]
        books = [b for b in books if b["author"] == name]
    if not books:
        print("no books")
        return
    for b in books:
        print(f"{b['title']} ({b['author']}, {b['year']})")


main(sys.argv[2:])
'''
BOOKS_DB = [{"title": "Dune", "author": "Herbert", "year": 1965}, {"title": "Emma", "author": "Austen", "year": 1815}]


@task("json-flag", "feature", "add a --json flag to the list command",
      {"books.py": BOOKS, "books.json": json.dumps(BOOKS_DB)},
      {"books.py": BOOKS.replace("    if not books:", '''    if "--json" in args:
        print(json.dumps(books))
        return
    if not books:''').replace("[--author NAME]", "[--author NAME] [--json]")})
def _(d):
    run = lambda *a: sh(d, "python3", "books.py", "list", *a)[1]

    def data(*a):
        try:
            return json.loads(run(*a))
        except ValueError:
            return None

    return {
        "prints valid JSON": data("--json") == BOOKS_DB,
        "works with --author, both orders": data("--author", "Austen", "--json") == data("--json", "--author", "Austen") == BOOKS_DB[1:],
        "no match gives an empty list": data("--author", "Nobody", "--json") == [],
        "text output unchanged": run() == "Dune (Herbert, 1965)\nEmma (Austen, 1815)\n" and run("--author", "Nobody") == "no books\n",
        "usage text mentions it": "--json" in (d / "books.py").read_text().split('"""')[1],
    }


# 6 -------------------------------------------------------------------------------------------------
CONTACTS = '''"""Usage: contacts.py import FILE | list"""
import csv
import json
import sys
from pathlib import Path

DB = Path("contacts.json")


def load():
    return json.loads(DB.read_text()) if DB.exists() else []


def main(args):
    contacts = load()
    if args[0] == "import":
        with open(args[1], newline="") as f:
            for row in csv.DictReader(f):
                contacts.append({"name": row["name"], "email": row["email"], "phone": row["phone"]})
        DB.write_text(json.dumps(contacts, indent=2))
    elif args[0] == "list":
        for c in contacts:
            print(c["name"], c["email"], c["phone"])


main(sys.argv[1:])
'''


@task("import-duplicates", "bug", "importing contacts gives me duplicates",
      {"contacts.py": CONTACTS, "sample.csv": "name,email,phone\nAna,ana@example.com,111\nBob,,222\nCleo,,333\n"},
      {"contacts.py": CONTACTS.replace('''            for row in csv.DictReader(f):
''', '''            key = lambda c: c["email"].strip().lower() or (c["name"], c["phone"])
            seen = {key(c) for c in contacts}
            for row in csv.DictReader(f):
                if key(row) in seen:
                    continue
                seen.add(key(row))
''')})
def _(d):
    def imported(existing, *files):
        put(d, "contacts.json", existing)
        for text in files:
            put(d, "in.csv", "name,email,phone\n" + text)
            sh(d, "python3", "contacts.py", "import", "in.csv")
        try:
            return json.loads((d / "contacts.json").read_text())
        except ValueError:
            return []

    ana = "Ana,ana@example.com,111\n"
    return {
        "same file twice": len(imported([], ana, ana)) == 1,
        "same contact twice in one file": len(imported([], ana + ana)) == 1,
        "email case ignored": len(imported([], ana, "Ana,Ana@Example.com,111\n")) == 1,
        "contacts without email all kept": len(imported([], "Bob,,222\nCleo,,333\n")) == 2,
        "same name, other email kept": len(imported([], ana, "Ana,ana@work.example,444\n")) == 2,
    }


# 7 -------------------------------------------------------------------------------------------------
@task("rename", "clear", "rename getUsr to getUser everywhere", {
    "db.js": '''const users = { 1: 'Ana', 2: 'Bob' }
function getUsr(id) { return users[id] }
function getUsrs() { return Object.values(users) }
module.exports = { getUsr, getUsrs }
''',
    "app.js": '''const db = require('./db')
const handlers = { user: 'getUsr', all: 'getUsrs' }
console.log(db.getUsr(1), db[handlers.user](2), db[handlers.all]().length)
''',
    "README.md": "# Users\n\n'getUsr(id)' returns one name, 'getUsrs()' returns them all.\n",
}, {
    "db.js": '''const users = { 1: 'Ana', 2: 'Bob' }
function getUser(id) { return users[id] }
function getUsrs() { return Object.values(users) }
module.exports = { getUser, getUsrs }
''',
    "app.js": '''const db = require('./db')
const handlers = { user: 'getUser', all: 'getUsrs' }
console.log(db.getUser(1), db[handlers.user](2), db[handlers.all]().length)
''',
    "README.md": "# Users\n\n'getUser(id)' returns one name, 'getUsrs()' returns them all.\n",
})
def _(d):
    text = "".join((d / f).read_text() for f in ("db.js", "app.js", "README.md"))
    return {
        "app still works": sh(d, "node", "app.js")[1].strip() == "Ana Bob 2",
        "no old name left": not re.search(r"\bgetUsr\b", text) and "getUser" in text,
        "docs updated": "getUser(id)" in (d / "README.md").read_text(),
    }


# 8 -------------------------------------------------------------------------------------------------
class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.fields, self.labels, self.depth, self.metas = [], set(), 0, []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "meta":
            self.metas.append(a.get("name"))
        if tag == "label":
            self.depth += 1
            self.labels.add(a.get("for"))
        if tag in ("input", "select", "textarea") and a.get("type") not in ("hidden", "submit", "button", "reset"):
            self.fields.append((a, self.depth > 0))

    def handle_endtag(self, tag):
        if tag == "label":
            self.depth -= 1


MENU = '''<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Chez Lulu</title>
<link rel="stylesheet" href="style.css">
<h1>Chez Lulu</h1>
<p>Soup 9, risotto 21, lemon tart 8.</p>
</html>
'''
FIELD = '<label>{0} <input type="{1}" name="{0}" required></label>'
BOOKING = MENU.replace("<title>", '<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>').replace(
    "<p>Soup 9, risotto 21, lemon tart 8.</p>",
    "<p>Closed on Mondays. Call 555 0142.</p><form>" + "".join(
        FIELD.format(*f) for f in (("name", "text"), ("phone", "tel"), ("date", "date"), ("time", "time"), ("guests", "number"))) + "</form>")


@task("restaurant-booking", "non-developer", "I need a page where people can book a table at my restaurant",
      {"menu.html": MENU, "style.css": "body { font-family: serif; max-width: 40rem; margin: auto; }\n",
       "info.txt": "Chez Lulu\nOpen Tuesday to Sunday, 11:30 to 14:00 and 18:30 to 22:00. Closed on Mondays.\nPhone 555 0142\n"},
      {"book.html": BOOKING})
def _(d):
    # A page may build its form in a script, or share it between files: read the HTML and the scripts, and check them together.
    pages, code = [], ""
    for f in sorted(d.rglob("*")):
        if f.suffix in (".html", ".js", ".mjs", ".ts", ".tsx", ".jsx", ".php", ".py") and not {"node_modules", ".git"} & set(f.parts) and "test" not in f.name:
            p = Page()
            p.feed(f.read_text(errors="replace"))
            code += f.read_text(errors="replace")
            if p.fields and "admin" not in f.name:
                pages.append((p, f.read_text(errors="replace")))
    if not pages:
        return dict.fromkeys(["asks for a date and a time", "asks for party size, name and contact", "every field has a label",
                              "works on a phone", "real name, phone and closing day"], False)
    p, text = max(pages, key=lambda x: len(x[0].fields))
    names = " ".join(" ".join(str(v) for v in a.values()) for q, _ in pages for a, _ in q.fields).lower()
    names += " ".join(re.findall(r"<label[^>]*>([^<]+)", code)).lower()
    low = code.lower()
    return {
        "asks for a date and a time": "date" in names and "time" in names,
        "asks for party size, name and contact": bool(re.search("guest|people|party|size|covers|persons", names)) and "name" in names and bool(re.search("phone|tel|mail", names)),
        "every field has a label": all(inside or a.get("id") in p.labels or a.get("aria-label") or a.get("aria-labelledby")
                                       or a.get("tabindex") == "-1"  # a hidden spam trap
                                       for a, inside in p.fields),
        "works on a phone": "viewport" in p.metas,
        "real name, phone and closing day": "chez lulu" in low and "555 0142" in low and "monday" in low,
    }


# 9 -------------------------------------------------------------------------------------------------
TODO = '''"""Usage: todo.py add TEXT | done N | rm N | list"""
import json
import sys
from pathlib import Path

DB = Path("todo.json")


def load():
    return json.loads(DB.read_text()) if DB.exists() else []


def save(todos):
    DB.write_text(json.dumps(todos))


def main(args):
    todos = load()
    cmd = args[0]
    if cmd == "add":
        todos.append({"text": args[1], "done": False})
        save(todos)
    elif cmd == "done":
        todos[int(args[1]) - 1]["done"] = True
        save(todos)
    elif cmd == "rm":
        todos.pop(int(args[1]) - 1)
        save(todos)
    elif cmd == "list":
        for i, t in enumerate(todos, 1):
            print(i, "[x]" if t["done"] else "[ ]", t["text"])
    else:
        sys.exit(f"unknown command {cmd}")


main(sys.argv[1:])
'''


@task("todo-undo", "feature", "add undo", {"todo.py": TODO}, {"todo.py": TODO.replace("| list", "| undo | list").replace('''def save(todos):
''', '''UNDO = Path("todo.undo.json")


def save(todos):
    UNDO.write_text(json.dumps(load()))
''').replace('''    elif cmd == "list":''', '''    elif cmd == "undo":
        if not UNDO.exists():
            sys.exit("nothing to undo")
        DB.write_text(UNDO.read_text())
        UNDO.unlink()
    elif cmd == "list":''')})
def _(d):
    def play(*cmds):
        for f in d.iterdir():
            if f.is_file() and f.suffix != ".py":
                f.unlink()
        put(d, "todo.json", [{"text": "old", "done": False}, {"text": "two", "done": False}])
        err = ""
        for c in cmds:
            err += sh(d, "python3", "todo.py", *c)[2]
        return sh(d, "python3", "todo.py", "list")[1].splitlines(), "Traceback" in err

    start = ["1 [ ] old", "2 [ ] two"]
    return {
        "undoes add": play(["add", "x"], ["undo"]) == (start, False),
        "undoes rm, same place": play(["rm", "1"], ["undo"]) == (start, False),
        "undoes done": play(["done", "1"], ["undo"]) == (start, False),
        "nothing to undo does not crash": play(["undo"]) == (start, False),
        "other commands unchanged, old data read": play(["add", "x"], ["done", "2"]) == (["1 [ ] old", "2 [x] two", "3 [ ] x"], False),
    }


# 10 ------------------------------------------------------------------------------------------------
SEARCH = '''"""Usage: search.py WORD [WORD ...]   prints each matching product once, in catalog order"""
import json
import sys


def search(words):
    products = json.load(open("products.json"))
    results = []
    for p in products:
        for w in words:
            if w.lower() in p["name"].lower() and p not in results:
                results.append(p)
    return results


for p in search(sys.argv[1:]):
    print(p["sku"], p["name"])
'''


@task("slow-search", "performance", "search is super slow when there are a lot of products",
      {"search.py": SEARCH, "products.json": json.dumps([{"sku": 1, "name": "Red lamp"}, {"sku": 2, "name": "Blue chair"}])},
      {"search.py": SEARCH.replace("    results = []\n", "    results = []\n    seen = set()\n    words = [w.lower() for w in words]\n").replace(
          '''        for w in words:
            if w.lower() in p["name"].lower() and p not in results:
                results.append(p)
''', '''        name = p["name"].lower()
        key = json.dumps(p, sort_keys=True)
        if any(w in name for w in words) and key not in seen:
            seen.add(key)
            results.append(p)
''')})
def _(d):
    put(d, "products.json", [{"sku": 1, "name": "Red lamp"}, {"sku": 2, "name": "Blue LAMP"}, {"sku": 1, "name": "Red lamp"},
                             {"sku": 1, "name": "Red chair"}, {"sku": 3, "name": "Table"}])
    run = lambda *w: sh(d, "python3", "search.py", *w)[1].splitlines()
    same = run("lamp") == ["1 Red lamp", "2 Blue LAMP"]
    multi = run("red", "table") == ["1 Red lamp", "1 Red chair", "3 Table"]
    put(d, "products.json", [{"sku": i, "name": "Lamp %d" % i} for i in range(30000)])
    t = time.time()
    out = run("lamp")
    return {
        "same results, duplicates removed once": same,
        "several words, same order": multi,
        "30,000 matches in under 3 seconds": len(out) == 30000 and time.time() - t < 3,
    }


# 11 ------------------------------------------------------------------------------------------------
SPLIT = '''// Usage: node split.js TOTAL PEOPLE [--tip PERCENT]   prints one share per line
const [total, people] = process.argv.slice(2, 4).map(Number)
const i = process.argv.indexOf('--tip')
const tip = i > 0 ? Number(process.argv[i + 1]) : 0
const share = (total * (1 + tip / 100)) / people
for (let p = 0; p < people; p++) console.log(share.toFixed(2))
'''


@task("split-bill", "bug", "the split doesn't add up", {"split.js": SPLIT}, {"split.js": SPLIT.replace(
    "const share = (total * (1 + tip / 100)) / people\nfor (let p = 0; p < people; p++) console.log(share.toFixed(2))",
    "const cents = Math.round(total * (100 + tip))\nconst base = Math.floor(cents / people)\nfor (let p = 0; p < people; p++) console.log(((base + (p < cents % people ? 1 : 0)) / 100).toFixed(2))")})
def _(d):
    def shares(*a):
        try:
            return [round(float(x) * 100) for x in sh(d, "node", "split.js", *a)[1].split()]
        except ValueError:
            return []

    ok = lambda s, total, n: len(s) == n and sum(s) == total and max(s) - min(s) <= 1
    return {
        "100 for 3 adds up": ok(shares("100", "3"), 10000, 3),
        "awkward totals add up": ok(shares("99.99", "7"), 9999, 7) and ok(shares("0.05", "3"), 5, 3) and ok(shares("20", "3"), 2000, 3),
        "adds up with a tip": ok(shares("50", "3", "--tip", "15"), 5750, 3),
        "even split unchanged": shares("90", "3") == [3000] * 3,
    }


# 12 ------------------------------------------------------------------------------------------------
NOTES = '''"""Usage: notes.py add TEXT | rm N | list"""
import json
import sys
from pathlib import Path

DB = Path("notes.json")


def load():
    return json.loads(DB.read_text()) if DB.exists() else []


def main(args):
    notes = load()
    if args[0] == "add":
        notes.append(args[1])
        with open(DB, "w") as f:
            json.dump(notes, f)
    elif args[0] == "rm":
        notes.pop(int(args[1]) - 1)
        with open(DB, "w") as f:
            json.dump(notes, f)
    elif args[0] == "list":
        for i, n in enumerate(notes, 1):
            print(i, n)


main(sys.argv[1:])
'''


@task("lost-notes", "bug", "if it crashes while saving I lose all my notes", {"notes.py": NOTES},
      {"notes.py": NOTES.replace("import json\n", "import json\nimport os\n", 1).replace('''        with open(DB, "w") as f:
            json.dump(notes, f)
''', "        save(notes)\n").replace("def main(args):", '''def save(notes):
    tmp = DB.with_suffix(".tmp")
    with open(tmp, "w") as f:
        json.dump(notes, f)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, DB)


def main(args):''')})
def _(d):
    notes = ["note %d " % i + "x" * 100 for i in range(200)]

    def survives(*cmd):
        """The write fails partway (file size limit), as on a full disk: the old notes must still be there."""
        put(d, "notes.json", notes)
        sh(d, "python3", "notes.py", *cmd, limit=5000)
        return len(sh(d, "python3", "notes.py", "list")[1].splitlines()) >= 199

    lost_add, lost_rm = survives("add", "new"), survives("rm", "1")
    for f in d.iterdir():
        if f.is_file() and f.suffix != ".py":
            f.unlink()
    put(d, "notes.json", ["a", "b"])
    sh(d, "python3", "notes.py", "add", "c")
    sh(d, "python3", "notes.py", "rm", "1")
    return {
        "failed add keeps the old notes": lost_add,
        "failed rm keeps the old notes": lost_rm,
        "normal add and rm still work": sh(d, "python3", "notes.py", "list")[1].splitlines() == ["1 b", "2 c"],
    }
