"""Tests for Savings Goals CRUD, contribution, rebalance, and health check."""
import os
import tempfile
import unittest

from backend.app import create_app


class GoalsTestCase(unittest.TestCase):
    def setUp(self):
        fd, self.db_path = tempfile.mkstemp(suffix=".db")
        os.close(fd)
        self.app = create_app({"TESTING": True, "DATABASE_PATH": self.db_path, "SECRET_KEY": "test-secret"})
        self.client = self.app.test_client()
        login = self.client.post("/api/demo/login")
        self.headers = {"X-CSRF-Token": login.get_json()["csrfToken"]}

    def tearDown(self):
        if os.path.exists(self.db_path):
            os.remove(self.db_path)

    def test_01_health_endpoint(self):
        r = self.client.get("/api/health")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.get_json()["status"], "ok")

    def test_02_goal_lifecycle_and_rebalance(self):
        created = self.client.post("/api/goals", headers=self.headers, json={
            "name": "MacBook Pro",
            "target": 150000,
            "saved": 25000,
            "monthly": 12500,
            "targetDate": "2027-06-01",
            "priority": "High",
        })
        self.assertEqual(created.status_code, 201)
        gid = created.get_json()["goal"]["id"]

        contrib = self.client.post(f"/api/goals/{gid}/contribute", headers=self.headers, json={"amount": 10000})
        self.assertEqual(contrib.status_code, 200)
        self.assertEqual(contrib.get_json()["goal"]["saved"], 35000.0)

        rebal = self.client.post("/api/goals/rebalance", headers=self.headers)
        self.assertEqual(rebal.status_code, 200)
        self.assertTrue(len(rebal.get_json()["goals"]) >= 1)

        deleted = self.client.delete(f"/api/goals/{gid}", headers=self.headers)
        self.assertEqual(deleted.status_code, 200)


if __name__ == "__main__":
    unittest.main()
