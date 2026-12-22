import os
import tempfile
import unittest
from unittest import mock

from studio import bookings, invoices, report, store
from studio.cli import main


class StudioTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        env = mock.patch.dict(os.environ, {"STUDIO_DB": tmp.name + "/db.json", "STUDIO_NOW": "2026-03-02T09:00"})
        env.start()
        self.addCleanup(env.stop)
        main(["member", "add", "Ana", "ana@example.com"])
        main(["member", "add", "Bob", "bob@example.com", "--plan", "gold"])
        main(["class", "add", "Slow flow", "2026-03-14T18:00", "5", "20.00"])

    def test_booking_bills_the_member(self):
        main(["book", "Ana", "1"])
        main(["book", "Bob", "1"])
        self.assertEqual([i["amount_cents"] for i in store.load()["invoices"]], [2000, 1800])

    def test_booking_twice_is_refused(self):
        main(["book", "Ana", "1"])
        self.assertEqual(main(["book", "Ana", "1"]), 1)

    def test_early_cancel_costs_nothing(self):
        main(["book", "Ana", "1"])
        main(["cancel", "Ana", "1"])
        self.assertEqual(bookings.roster(store.load(), 1), [])
        self.assertEqual(invoices.listing(store.load()), [])

    def test_report_first_line(self):
        main(["book", "Ana", "1"])
        main(["pay", "1"])
        self.assertEqual(report.monthly(store.load(), "2026-03")[0], "2026-03: billed 20.00, paid 20.00")


if __name__ == "__main__":
    unittest.main()
