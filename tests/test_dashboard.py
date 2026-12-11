"""Tests for Dashboard KPI math, Health, Forecast, Crisis Radar, and AI Copilot demo mode."""
import os
import tempfile
import unittest

from backend.app import create_app


class DashboardAndAiTestCase(unittest.TestCase):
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

    def test_01_dashboard_kpi_consistency(self):
        r = self.client.get("/api/dashboard/overview")
        self.assertEqual(r.status_code, 200)
        ov = r.get_json()["overview"]
        self.assertEqual(ov["liquidCash"], 145000.0)
        self.assertEqual(ov["totalSavings"], 340000.0)
        self.assertEqual(ov["totalBalance"], 485000.0)
        self.assertEqual(ov["monthlyIncome"], 125000.0)
        self.assertEqual(ov["monthlyExpenses"], 80000.0)
        self.assertEqual(ov["monthlySurplus"], 45000.0)
        self.assertAlmostEqual(ov["savingsRate"], 36.0, places=1)
        self.assertAlmostEqual(ov["runwayMonths"], 4.25, places=2)

    def test_02_health_forecast_and_intelligence(self):
        h = self.client.get("/api/dashboard/health")
        self.assertEqual(h.status_code, 200)
        self.assertGreaterEqual(h.get_json()["healthScore"], 0)
        self.assertLessEqual(h.get_json()["healthScore"], 100)

        f = self.client.get("/api/dashboard/forecast")
        self.assertEqual(f.status_code, 200)
        self.assertIn("forecast", f.get_json())

        intel = self.client.get("/api/dashboard/intelligence")
        self.assertEqual(intel.status_code, 200)
        self.assertIsInstance(intel.get_json()["risks"], list)

    def test_03_ai_copilot_demo_english_and_hindi(self):
        en = self.client.post("/api/ai-chat", headers=self.headers, json={
            "question": "Can I afford a ₹75,000 laptop?",
            "language": "en",
        })
        self.assertEqual(en.status_code, 200)
        en_data = en.get_json()
        self.assertTrue(len(en_data["text"]) > 10)
        self.assertIn("mode", en_data)

        hi = self.client.post("/api/ai-chat", headers=self.headers, json={
            "question": "मेरा सबसे बड़ा वित्तीय जोखिम क्या है?",
            "language": "hi",
        })
        self.assertEqual(hi.status_code, 200)
        self.assertTrue(len(hi.get_json()["text"]) > 10)


if __name__ == "__main__":
    unittest.main()
