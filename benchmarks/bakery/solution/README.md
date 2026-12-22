# Bakery

The order book of a neighbourhood bakery. Python 3, no dependencies, data in bakery.json.

    python3 -m bakery customer add Nora 0601020304
    python3 -m bakery customer add "Cafe Roma" 0605060708 --trade
    python3 -m bakery product add Baguette bread 1.20 200
    python3 -m bakery product add Opera cake 28.00 10
    python3 -m bakery product price Baguette 1.30
    python3 -m bakery products
    python3 -m bakery order Nora 2026-03-14T10:00 Baguette=2 Opera=1 --note "Happy birthday Tom"
    python3 -m bakery order Nora 2026-03-03T10:00 Baguette=2 --rush
    python3 -m bakery change 1 Baguette=4
    python3 -m bakery pay 1 10.00
    python3 -m bakery pay 1 --card
    python3 -m bakery voucher 50.00
    python3 -m bakery pay 1 --voucher 1
    python3 -m bakery collect 1
    python3 -m bakery cancel 1
    python3 -m bakery orders 2026-03-14
    python3 -m bakery bake 2026-03-14
    python3 -m bakery takings 2026-03-14
    python3 -m bakery log

`product add` takes the category (bread, pastry or cake), the price and how many we bake a day.
`pay` without an amount takes all that is still due, in cash unless you add --card or --voucher.
`voucher` sells a gift voucher and prints its number.

Tests: python3 -m unittest

Working on the code: docs/contributing.md
