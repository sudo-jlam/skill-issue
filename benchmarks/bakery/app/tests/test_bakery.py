import contextlib
import io
import os
import tempfile
import unittest
from unittest import mock

from bakery import money, store
from bakery.cli import main


class BakeryTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        env = mock.patch.dict(os.environ, {"BAKERY_DB": tmp.name + "/db.json", "BAKERY_NOW": "2026-03-02T09:00", "BAKERY_LANG": "en"})
        env.start()
        self.addCleanup(env.stop)
        self.run_ok("customer", "add", "Nora", "0601020304")
        self.run_ok("customer", "add", "Cafe Roma", "0605060708", "--trade")
        self.run_ok("product", "add", "Baguette", "bread", "1.20", "200")
        self.run_ok("product", "add", "Brioche", "pastry", "6.00", "30")

    def run_cli(self, *args):
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            code = main(list(args))
        return code, out.getvalue(), err.getvalue()

    def run_ok(self, *args):
        code, out, err = self.run_cli(*args)
        self.assertEqual(code, 0, err)
        return out

    def test_order_total(self):
        out = self.run_ok("order", "nora", "2026-03-10T10:00", "Baguette=2", "Brioche=1")
        self.assertIn("8.40", out)

    def test_an_order_keeps_its_price(self):
        self.run_ok("order", "Nora", "2026-03-10T10:00", "Baguette=2")
        self.run_ok("product", "price", "Baguette", "1.50")
        self.assertIn("2.40", self.run_ok("orders", "2026-03-10"))

    def test_refusals_save_nothing(self):
        before = store.load()
        for args in (["Nora", "2026-03-01T10:00", "Baguette=2"], ["Nora", "2026-03-10T10:00", "Baguette"],
                     ["Nora", "2026-03-10T10:00", "Pizza=1"], ["Zoe", "2026-03-10T10:00", "Baguette=2"]):
            code, _, err = self.run_cli("order", *args)
            self.assertEqual(code, 1)
            self.assertTrue(err.strip())
        self.assertEqual(store.load(), before)

    def test_only_trade_customers_collect_before_paying(self):
        self.run_ok("order", "Nora", "2026-03-10T10:00", "Baguette=2")
        self.run_ok("order", "Cafe Roma", "2026-03-10T07:00", "Baguette=10")
        self.assertEqual(self.run_cli("collect", "1")[0], 1)
        self.run_ok("pay", "1", "2.00")
        self.run_ok("pay", "1")
        self.run_ok("collect", "1")
        self.run_ok("collect", "2")

    def test_paying_too_much_is_refused(self):
        self.run_ok("order", "Nora", "2026-03-10T10:00", "Baguette=2")
        self.assertEqual(self.run_cli("pay", "1", "5.00")[0], 1)

    def test_a_cancelled_order_is_not_baked(self):
        self.run_ok("order", "Nora", "2026-03-10T10:00", "Baguette=2")
        self.assertIn("Baguette", self.run_ok("bake", "2026-03-10"))
        self.run_ok("cancel", "1")
        self.assertNotIn("Baguette", self.run_ok("bake", "2026-03-10"))

    def test_money(self):
        self.assertEqual([money.cents("3"), money.cents("3.5"), money.cents("3.05")], [300, 350, 305])
        self.assertEqual([money.text(305), money.text(-50)], ["3.05", "-0.50"])


if __name__ == "__main__":
    unittest.main()
