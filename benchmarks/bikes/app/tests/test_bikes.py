import os
import tempfile
import unittest
from unittest import mock

from bikes import billing, stock, store
from bikes.cli import main


class BikesTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        env = mock.patch.dict(os.environ, {"BIKES_DB": tmp.name + "/db.json", "BIKES_NOW": "2026-03-02T09:00", "BIKES_LANG": "en"})
        env.start()
        self.addCleanup(env.stop)
        main(["customer", "add", "Ana", "0611223344"])
        main(["bike", "add", "Ana", "Trek FX2"])
        main(["part", "add", "pads", "Brake pads", "8.00", "20.00"])
        main(["receive", "pads", "10"])
        main(["checkin", "1", "brakes squeak", "--estimate", "100.00"])

    def test_parts_and_labour_are_billed(self):
        main(["use", "1", "pads", "2"])
        main(["labour", "1", "60"])
        main(["done", "1"])
        main(["pickup", "1", "card"])
        self.assertEqual([s["amount_cents"] for s in store.load()["sales"]], [8800])
        self.assertEqual(billing.bill(store.load(), 1)[-1], "Total 88.00")

    def test_card_adds_up_to_the_stock(self):
        main(["use", "1", "pads", "2"])
        self.assertEqual(stock.card(store.load(), "pads"), ["2026-03-02 +10 delivery", "2026-03-02 -2 job 1"])
        self.assertEqual(store.load()["parts"][0]["stock"], 8)

    def test_more_than_the_stock_is_refused(self):
        self.assertEqual(main(["use", "1", "pads", "11"]), 1)

    def test_a_bike_is_checked_in_once(self):
        self.assertEqual(main(["checkin", "1", "flat tyre"]), 1)
        self.assertEqual(len(store.load()["jobs"]), 1)

    def test_a_bike_leaves_only_when_finished(self):
        self.assertEqual(main(["pickup", "1", "cash"]), 1)
        self.assertEqual(store.load()["sales"], [])

    def test_till_without_sales(self):
        self.assertEqual(main(["till", "2026-03-02"]), 0)


if __name__ == "__main__":
    unittest.main()
