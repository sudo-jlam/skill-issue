import argparse
import sys

from . import clock, customers, ledger, money, store, texts, visits


def count(text):
    number = int(text)
    if number < 1:
        raise ValueError(text)
    return number


def parser():
    p = argparse.ArgumentParser(prog="rounds")
    sub = p.add_subparsers(required=True)

    def command(where, name, run, /, **args):
        c = where.add_parser(name)
        for arg, kind in args.items():
            c.add_argument(arg, type=kind)
        c.set_defaults(run=run)
        return c

    group = sub.add_parser("customer").add_subparsers(required=True)
    add = command(group, "add", lambda d, a: customers.add(d, a.name, a.address, a.village, a.phone, a.price, a.every, a.first),
                  name=str, address=str, village=str, phone=str, price=money.cents)
    add.add_argument("--every", type=count, default=4, help="weeks between two cleanings")
    add.add_argument("--first", type=clock.day, help="day of the first cleaning")
    command(sub, "customers", lambda d, a: customers.listing(d))
    command(sub, "note", lambda d, a: customers.note(d, a.customer, a.text), customer=int, text=str)
    command(sub, "extra", lambda d, a: customers.extra(d, a.customer, a.what, a.price), customer=int, what=str, price=money.cents)
    command(sub, "raise", lambda d, a: customers.raise_prices(d, a.percent), percent=count)
    command(sub, "doubles", lambda d, a: customers.doubles(d))
    command(sub, "forget", lambda d, a: customers.forget(d, a.customer), customer=int)
    command(sub, "stop", lambda d, a: customers.stop(d, a.customer), customer=int)
    command(sub, "restart", lambda d, a: customers.restart(d, a.customer, a.first), customer=int, first=clock.day)
    round_ = command(sub, "round", lambda d, a: visits.round_list(d, a.day))
    round_.add_argument("day", type=clock.day, nargs="?")
    clean = command(sub, "clean", lambda d, a: visits.clean(d, a.customer, a.cleaner, a.free), customer=int, cleaner=str)
    clean.add_argument("--free", action="store_true", help="done again because the customer was not happy")
    command(sub, "skip", lambda d, a: visits.skip(d, a.customer), customer=int)
    command(sub, "month", lambda d, a: visits.month(d, a.month), month=clock.month)
    pay = command(sub, "pay", lambda d, a: ledger.pay(d, a.customer, a.amount, a.method), customer=int, amount=money.cents)
    pay.add_argument("method", choices=["cash", "bank"])
    command(sub, "balance", lambda d, a: ledger.balance(d, a.customer), customer=int)
    command(sub, "card", lambda d, a: ledger.card(d, a.customer), customer=int)
    command(sub, "night", lambda d, a: texts.night(d))
    command(sub, "texts", lambda d, a: texts.listing(d))
    command(sub, "log", lambda d, a: [f"{e['at']} {e['action']} {e['detail']}" for e in d["log"]])
    return p


def main(argv):
    args = parser().parse_args(argv)
    data = store.load()
    try:
        out = args.run(data, args)
    except store.RoundsError as e:
        print(e, file=sys.stderr)
        return 1
    store.save(data)
    for line in [out] if isinstance(out, str) else out:
        print(line)
    return 0
