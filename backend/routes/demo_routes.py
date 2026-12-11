"""Health, Demo Access, Demo Reset & Workspace State Sync endpoints."""
import json
from flask import Blueprint, current_app, jsonify, request, session
from backend.database import get_db, seed_user_workspace
from backend.models import load_user_workspace
from backend.utils.security import csrf_protected, get_or_create_csrf_token, login_required

demo_bp = Blueprint("demo", __name__, url_prefix="/api")


@demo_bp.get("/health")
def health():
    db = get_db()
    db.execute("SELECT 1").fetchone()
    return jsonify({"status": "ok", "database": "sqlite_connected"})


@demo_bp.post("/demo/login")
def demo_login():
    db = get_db()
    demo_email = current_app.config["DEMO_USER_EMAIL"]
    user = db.execute("SELECT id, full_name, email FROM users WHERE email = ? AND is_demo = 1", (demo_email,)).fetchone()
    if not user:
        return jsonify({"error": "Demo account not initialized"}), 500

    session.clear()
    session.permanent = True
    session["user_id"] = user["id"]
    session["is_demo"] = True
    return jsonify({
        "user": {"id": user["id"], "name": user["full_name"], "email": user["email"], "isDemo": True},
        "csrfToken": get_or_create_csrf_token(),
    })


@demo_bp.post("/demo/reset")
@login_required
@csrf_protected
def demo_reset():
    user_id = session["user_id"]
    db = get_db()
    user = db.execute("SELECT id, full_name, is_demo FROM users WHERE id = ?", (user_id,)).fetchone()
    if not user or not user["is_demo"]:
        return jsonify({"error": "Demo reset is restricted to the demonstration account."}), 403

    seed_user_workspace(db, user_id, user["full_name"], is_demo=True)
    db.commit()
    return jsonify({"workspace": load_user_workspace(db, user_id)})


@demo_bp.get("/state")
@login_required
def get_workspace_state():
    ws = load_user_workspace(get_db(), session["user_id"])
    return jsonify({"workspace": ws})


@demo_bp.put("/state")
@login_required
@csrf_protected
def save_workspace_state():
    """Persist user settings, recurring bills, pinned rules, bills, SIP plans, and extended state."""
    user_id = session["user_id"]
    data = request.get_json(silent=True) or {}
    db = get_db()

    # 1. Update profile & UI settings
    profile = data.get("profile") or {}
    settings_payload = {
        "name": str(profile.get("name", "Aarav Sharma")).strip() or "Aarav Sharma",
        "role": str(profile.get("role", "Product Designer • Bengaluru")).strip(),
        "monthlyIncome": float(profile.get("monthlyIncome", 125000)),
        "fixedExpenses": float(profile.get("fixedExpenses", 48500)),
        "variableExpenses": float(profile.get("variableExpenses", 31500)),
        "existingSavings": float(profile.get("existingSavings", 340000)),
        "liquidCash": float(profile.get("liquidCash", 145000)),
        "outstandingDebt": float(profile.get("outstandingDebt", 185000)),
        "monthlyDebtPayment": float(profile.get("monthlyDebtPayment", 12500)),
        "riskSensitivity": str(profile.get("riskSensitivity", "balanced")),
        "period": str(data.get("period", "this_month")),
        "theme": str(data.get("theme", "dark")),
        "wealthMode": str(data.get("wealthMode", "balanced")),
        "sidebarCollapsed": bool(data.get("sidebarCollapsed", False)),
        "assistantLang": str(data.get("assistantLang", "en")),
    }
    db.execute(
        "INSERT OR REPLACE INTO app_settings (user_id, settings_json, updated_at) VALUES (?, ?, datetime('now'))",
        (user_id, json.dumps(settings_payload)),
    )
    db.execute("UPDATE users SET full_name = ? WHERE id = ?", (settings_payload["name"], user_id))

    # 2. Sync recurring_transactions table if provided
    if isinstance(data.get("recurring"), list):
        db.execute("DELETE FROM recurring_transactions WHERE user_id = ?", (user_id,))
        for idx, r in enumerate(data["recurring"]):
            rid = str(r.get("id") or f"r_{user_id}_{idx}")
            if not rid.startswith(f"{user_id}_"):
                rid = f"{user_id}_{rid}"
            db.execute(
                """INSERT OR REPLACE INTO recurring_transactions
                   (id, user_id, name, amount, category, payment_day, is_essential, is_active)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    rid, user_id, str(r.get("name", "Bill")), float(r.get("amount", 0)),
                    str(r.get("category", "Other")), max(1, min(31, int(r.get("day", 1)))),
                    1 if r.get("essential", True) else 0, 1 if r.get("active", True) else 0,
                ),
            )

    # 3. Sync financial_notes (pinnedRules) if provided
    if isinstance(data.get("pinnedRules"), list):
        db.execute("DELETE FROM financial_notes WHERE user_id = ?", (user_id,))
        for idx, rule in enumerate(data["pinnedRules"]):
            db.execute(
                "INSERT INTO financial_notes (id, user_id, title, content) VALUES (?, ?, ?, ?)",
                (f"{user_id}_note_{idx}", user_id, f"Rule {idx + 1}", str(rule)),
            )

    # 4. Persist extended feature state (bills, SIP plans, swap history, flight plan, decision replay, chat)
    ext_keys = (
        "purchaseAdvisor", "twin", "whatIf", "reviewedRisks", "dismissedAnomalies",
        "flightPlan", "decisionReplay", "monthlyHistory", "productCatalog",
        "currentBill", "billSettings", "savedBills", "sipPlans", "swapHistory", "chatMessages",
    )
    ext_payload = {k: data[k] for k in ext_keys if k in data}
    db.execute(
        "INSERT OR REPLACE INTO app_state (user_id, state_json, updated_at) VALUES (?, ?, datetime('now'))",
        (user_id, json.dumps(ext_payload)),
    )

    db.commit()
    return jsonify({"status": "saved"})
