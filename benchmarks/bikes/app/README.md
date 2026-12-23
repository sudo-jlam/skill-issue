# Bikes

Check-in, parts and bills for a bicycle repair shop. Python 3, no dependencies, data in bikes.json.

    python3 -m bikes customer add Ana 0611223344 --kind business
    python3 -m bikes bike add Ana "Trek FX2"
    python3 -m bikes part add pads "Brake pads" 8.00 20.00
    python3 -m bikes receive pads 10
    python3 -m bikes stock
    python3 -m bikes card pads
    python3 -m bikes checkin 1 "brakes squeak" --estimate 80.00 --due 2026-03-06
    python3 -m bikes labour 1 45
    python3 -m bikes use 1 pads 2
    python3 -m bikes done 1
    python3 -m bikes called 1
    python3 -m bikes bill 1
    python3 -m bikes pickup 1 card
    python3 -m bikes jobs
    python3 -m bikes history 1
    python3 -m bikes till 2026-03-02
    python3 -m bikes log

A part has two prices: what it costs us, then what the customer pays. The estimate is what we told the customer
at check-in, the due date is the day we promised the bike for; both can be left out. "called" notes that we
phoned the customer to say the bike is ready. A bike is paid for at pickup: cash, card or account.

The jobs list is on the screen in the workshop, till is printed every evening. Tests: python3 -m unittest

Working on the code: docs/contributing.md
