# Rental

The counter of a small tool and equipment rental shop. Python 3, no dependencies, data in rental.json.

    python3 -m rental customer add Rosa 0611223344
    python3 -m rental customer add Bauhof 0388776655 --trade
    python3 -m rental tool add "Hammer drill" electric 12.00 50.00
    python3 -m rental tools
    python3 -m rental out Rosa 1 3
    python3 -m rental extend 1 2
    python3 -m rental back 1
    python3 -m rental repair 1
    python3 -m rental fixed 1
    python3 -m rental sell 1
    python3 -m rental overdue
    python3 -m rental payments Rosa
    python3 -m rental till 2026-03-02
    python3 -m rental log

- A tool has a price per day and a deposit. Its category is machine, electric, garden or access (ladders, scaffolds).
- `out CUSTOMER TOOL DAYS`: rent and deposit are paid when the tool goes out. 3 days from Monday means due on Thursday.
- `extend RENTAL DAYS`: the extra days are paid at once.
- `back RENTAL`: the deposit is handed back.
- `till DAY`: the takings of that day.

Tests: python3 -m unittest

Working on the code: docs/contributing.md
