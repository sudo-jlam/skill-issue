import argparse
import sys

from . import bookings, cleanup, invoices, money, reminders, report, store
from .messages import t


def add_member(data, a):
    data["members"].append({"id": store.new_id(data["members"]), "name": a.name, "email": a.email, "plan": a.plan, "tags": []})
    store.log(data, "member", a.name)
    return t("member_added", name=a.name)


def tag(data, a):
    m = store.member(data, a.name)
    m["tags"].append(a.tag)
    store.log(data, "tag", f"{a.name}, {a.tag}")
    return t("tagged", name=m["name"], tag=a.tag)


def add_class(data, a):
    c = {"id": store.new_id(data["classes"]), "title": a.title, "starts": a.starts, "capacity": a.capacity,
         "price_cents": money.cents(a.price), "status": "open"}
    data["classes"].append(c)
    store.log(data, "class", a.title)
    return t("class_added", id=c["id"], title=a.title)


def parser():
    p = argparse.ArgumentParser(prog="studio")
    sub = p.add_subparsers(required=True)

    def command(where, name, run, *args):
        c = where.add_parser(name)
        for arg in args:
            c.add_argument(arg)
        c.set_defaults(run=run)
        return c

    member = sub.add_parser("member").add_subparsers(required=True)
    command(member, "add", add_member, "name", "email").add_argument("--plan", default="basic", choices=["basic", "gold"])
    command(sub, "tag", tag, "name", "tag")
    klass = command(sub.add_parser("class").add_subparsers(required=True), "add", add_class, "title", "starts")
    klass.add_argument("capacity", type=int)
    klass.add_argument("price")
    command(sub, "book", lambda d, a: bookings.book(d, a.name, a.class_id), "name", "class_id")
    command(sub, "cancel", lambda d, a: bookings.cancel(d, a.name, a.class_id), "name", "class_id")
    command(sub, "cancel-class", lambda d, a: bookings.cancel_class(d, a.class_id), "class_id")
    command(sub, "roster", lambda d, a: bookings.roster(d, a.class_id), "class_id")
    command(sub, "invoices", lambda d, a: invoices.listing(d, a.name)).add_argument("name", nargs="?")
    command(sub, "pay", lambda d, a: invoices.pay(d, a.invoice_id), "invoice_id")
    command(sub, "report", lambda d, a: report.monthly(d, a.month), "month")
    command(sub, "reminders", lambda d, a: reminders.due(d))
    command(sub, "cleanup", lambda d, a: cleanup.run(d))
    command(sub, "log", lambda d, a: [f"{e['at']} {e['action']} {e['detail']}" for e in d["log"]])
    return p


def main(argv):
    args = parser().parse_args(argv)
    data = store.load()
    try:
        out = args.run(data, args)
    except store.StudioError as e:
        print(e, file=sys.stderr)
        return 1
    store.save(data)
    for line in [out] if isinstance(out, str) else out:
        print(line)
    return 0
