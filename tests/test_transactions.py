"""Tests for transaction CRUD, bulk delete, CSV import/export, and cross-user isolation."""
import os
import tempfile
import unittest

from backend.app import create_app


class TransactionsTestCase(unittest.TestCase):
    def setUp(self):
        fd, self.db_path = tempfile.mkstemp(suffix=".db")
        os.close(fd)
        self.app = create_app({"TESTING": True, "DATABASE_PATH": self.db_path, "SECRET_KEY": "test-secret"})
        self.client = self.app.test_client()
        reg = self.client.post("/api/auth/register", json={
            "fullName": "User Alpha",
            "email": "alpha@example.com",
            "password": "StrongPassword@1",
        })
        self.headers = {"X-CSRF-Token": reg.get_json()["csrfToken"]}

    def tearDown(self):
        if os.path.exists(self.db_path):
            os.remove(self.db_path)

    def test_01_create_update_delete_transaction(self):
        created = self.client.post("/api/transactions", headers=self.headers, json={
            "description": "Metro Recharge",
            "amount": 1200,
            "type": "expense",
            "category": "Transport",
            "date": "2026-12-10",
            "paymentMode": "UPI",
        })
        self.assertEqual(created.status_code, 201)
        tx = created.get_json()["transaction"]
        tx_id = tx["id"]

        updated = self.client.put(f"/api/transactions/{tx_id}", headers=self.headers, json={
            "description": "Metro Monthly Pass",
            "amount": 1500,
            "type": "expense",
            "category": "Transport",
            "date": "2026-12-10",
        })
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.get_json()["transaction"]["amount"], 1500)

        deleted = self.client.delete(f"/api/transactions/{tx_id}", headers=self.headers)
        self.assertEqual(deleted.status_code, 200)

        missing = self.client.get(f"/api/transactions/{tx_id}")
        self.assertEqual(missing.status_code, 404)

    def test_02_user_data_isolation(self):
        c = self.client.post("/api/transactions", headers=self.headers, json={
            "description": "Alpha Secret Bonus",
            "amount": 25000,
            "type": "income",
            "category": "Income",
            "date": "2026-12-10",
        })
        alpha_tx_id = c.get_json()["transaction"]["id"]

        # Switch to User Beta
        self.client.post("/api/auth/logout")
        reg_b = self.client.post("/api/auth/register", json={
            "fullName": "User Beta",
            "email": "beta@example.com",
            "password": "StrongPassword@1",
        })
        beta_headers = {"X-CSRF-Token": reg_b.get_json()["csrfToken"]}

        list_b = self.client.get("/api/transactions").get_json()["transactions"]
        self.assertFalse(any(t["id"] == alpha_tx_id for t in list_b))
        self.assertEqual(self.client.get(f"/api/transactions/{alpha_tx_id}").status_code, 404)
        self.assertEqual(self.client.delete(f"/api/transactions/{alpha_tx_id}", headers=beta_headers).status_code, 404)

    def test_03_csv_validation_import_and_export(self):
        bad_csv = self.client.post("/api/transactions/import", headers=self.headers, json={
            "csvText": "Date,Description,Category,Type,Amount\n2026-12-10,Invalid,-100,expense,-50"
        })
        self.assertEqual(bad_csv.status_code, 400)

        good_csv = (
            "Date,Description,Category,Type,Amount\n"
            "2026-12-10,Book Store,Education,expense,950\n"
            "2026-12-11,Cashback,Income,income,450"
        )
        imp1 = self.client.post("/api/transactions/import", headers=self.headers, json={"csvText": good_csv})
        self.assertEqual(imp1.status_code, 200)
        self.assertEqual(imp1.get_json()["imported"], 2)

        # Duplicate detection on re-import
        imp2 = self.client.post("/api/transactions/import", headers=self.headers, json={"csvText": good_csv})
        self.assertEqual(imp2.status_code, 200)
        self.assertEqual(imp2.get_json()["duplicates"], 2)

        exp = self.client.get("/api/transactions/export")
        self.assertEqual(exp.status_code, 200)
        self.assertIn(b"Book Store", exp.data)


if __name__ == "__main__":
    unittest.main()
