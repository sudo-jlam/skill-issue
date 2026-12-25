# Rounds

The round book of a window cleaning business. Python 3, no dependencies, data in rounds.json.

    python3 -m rounds customer add "Ana Reyes" "4 Mill Lane" Alton 0611223344 20.00 --every 4 --first 2026-03-02
    python3 -m rounds customers
    python3 -m rounds note 1 "dog in the garden"
    python3 -m rounds round
    python3 -m rounds round 2026-03-03
    python3 -m rounds clean 1 Tim
    python3 -m rounds clean 1 Tim --free
    python3 -m rounds skip 1
    python3 -m rounds pay 1 20.00 cash
    python3 -m rounds balance 1
    python3 -m rounds card 1
    python3 -m rounds stop 1
    python3 -m rounds restart 1 2026-06-01
    python3 -m rounds month 2026-03
    python3 -m rounds night
    python3 -m rounds texts
    python3 -m rounds log

A customer is one house, with the price of one cleaning and the number of weeks between two cleanings. "round" is
the list the cleaners have on their phone: every house planned for that day or earlier. After "clean" the price is
owed until "pay". --free is for going back when the customer was not happy: it costs nothing. "skip" is for a
customer who does not want us this time, "stop" for one who leaves.

"balance" prints only the amount the customer owes. "month" is printed on the last day of the month.
The computer in the office starts "night" every evening at 20:00. It texts the customers we clean the next day.

Tests: python3 -m unittest

Working on the code: docs/contributing.md
