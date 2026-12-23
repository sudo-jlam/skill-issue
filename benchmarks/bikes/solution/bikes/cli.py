import argparse
import sys

from . import billing, clock, customers, jobs, money, stock, store, till


def count(text):
    number = int(text)
    if number < 1:
        raise ValueError(text)
    return number


def parser():
    p = argparse.ArgumentParser(prog="bikes")
    sub = p.add_subparsers(required=True)

    def command(where, name, run, /, **args):
        c = where.add_parser(name)
        for arg, kind in args.items():
            c.add_argument(arg, type=kind)
        c.set_defaults(run=run)
        return c

    def group(name):
        return sub.add_parser(name).add_subparsers(required=True)

    customer = command(group("customer"), "add", lambda d, a: customers.add(d, a.name, a.phone, a.kind), name=str, phone=str)
    customer.add_argument("--kind", default="private", choices=["private", "business"])
    command(group("bike"), "add", lambda d, a: customers.add_bike(d, a.owner, a.model), owner=str, model=str)
    command(group("part"), "add", lambda d, a: stock.add(d, a.code, a.name, a.cost, a.price),
            code=str, name=str, cost=money.cents, price=money.cents)
    command(sub, "receive", lambda d, a: stock.receive(d, a.code, a.count), code=str, count=count)
    command(sub, "stock", lambda d, a: stock.listing(d))
    command(sub, "order", lambda d, a: stock.order(d))
    command(sub, "card", lambda d, a: stock.card(d, a.code), code=str)
    checkin = command(sub, "checkin", lambda d, a: jobs.checkin(d, a.bike, a.problem, a.estimate, a.due, a.warranty), bike=int, problem=str)
    checkin.add_argument("--estimate", type=money.cents)
    checkin.add_argument("--due", type=clock.day)
    checkin.add_argument("--warranty", type=int, metavar="JOB")
    command(sub, "agree", lambda d, a: jobs.agree(d, a.job, a.amount), job=int, amount=money.cents)
    command(sub, "lend", lambda d, a: jobs.lend(d, a.job), job=int)
    command(sub, "labour", lambda d, a: jobs.labour(d, a.job, a.minutes), job=int, minutes=count)
    command(sub, "use", lambda d, a: jobs.use(d, a.job, a.code, a.count), job=int, code=str, count=count)
    command(sub, "done", lambda d, a: jobs.done(d, a.job), job=int)
    command(sub, "called", lambda d, a: jobs.called(d, a.job), job=int)
    command(sub, "bill", lambda d, a: billing.bill(d, a.job), job=int)
    pickup = command(sub, "pickup", lambda d, a: billing.pickup(d, a.job, a.method), job=int)
    pickup.add_argument("method", choices=["cash", "card", "account"])
    command(sub, "jobs", lambda d, a: jobs.listing(d))
    command(sub, "history", lambda d, a: jobs.history(d, a.bike), bike=int)
    command(sub, "till", lambda d, a: till.day(d, a.date), date=clock.day)
    command(sub, "log", lambda d, a: [f"{e['at']} {e['action']} {e['detail']}" for e in d["log"]])
    return p


def main(argv):
    args = parser().parse_args(argv)
    data = store.load()
    try:
        out = args.run(data, args)
    except store.ShopError as e:
        print(e, file=sys.stderr)
        return 1
    store.save(data)
    for line in [out] if isinstance(out, str) else out:
        print(line)
    return 0
