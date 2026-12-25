import os
import tempfile
import unittest
from unittest import mock

from rounds import ledger, store, visits
from rounds.cli import main


class RoundsTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        env = mock.patch.dict(os.environ, {"ROUNDS_DB": tmp.name + "/db.json", "ROUNDS_NOW": "2026-03-02T09:00", "ROUNDS_LANG": "en"})
        env.start()
        self.addCleanup(env.stop)
        main(["customer", "add", "Ana Reyes", "4 Mill Lane", "Alton", "0611223344", "20.00", "--first", "2026-03-02"])
        main(["customer", "add", "Ben Cole", "9 High Street", "Alton", "0622334455", "35.00", "--first", "2026-03-03"])

    def test_the_round_has_the_houses_of_the_day(self):
        self.assertEqual(visits.round_list(store.load(), "2026-03-02"), ["1 Alton, 4 Mill Lane, Ana Reyes: 20.00"])

    def test_a_cleaning_is_owed_until_it_is_paid(self):
        main(["clean", "1", "Tim"])
        self.assertEqual(ledger.owed(store.load(), 1), 2000)
        main(["pay", "1", "15.00", "cash"])
        self.assertEqual(ledger.card(store.load(), 1)[-1], "Owes 5.00")

    def test_a_cleaned_house_comes_back_after_its_weeks(self):
        main(["clean", "1", "Tim"])
        self.assertEqual(store.load()["customers"][0]["next"], "2026-03-30")

    def test_going_back_is_free(self):
        main(["clean", "1", "Tim"])
        main(["clean", "1", "Tim", "--free"])
        self.assertEqual(ledger.owed(store.load(), 1), 2000)

    def test_a_customer_who_left_is_not_cleaned(self):
        main(["stop", "1"])
        self.assertEqual(main(["clean", "1", "Tim"]), 1)
        self.assertEqual(store.load()["visits"], [])

    def test_the_customers_of_tomorrow_get_a_text(self):
        main(["night"])
        self.assertEqual([x["phone"] for x in store.load()["texts"]], ["0622334455"])


if __name__ == "__main__":
    unittest.main()
