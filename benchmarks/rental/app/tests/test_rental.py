import contextlib
import io
import os
import tempfile
import unittest
from unittest import mock

from rental import overdue, store, till
from rental.cli import main


class RentalTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.enter({"RENTAL_DB": tmp.name + "/db.json", "RENTAL_NOW": "2026-03-02T09:00"})
        self.run_ok("customer", "add", "Rosa", "0611223344")
        self.run_ok("tool", "add", "Hammer drill", "electric", "12.00", "50.00")

    def enter(self, values):
        env = mock.patch.dict(os.environ, values)
        env.start()
        self.addCleanup(env.stop)

    def call(self, *args):
        with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            return main(list(args))

    def run_ok(self, *args):
        self.assertEqual(self.call(*args), 0)

    def amounts(self):
        return [p["amount_cents"] for p in store.load()["payments"]]

    def test_rent_and_deposit_are_paid_when_the_tool_goes_out(self):
        self.run_ok("out", "Rosa", "1", "3")
        self.assertEqual(self.amounts(), [3600, 5000])
        self.assertEqual(store.load()["rentals"][0]["due"], "2026-03-05")

    def test_a_tool_that_is_out_cannot_go_out(self):
        self.run_ok("out", "Rosa", "1", "3")
        self.assertEqual(self.call("out", "Rosa", "1", "1"), 1)

    def test_extending_moves_the_due_day(self):
        self.run_ok("out", "Rosa", "1", "2")
        self.run_ok("extend", "1", "1")
        self.assertEqual(store.load()["rentals"][0]["due"], "2026-03-05")
        self.assertEqual(sum(self.amounts()), 3600 + 5000)

    def test_the_deposit_goes_back(self):
        self.run_ok("out", "Rosa", "1", "3")
        self.run_ok("back", "1")
        self.assertEqual(sum(self.amounts()), 3600)

    def test_a_tool_in_repair_stays_in(self):
        self.run_ok("repair", "1")
        self.assertEqual(self.call("out", "Rosa", "1", "1"), 1)
        self.run_ok("fixed", "1")
        self.run_ok("out", "Rosa", "1", "1")

    def test_overdue_starts_the_day_after(self):
        self.run_ok("out", "Rosa", "1", "1")
        self.enter({"RENTAL_NOW": "2026-03-03T18:00"})
        self.assertEqual(overdue.listing(store.load()), [])
        self.enter({"RENTAL_NOW": "2026-03-04T09:00"})
        self.assertEqual(overdue.listing(store.load()), ["Rosa (0611223344): Hammer drill, due 2026-03-03"])

    def test_the_till_starts_with_the_rent_of_the_day(self):
        self.run_ok("out", "Rosa", "1", "3")
        self.assertEqual(till.day(store.load(), "2026-03-02")[0], "2026-03-02: rent 36.00")


if __name__ == "__main__":
    unittest.main()
