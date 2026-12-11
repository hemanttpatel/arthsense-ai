"""Data serialization helpers mapping SQLite rows to frontend JSON contracts."""
import json
from backend.database import DEMO_EXTENDED_STATE, DEMO_PROFILE_SETTINGS


def row_to_transaction(row) -> dict:
    return {
        "id": row["id"],
        "date": row["transaction_date"],
        "description": row["description"],
        "category": row["category"],
        "type": row["type"],
        "amount": float(row["amount"]),
        "paymentMode": row["payment_mode"],
    }


def row_to_goal(row) -> dict:
    return {
        "id": row["id"],
        "name": row["name"],
        "target": float(row["target_amount"]),
        "saved": float(row["saved_amount"]),
        "monthly": float(row["monthly_contribution"]),
        "targetDate": row["target_date"],
        "priority": row["priority"],
    }


def row_to_recurring(row) -> dict:
    return {
        "id": row["id"],
        "name": row["name"],
        "amount": float(row["amount"]),
        "category": row["category"],
        "day": int(row["payment_day"]),
        "essential": bool(row["is_essential"]),
        "active": bool(row["is_active"]),
    }


def load_user_workspace(db, user_id: int) -> dict:
    settings_row = db.execute("SELECT settings_json FROM app_settings WHERE user_id = ?", (user_id,)).fetchone()
    state_row = db.execute("SELECT state_json FROM app_state WHERE user_id = ?", (user_id,)).fetchone()

    settings = dict(DEMO_PROFILE_SETTINGS)
    if settings_row:
        settings.update(json.loads(settings_row["settings_json"]))

    ext = json.loads(json.dumps(DEMO_EXTENDED_STATE))
    if state_row:
        ext.update(json.loads(state_row["state_json"]))

    tx_rows = db.execute(
        "SELECT * FROM transactions WHERE user_id = ? ORDER BY transaction_date DESC, created_at DESC",
        (user_id,),
    ).fetchall()
    goal_rows = db.execute("SELECT * FROM savings_goals WHERE user_id = ? ORDER BY created_at ASC", (user_id,)).fetchall()
    rec_rows = db.execute("SELECT * FROM recurring_transactions WHERE user_id = ? ORDER BY payment_day ASC", (user_id,)).fetchall()
    note_rows = db.execute("SELECT * FROM financial_notes WHERE user_id = ? ORDER BY created_at DESC", (user_id,)).fetchall()

    profile = {
        "name": settings.get("name", "Aarav Sharma"),
        "role": settings.get("role", "Product Designer • Bengaluru"),
        "monthlyIncome": float(settings.get("monthlyIncome", 125000)),
        "fixedExpenses": float(settings.get("fixedExpenses", 48500)),
        "variableExpenses": float(settings.get("variableExpenses", 31500)),
        "existingSavings": float(settings.get("existingSavings", 340000)),
        "liquidCash": float(settings.get("liquidCash", 145000)),
        "outstandingDebt": float(settings.get("outstandingDebt", 185000)),
        "monthlyDebtPayment": float(settings.get("monthlyDebtPayment", 12500)),
        "riskSensitivity": settings.get("riskSensitivity", "balanced"),
    }

    return {
        "profile": profile,
        "period": settings.get("period", "this_month"),
        "theme": settings.get("theme", "dark"),
        "wealthMode": settings.get("wealthMode", "balanced"),
        "sidebarCollapsed": bool(settings.get("sidebarCollapsed", False)),
        "assistantLang": settings.get("assistantLang", "en"),
        "transactions": [row_to_transaction(r) for r in tx_rows],
        "goals": [row_to_goal(r) for r in goal_rows],
        "recurring": [row_to_recurring(r) for r in rec_rows],
        "pinnedRules": [r["content"] for r in note_rows],
        **ext,
    }
