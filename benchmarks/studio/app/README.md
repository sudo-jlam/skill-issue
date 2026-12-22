# Studio

Bookings and invoices for a small yoga studio. Python 3, no dependencies, data in studio.json.

    python3 -m studio member add Ana ana@example.com --plan gold
    python3 -m studio tag Ana student
    python3 -m studio class add "Slow flow" 2026-03-10T18:00 12 20.00
    python3 -m studio book Ana 1
    python3 -m studio cancel Ana 1
    python3 -m studio roster 1
    python3 -m studio invoices Ana
    python3 -m studio pay 1
    python3 -m studio report 2026-03
    python3 -m studio reminders
    python3 -m studio cleanup

Reminders runs from cron every hour, cleanup every night. Tests: python3 -m unittest

Working on the code: docs/contributing.md
