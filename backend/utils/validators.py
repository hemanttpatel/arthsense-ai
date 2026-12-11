"""Input validation & sanitization helpers."""
import re
from datetime import datetime

VALID_CATEGORIES = {
    "Food", "Shopping", "Transport", "Housing", "Education",
    "Entertainment", "Healthcare", "Utilities", "Other", "Income"
}
VALID_TX_TYPES = {"income", "expense"}
VALID_PAYMENT_MODES = {"UPI", "Credit Card", "Debit Card", "NetBanking", "Cash"}
EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")


def validate_email(email: str) -> bool:
    return bool(email and EMAIL_RE.match(email.strip()))


def validate_password_strength(password: str) -> tuple[bool, str]:
    if not password or len(password) < 6:
        return False, "Password must be at least 6 characters long."
    if len(password) > 128:
        return False, "Password is too long."
    return True, "OK"


def validate_transaction_payload(data: dict) -> tuple[bool, str, dict]:
    desc = str(data.get("description", "")).strip()
    if not desc or len(desc) > 160:
        return False, "Description must be 1–160 characters.", {}

    try:
        amount = float(data.get("amount", 0))
    except (TypeError, ValueError):
        return False, "Amount must be a valid number.", {}
    if amount <= 0 or amount > 100_000_000:
        return False, "Amount must be positive (₹1 to ₹10,00,00,000).", {}

    tx_type = str(data.get("type", "")).lower().strip()
    if tx_type not in VALID_TX_TYPES:
        return False, "Type must be 'income' or 'expense'.", {}

    category = str(data.get("category", "Other")).strip()
    if category not in VALID_CATEGORIES:
        category = "Income" if tx_type == "income" else "Other"

    tx_date = str(data.get("date") or data.get("transaction_date") or "").strip()
    try:
        datetime.strptime(tx_date, "%Y-%m-%d")
    except ValueError:
        return False, "Date must be in YYYY-MM-DD format.", {}

    payment_mode = str(data.get("paymentMode") or data.get("payment_mode") or "UPI").strip()
    if payment_mode not in VALID_PAYMENT_MODES:
        payment_mode = "UPI"

    return True, "", {
        "description": desc,
        "amount": round(amount, 2),
        "type": tx_type,
        "category": category,
        "transaction_date": tx_date,
        "payment_mode": payment_mode,
    }


def validate_goal_payload(data: dict) -> tuple[bool, str, dict]:
    name = str(data.get("name", "")).strip()
    if not name or len(name) > 120:
        return False, "Goal name must be 1–120 characters.", {}
    try:
        target = float(data.get("target", data.get("target_amount", 0)))
        saved = float(data.get("saved", data.get("saved_amount", 0)))
        monthly = float(data.get("monthly", data.get("monthly_contribution", 0)))
    except (TypeError, ValueError):
        return False, "Goal amounts must be valid numbers.", {}

    if target <= 0 or saved < 0 or monthly < 0:
        return False, "Target must be > 0 and saved/monthly must be >= 0.", {}

    target_date = str(data.get("targetDate", data.get("target_date", "2027-08-31"))).strip()
    try:
        datetime.strptime(target_date, "%Y-%m-%d")
    except ValueError:
        return False, "Target date must be YYYY-MM-DD.", {}

    priority = str(data.get("priority", "Medium")).strip()
    if priority not in {"Low", "Medium", "High", "Critical"}:
        priority = "Medium"

    return True, "", {
        "name": name,
        "target_amount": round(target, 2),
        "saved_amount": round(min(target, saved), 2),
        "monthly_contribution": round(monthly, 2),
        "target_date": target_date,
        "priority": priority,
    }
