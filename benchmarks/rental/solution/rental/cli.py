import argparse
import sys

from . import customers, overdue, payments, rentals, reservations, store, till, tools


def show_log(data):
    return [f"{e['at']} {e['action']} {e['detail']}" for e in data["log"]]


def parser():
    p = argparse.ArgumentParser(prog="rental")
    commands = p.add_subparsers(required=True)

    def command(where, name, run):
        c = where.add_parser(name)
        c.set_defaults(run=run)
        return c

    def number(c, *names):
        for name in names:
            c.add_argument(name, type=int)

    c = command(commands.add_parser("customer").add_subparsers(required=True), "add",
                lambda d, a: customers.add(d, a.name, a.phone, a.trade))
    c.add_argument("name")
    c.add_argument("phone")
    c.add_argument("--trade", action="store_true")

    c = command(commands.add_parser("tool").add_subparsers(required=True), "add",
                lambda d, a: tools.add(d, a.name, a.category, a.day_price, a.deposit))
    c.add_argument("name")
    c.add_argument("category", choices=tools.CATEGORIES)
    c.add_argument("day_price")
    c.add_argument("deposit")

    c = command(commands, "out", lambda d, a: rentals.out(d, a.customer, a.tool_id, a.days))
    c.add_argument("customer")
    number(c, "tool_id", "days")
    number(command(commands, "extend", lambda d, a: rentals.extend(d, a.rental_id, a.days)), "rental_id", "days")
    c = command(commands, "back", lambda d, a: rentals.back(d, a.rental_id, a.damage))
    number(c, "rental_id")
    c.add_argument("--damage", metavar="AMOUNT")
    c = command(commands, "reserve", lambda d, a: reservations.reserve(d, a.customer, a.tool_id, a.first_day, a.days))
    c.add_argument("customer")
    number(c, "tool_id")
    c.add_argument("first_day")
    number(c, "days")

    command(commands, "tools", lambda d, a: tools.listing(d))
    number(command(commands, "repair", lambda d, a: tools.repair(d, a.tool_id)), "tool_id")
    number(command(commands, "fixed", lambda d, a: tools.fixed(d, a.tool_id)), "tool_id")
    number(command(commands, "serviced", lambda d, a: tools.serviced(d, a.tool_id)), "tool_id")
    number(command(commands, "sell", lambda d, a: tools.sell(d, a.tool_id)), "tool_id")

    command(commands, "overdue", lambda d, a: overdue.listing(d))
    command(commands, "payments", lambda d, a: payments.listing(d, a.customer)).add_argument("customer")
    command(commands, "till", lambda d, a: till.day(d, a.day)).add_argument("day")
    command(commands, "log", lambda d, a: show_log(d))
    return p


def main(argv):
    args = parser().parse_args(argv)
    data = store.load()
    try:
        answer = args.run(data, args)
    except store.RentalError as e:
        print(e, file=sys.stderr)
        return 1
    store.save(data)
    for line in [answer] if isinstance(answer, str) else answer:
        print(line)
    return 0
