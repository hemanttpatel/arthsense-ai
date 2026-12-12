"""SQLite database initialization, connection management, and demo seeding."""
import json
import sqlite3
from pathlib import Path
from flask import current_app, g
from werkzeug.security import generate_password_hash

SCHEMA_SQL = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    description TEXT NOT NULL,
    amount REAL NOT NULL CHECK (amount > 0),
    type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
    category TEXT NOT NULL,
    transaction_date TEXT NOT NULL,
    payment_mode TEXT NOT NULL DEFAULT 'UPI',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_tx_user_date ON transactions(user_id, transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_tx_user_cat ON transactions(user_id, category);

CREATE TABLE IF NOT EXISTS savings_goals (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    target_amount REAL NOT NULL CHECK (target_amount > 0),
    saved_amount REAL NOT NULL DEFAULT 0 CHECK (saved_amount >= 0),
    monthly_contribution REAL NOT NULL DEFAULT 0 CHECK (monthly_contribution >= 0),
    target_date TEXT NOT NULL,
    priority TEXT NOT NULL DEFAULT 'Medium',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_goals_user ON savings_goals(user_id);

CREATE TABLE IF NOT EXISTS recurring_transactions (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    amount REAL NOT NULL CHECK (amount >= 0),
    category TEXT NOT NULL,
    payment_day INTEGER NOT NULL CHECK (payment_day BETWEEN 1 AND 31),
    is_essential INTEGER NOT NULL DEFAULT 1,
    is_active INTEGER NOT NULL DEFAULT 1,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_rec_user ON recurring_transactions(user_id);

CREATE TABLE IF NOT EXISTS financial_notes (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_notes_user ON financial_notes(user_id);

CREATE TABLE IF NOT EXISTS app_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE,
    settings_json TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS app_state (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE,
    state_json TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
"""

DEMO_PROFILE_SETTINGS = {
    "name": "Aarav Sharma",
    "role": "Product Designer • Bengaluru",
    "monthlyIncome": 125000,
    "fixedExpenses": 48500,
    "variableExpenses": 31500,
    "existingSavings": 340000,
    "liquidCash": 145000,
    "outstandingDebt": 185000,
    "monthlyDebtPayment": 12500,
    "riskSensitivity": "balanced",
    "period": "this_month",
    "theme": "dark",
    "wealthMode": "balanced",
    "sidebarCollapsed": False,
    "assistantLang": "en"
}

DEMO_TRANSACTIONS = [
    ("t1", "2026-12-01", "Monthly Salary Credit — Studio Craft", "Income", "income", 110000, "NetBanking"),
    ("t2", "2026-12-02", "UI Consulting Retainer (Freelance)", "Income", "income", 15000, "NetBanking"),
    ("t3", "2026-12-03", "Swiggy & Zomato Orders (Week 1)", "Food", "expense", 4250, "UPI"),
    ("t4", "2026-12-05", "House Rent Transfer — Indiranagar", "Housing", "expense", 28000, "NetBanking"),
    ("t5", "2026-12-06", "Metro Card & Uber Commute", "Transport", "expense", 3100, "UPI"),
    ("t6", "2026-12-07", "HDFC Personal Loan EMI", "Other", "expense", 12500, "NetBanking"),
    ("t7", "2026-12-08", "BigBasket Monthly Groceries", "Food", "expense", 6800, "UPI"),
    ("t8", "2026-12-08", "BESCOM Electricity & Water Bill", "Utilities", "expense", 2450, "UPI"),
    ("t9", "2026-12-09", "Apollo Pharmacy & Dental Checkup", "Healthcare", "expense", 3800, "Credit Card"),
    ("t10", "2026-11-28", "End-of-Month Dining & Cafe Outings", "Food", "expense", 5400, "UPI"),
    ("t11", "2026-11-25", "Myntra Winter Apparel", "Shopping", "expense", 7200, "Credit Card"),
    ("t12", "2026-11-20", "Coursera & Design Systems Course", "Education", "expense", 4100, "Credit Card"),
    ("t13", "2026-11-18", "Cloud & AI Subscriptions", "Education", "expense", 3400, "Credit Card"),
    ("t14", "2026-11-15", "Cult.fit & OTT Streaming", "Entertainment", "expense", 2499, "UPI"),
    ("t15", "2026-11-12", "ACT Fibernet & Mobile", "Utilities", "expense", 1899, "UPI"),
    ("t16", "2026-11-05", "House Rent Transfer", "Housing", "expense", 28000, "NetBanking"),
    ("t17", "2026-11-01", "Monthly Salary Credit", "Income", "income", 110000, "NetBanking")
]

DEMO_GOALS = [
    ("g1", "MacBook Pro / Work Laptop", 60000, 28000, 8000, "2027-04-30", "High"),
    ("g2", "6-Month Emergency Shield", 450000, 340000, 15000, "2027-08-31", "Critical"),
    ("g3", "AI & Design Certification", 90000, 25000, 10000, "2027-06-30", "Medium"),
    ("g4", "Close Personal Loan Early", 185000, 40000, 12500, "2027-11-30", "High"),
    ("g5", "Ladakh Bike & Trek Trip", 55000, 12000, 7000, "2027-05-15", "Low")
]

DEMO_RECURRING = [
    ("r1", "House Rent (Indiranagar 2BHK)", 28000, "Housing", 5, 1, 1),
    ("r2", "Personal Loan EMI (HDFC)", 12500, "Other", 7, 1, 1),
    ("r3", "Nifty 50 & FlexiCap SIP", 15000, "Other", 10, 0, 1),
    ("r4", "ACT Fibernet & Jio Postpaid", 1899, "Utilities", 12, 1, 1),
    ("r5", "Cult.fit + OTT Bundle (Netflix/Prime)", 2499, "Entertainment", 15, 0, 1),
    ("r6", "Cloud & AI Tools (Figma/GPT)", 3400, "Education", 18, 0, 1),
    ("r7", "Parents Health Insurance", 2800, "Healthcare", 22, 1, 1)
]

DEMO_EXTENDED_STATE = {
    "purchaseAdvisor": {"itemName": "MacBook / Work Laptop", "price": 60000, "emiMonths": 6, "emiRate": 0},
    "twin": {
        "incomeDeltaPct": 8, "rentDeltaPct": 0, "inflationPct": 6, "sipStepUpPct": 10,
        "lifestyleCreepPct": 3, "unexpectedMedical": 0, "newSubscription": 0,
        "freelanceBoost": 0, "incomeLossMonths": 0, "horizonMonths": 12
    },
    "whatIf": {
        "optimistic": {"incomePct": 15, "expensePct": -10, "savingsAdd": 8000, "debtAdd": 4000, "unexpected": 0},
        "realistic": {"incomePct": 5, "expensePct": 4, "savingsAdd": 2000, "debtAdd": 0, "unexpected": 12000},
        "stress": {"incomePct": -20, "expensePct": 12, "savingsAdd": -5000, "debtAdd": 0, "unexpected": 45000}
    },
    "reviewedRisks": [],
    "dismissedAnomalies": [],
    "flightPlan": {"targetSavings": 600000, "targetDate": "2027-12-31", "plannedPurchase": 60000},
    "decisionReplay": {"preset": "laptop_75k", "title": "Buy ₹75,000 Laptop", "cost": 75000, "monthlyDelta": 0},
    "taxProfile": {"sec80c": 85000, "sec80d": 25000, "nps": 0, "hra": 120000},
    "timeMachine": {"horizonYears": 15, "stepUpPct": 10, "carPurchase": True, "homePurchase": True, "sabbatical": False},
    "splitBills": [
        {"id": "sb1", "title": "Coorg Weekend Trip", "total": 9600, "friends": ["Riya", "Kabir", "Meera"], "perPerson": 2400, "paidBy": "You", "settledCount": 1, "upiId": "aarav@okicici"}
    ],
    "monthlyHistory": [
        {"month": "Jul 2026", "income": 115000, "expenses": 74200, "forecastSavings": 38000, "actualSavings": 40800, "food": 12200, "shopping": 6400, "housing": 28000, "transport": 4200, "entertainment": 4100, "utilities": 4200, "healthcare": 2100, "education": 3000, "other": 10000, "recommendation": "Shift ₹5,000 idle cash to liquid fund", "outcome": "Earned +₹1,420 extra"},
        {"month": "Aug 2026", "income": 122000, "expenses": 79500, "forecastSavings": 41000, "actualSavings": 42500, "food": 13800, "shopping": 8900, "housing": 28000, "transport": 4500, "entertainment": 4800, "utilities": 4300, "healthcare": 1800, "education": 3400, "other": 10000, "recommendation": "Cap weekend delivery at ₹3,500", "outcome": "Overspent by ₹1,100"},
        {"month": "Sep 2026", "income": 118000, "expenses": 84100, "forecastSavings": 39000, "actualSavings": 33900, "food": 15100, "shopping": 11200, "housing": 28000, "transport": 4100, "entertainment": 5200, "utilities": 4400, "healthcare": 2700, "education": 3400, "other": 10000, "recommendation": "Pause unused OTT add-ons", "outcome": "Saved ₹1,200/mo"},
        {"month": "Oct 2026", "income": 130000, "expenses": 88200, "forecastSavings": 44000, "actualSavings": 41800, "food": 14900, "shopping": 13500, "housing": 28000, "transport": 4900, "entertainment": 5900, "utilities": 4500, "healthcare": 2400, "education": 4100, "other": 10000, "recommendation": "Pre-fund Diwali gifting budget", "outcome": "Zero card debt"},
        {"month": "Nov 2026", "income": 125000, "expenses": 76400, "forecastSavings": 45000, "actualSavings": 48600, "food": 13900, "shopping": 7200, "housing": 28000, "transport": 3800, "entertainment": 3900, "utilities": 4300, "healthcare": 2200, "education": 4100, "other": 9000, "recommendation": "Redirect bonus to Emergency Fund", "outcome": "+₹18,000 added"},
        {"month": "Dec 2026", "income": 125000, "expenses": 80000, "forecastSavings": 46000, "actualSavings": 45000, "food": 16400, "shopping": 6800, "housing": 28000, "transport": 3600, "entertainment": 4200, "utilities": 4350, "healthcare": 3800, "education": 3850, "other": 9000, "recommendation": "Stagger Dec 5–12 bill cluster", "outcome": "In Progress"}
    ],
    "productCatalog": [
        {"barcode": "8901058851234", "name": "Maggi Noodles (Pack)", "price": 70},
        {"barcode": "8901030812345", "name": "Amul Toned Milk (1L)", "price": 66},
        {"barcode": "8901491101234", "name": "Basmati Rice (1kg)", "price": 145},
        {"barcode": "8901725123456", "name": "Filter Coffee (200g)", "price": 240},
        {"barcode": "8906009123456", "name": "Olive Oil (500ml)", "price": 499},
        {"barcode": "8901425001234", "name": "Whole Wheat Bread", "price": 55}
    ],
    "currentBill": [
        {"id": "b1", "barcode": "8901030812345", "name": "Amul Toned Milk (1L)", "price": 66, "qty": 2},
        {"id": "b2", "barcode": "8901425001234", "name": "Whole Wheat Bread", "price": 55, "qty": 1}
    ],
    "billSettings": {"taxPct": 0, "discountPct": 0, "merchantName": "ArthSense Retail Studio", "merchantGstin": "29AABCA1234F1Z5", "customerNote": ""},
    "savedBills": [],
    "sipPlans": [
        {"id": "s1", "name": "Nifty 50 Index Fund SIP", "monthly": 10000, "expectedReturn": 12, "stepUpPct": 10, "active": True},
        {"id": "s2", "name": "Parag Parikh FlexiCap SIP", "monthly": 5000, "expectedReturn": 13, "stepUpPct": 10, "active": True}
    ],
    "swapHistory": [
        {"id": "sw1", "from": "Late-Night Food Delivery", "to": "Nifty 50 Index SIP", "monthlyAmount": 2500, "rate": 12, "fiveYearValue": 206216, "date": "2026-12-01"}
    ],
    "chatMessages": [
        {
            "role": "assistant",
            "text": "Namaste Aarav! Your money health score is 82/100. Ask me if you can afford something, how an income drop affects you, or where to save first.",
            "cards": [
                {"label": "Monthly Surplus", "value": "₹45,000", "tone": "teal"},
                {"label": "Safety Runway", "value": "4.25 Months", "tone": "blue"}
            ]
        }
    ]
}


def get_db() -> sqlite3.Connection:
    if "db" not in g:
        db_path = Path(current_app.config["DATABASE_PATH"])
        db_path.parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(str(db_path))
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        g.db = conn
    return g.db


def close_db(e=None):
    db = g.pop("db", None)
    if db is not None:
        db.close()


def seed_user_workspace(db: sqlite3.Connection, user_id: int, full_name: str, is_demo: bool = False):
    """Populate initial workspace tables for demo user or fresh starter profile for registered users."""
    profile_settings = dict(DEMO_PROFILE_SETTINGS)
    profile_settings["name"] = full_name

    if is_demo:
        # Clear demo user's previous rows so demo reset is clean and idempotent
        db.execute("DELETE FROM transactions WHERE user_id = ?", (user_id,))
        db.execute("DELETE FROM savings_goals WHERE user_id = ?", (user_id,))
        db.execute("DELETE FROM recurring_transactions WHERE user_id = ?", (user_id,))
        db.execute("DELETE FROM financial_notes WHERE user_id = ?", (user_id,))
        db.execute("DELETE FROM app_settings WHERE user_id = ?", (user_id,))
        db.execute("DELETE FROM app_state WHERE user_id = ?", (user_id,))

        for tid, dt, desc, cat, ttype, amt, mode in DEMO_TRANSACTIONS:
            db.execute(
                """INSERT INTO transactions (id, user_id, description, amount, type, category, transaction_date, payment_mode)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                (f"{user_id}_{tid}", user_id, desc, amt, ttype, cat, dt, mode),
            )
        for gid, name, target, saved, monthly, tdate, prio in DEMO_GOALS:
            db.execute(
                """INSERT INTO savings_goals (id, user_id, name, target_amount, saved_amount, monthly_contribution, target_date, priority)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                (f"{user_id}_{gid}", user_id, name, target, saved, monthly, tdate, prio),
            )
        for rid, name, amt, cat, day, ess, active in DEMO_RECURRING:
            db.execute(
                """INSERT INTO recurring_transactions (id, user_id, name, amount, category, payment_day, is_essential, is_active)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                (f"{user_id}_{rid}", user_id, name, amt, cat, day, ess, active),
            )
        db.execute(
            "INSERT INTO financial_notes (id, user_id, title, content) VALUES (?, ?, ?, ?)",
            (f"{user_id}_n1", user_id, "Rule 1", "Keep at least 4 months of emergency runway untouched before big purchases."),
        )
        db.execute(
            "INSERT INTO financial_notes (id, user_id, title, content) VALUES (?, ?, ?, ?)",
            (f"{user_id}_n2", user_id, "Rule 2", "Shift ₹15,000 monthly SIP to the 18th to smooth out early-month cashflow."),
        )
    else:
        # Clean starter profile for newly registered users (isolated per user_id)
        profile_settings.update({
            "role": "Member • ArthSense AI",
            "monthlyIncome": 60000,
            "fixedExpenses": 25000,
            "variableExpenses": 15000,
            "existingSavings": 80000,
            "liquidCash": 40000,
            "outstandingDebt": 0,
            "monthlyDebtPayment": 0,
        })

    db.execute(
        "INSERT OR REPLACE INTO app_settings (user_id, settings_json, updated_at) VALUES (?, ?, datetime('now'))",
        (user_id, json.dumps(profile_settings)),
    )
    db.execute(
        "INSERT OR REPLACE INTO app_state (user_id, state_json, updated_at) VALUES (?, ?, datetime('now'))",
        (user_id, json.dumps(DEMO_EXTENDED_STATE)),
    )


def init_db():
    db = get_db()
    db.executescript(SCHEMA_SQL)

    demo_email = current_app.config["DEMO_USER_EMAIL"]
    demo_pw = current_app.config["DEMO_USER_PASSWORD"]
    existing = db.execute("SELECT id FROM users WHERE email = ?", (demo_email,)).fetchone()
    if existing is None:
        cur = db.execute(
            "INSERT INTO users (full_name, email, password_hash, is_demo) VALUES (?, ?, ?, 1)",
            ("Aarav Sharma", demo_email, generate_password_hash(demo_pw)),
        )
        seed_user_workspace(db, cur.lastrowid, "Aarav Sharma", is_demo=True)
    db.commit()
