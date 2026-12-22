import argparse
import sys

from . import baking, customers, orders, payments, products, store


def show_log(data):
    return [f"{e['at']} {e['action']} {e['detail']}" for e in data["log"]]


def parser():
    p = argparse.ArgumentParser(prog="bakery")
    sub = p.add_subparsers(required=True)

    def command(where, name, run):
        c = where.add_parser(name)
        c.set_defaults(run=run)
        return c

    customer = sub.add_parser("customer").add_subparsers(required=True)
    c = command(customer, "add", lambda d, a: customers.add(d, a.name, a.phone, a.trade))
    c.add_argument("name")
    c.add_argument("phone")
    c.add_argument("--trade", action="store_true")

    product = sub.add_parser("product").add_subparsers(required=True)
    c = command(product, "add", lambda d, a: products.add(d, a.name, a.category, a.price, a.per_day))
    c.add_argument("name")
    c.add_argument("category", choices=products.CATEGORIES)
    c.add_argument("price")
    c.add_argument("per_day", type=int)
    c = command(product, "price", lambda d, a: products.set_price(d, a.name, a.price))
    c.add_argument("name")
    c.add_argument("price")
    command(sub, "products", lambda d, a: products.listing(d))

    c = command(sub, "order", lambda d, a: orders.place(d, a.customer, a.pickup, a.items, a.note))
    c.add_argument("customer")
    c.add_argument("pickup")
    c.add_argument("items", nargs="+", metavar="product=number")
    c.add_argument("--note", default="")
    command(sub, "cancel", lambda d, a: orders.cancel(d, a.order_id)).add_argument("order_id", type=int)
    command(sub, "collect", lambda d, a: orders.collect(d, a.order_id)).add_argument("order_id", type=int)
    c = command(sub, "pay", lambda d, a: payments.pay(d, a.order_id, a.amount))
    c.add_argument("order_id", type=int)
    c.add_argument("amount", nargs="?")

    command(sub, "orders", lambda d, a: orders.listing(d, a.day)).add_argument("day")
    command(sub, "bake", lambda d, a: baking.todo(d, a.day)).add_argument("day")
    command(sub, "takings", lambda d, a: payments.takings(d, a.day)).add_argument("day")
    command(sub, "log", lambda d, a: show_log(d))
    return p


def main(argv):
    args = parser().parse_args(argv)
    data = store.load()
    try:
        out = args.run(data, args)
    except store.BakeryError as e:
        print(e, file=sys.stderr)
        return 1
    store.save(data)
    for line in [out] if isinstance(out, str) else out:
        print(line)
    return 0
