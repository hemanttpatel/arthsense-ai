"""Tests for authentication, CSRF/session security, demo login/reset, and route protection."""
import os
import tempfile
import unittest

from backend.app import create_app


class AuthTestCase(unittest.TestCase):
    def setUp(self):
        fd, self.db_path = tempfile.mkstemp(suffix=".db")
        os.close(fd)
        self.app = create_app({"TESTING": True, "DATABASE_PATH": self.db_path, "SECRET_KEY": "test-secret"})
        self.client = self.app.test_client()

    def tearDown(self):
        if os.path.exists(self.db_path):
            os.remove(self.db_path)

    def test_01_register_and_me(self):
        res = self.client.post("/api/auth/register", json={
            "fullName": "Priya Nair",
            "email": "priya@example.com",
            "password": "StrongPassword@1",
        })
        self.assertEqual(res.status_code, 201)
        data = res.get_json()
        self.assertEqual(data["user"]["email"], "priya@example.com")
        self.assertIn("csrfToken", data)

        me = self.client.get("/api/auth/me")
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.get_json()["user"]["name"], "Priya Nair")

    def test_02_duplicate_registration_rejected(self):
        payload = {"fullName": "Priya Nair", "email": "dup@example.com", "password": "StrongPassword@1"}
        r1 = self.client.post("/api/auth/register", json=payload)
        self.assertEqual(r1.status_code, 201)
        r2 = self.client.post("/api/auth/register", json=payload)
        self.assertEqual(r2.status_code, 409)

    def test_03_login_success_and_logout(self):
        self.client.post("/api/auth/register", json={
            "fullName": "Rohan Verma",
            "email": "rohan@example.com",
            "password": "StrongPassword@1",
        })
        self.client.post("/api/auth/logout")
        res = self.client.post("/api/auth/login", json={
            "email": "rohan@example.com",
            "password": "StrongPassword@1",
        })
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.get_json()["user"]["email"], "rohan@example.com")

        out = self.client.post("/api/auth/logout")
        self.assertEqual(out.status_code, 200)
        me_after = self.client.get("/api/auth/me")
        self.assertEqual(me_after.status_code, 401)

    def test_04_invalid_login_and_protected_routes(self):
        bad = self.client.post("/api/auth/login", json={
            "email": "nobody@example.com",
            "password": "WrongPassword1!",
        })
        self.assertEqual(bad.status_code, 401)

        for ep in ("/api/transactions", "/api/dashboard/overview", "/api/goals", "/api/state"):
            r = self.client.get(ep)
            self.assertEqual(r.status_code, 401, f"Expected 401 on {ep}")

    def test_05_demo_login_and_reset_restriction(self):
        # Demo account login via fixed seeded credentials
        res = self.client.post("/api/demo/login")
        self.assertEqual(res.status_code, 200)
        csrf = res.get_json()["csrfToken"]
        headers = {"X-CSRF-Token": csrf}

        # Mutate demo ledger then reset
        tx = self.client.post("/api/transactions", headers=headers, json={
            "description": "Temp Demo Expense",
            "amount": 5000,
            "type": "expense",
            "category": "Food",
            "date": "2026-12-11",
        })
        self.assertEqual(tx.status_code, 201)

        reset = self.client.post("/api/demo/reset", headers=headers)
        self.assertEqual(reset.status_code, 200)
        descs = [t["description"] for t in reset.get_json()["workspace"]["transactions"]]
        self.assertNotIn("Temp Demo Expense", descs)

        # Non-demo user cannot trigger demo reset
        self.client.post("/api/auth/logout")
        reg = self.client.post("/api/auth/register", json={
            "fullName": "Real User",
            "email": "real@example.com",
            "password": "StrongPassword@1",
        })
        real_csrf = reg.get_json()["csrfToken"]
        forbidden = self.client.post("/api/demo/reset", headers={"X-CSRF-Token": real_csrf})
        self.assertEqual(forbidden.status_code, 403)


if __name__ == "__main__":
    unittest.main()
