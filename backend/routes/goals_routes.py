"""Savings Goals CRUD, Contribute & Rebalance routes."""
import time
from flask import Blueprint, jsonify, request, session
from backend.database import get_db
from backend.models import load_user_workspace, row_to_goal
from backend.services.financial_engine import compute_core_metrics
from backend.utils.security import csrf_protected, login_required
from backend.utils.validators import validate_goal_payload

goals_bp = Blueprint("goals", __name__, url_prefix="/api/goals")


@goals_bp.get("")
@login_required
def list_goals():
    rows = get_db().execute(
        "SELECT * FROM savings_goals WHERE user_id = ? ORDER BY created_at ASC", (session["user_id"],)
    ).fetchall()
    return jsonify({"goals": [row_to_goal(r) for r in rows]})


@goals_bp.post("")
@login_required
@csrf_protected
def create_goal():
    user_id = session["user_id"]
    data = request.get_json(silent=True) or {}
    ok, err, cleaned = validate_goal_payload(data)
    if not ok:
        return jsonify({"error": err}), 400

    gid = str(data.get("id") or f"g_{user_id}_{int(time.time() * 1000)}")
    db = get_db()
    db.execute(
        """INSERT INTO savings_goals (id, user_id, name, target_amount, saved_amount, monthly_contribution, target_date, priority)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
        (gid, user_id, cleaned["name"], cleaned["target_amount"], cleaned["saved_amount"], cleaned["monthly_contribution"], cleaned["target_date"], cleaned["priority"]),
    )
    db.commit()
    row = db.execute("SELECT * FROM savings_goals WHERE id = ? AND user_id = ?", (gid, user_id)).fetchone()
    return jsonify({"goal": row_to_goal(row)}), 201


@goals_bp.put("/<goal_id>")
@login_required
@csrf_protected
def update_goal(goal_id: str):
    user_id = session["user_id"]
    db = get_db()
    if not db.execute("SELECT id FROM savings_goals WHERE id = ? AND user_id = ?", (goal_id, user_id)).fetchone():
        return jsonify({"error": "Goal not found"}), 404

    data = request.get_json(silent=True) or {}
    ok, err, cleaned = validate_goal_payload(data)
    if not ok:
        return jsonify({"error": err}), 400

    db.execute(
        """UPDATE savings_goals
           SET name = ?, target_amount = ?, saved_amount = ?, monthly_contribution = ?, target_date = ?, priority = ?
           WHERE id = ? AND user_id = ?""",
        (cleaned["name"], cleaned["target_amount"], cleaned["saved_amount"], cleaned["monthly_contribution"], cleaned["target_date"], cleaned["priority"], goal_id, user_id),
    )
    db.commit()
    row = db.execute("SELECT * FROM savings_goals WHERE id = ? AND user_id = ?", (goal_id, user_id)).fetchone()
    return jsonify({"goal": row_to_goal(row)})


@goals_bp.delete("/<goal_id>")
@login_required
@csrf_protected
def delete_goal(goal_id: str):
    user_id = session["user_id"]
    db = get_db()
    res = db.execute("DELETE FROM savings_goals WHERE id = ? AND user_id = ?", (goal_id, user_id))
    db.commit()
    if res.rowcount == 0:
        return jsonify({"error": "Goal not found"}), 404
    return jsonify({"deleted": goal_id})


@goals_bp.post("/<goal_id>/contribute")
@login_required
@csrf_protected
def contribute_goal(goal_id: str):
    user_id = session["user_id"]
    data = request.get_json(silent=True) or {}
    try:
        amount = float(data.get("amount", 0))
    except (TypeError, ValueError):
        return jsonify({"error": "Valid contribution amount is required."}), 400
    if amount <= 0:
        return jsonify({"error": "Contribution must be positive."}), 400

    db = get_db()
    row = db.execute("SELECT * FROM savings_goals WHERE id = ? AND user_id = ?", (goal_id, user_id)).fetchone()
    if not row:
        return jsonify({"error": "Goal not found"}), 404

    new_saved = min(float(row["target_amount"]), float(row["saved_amount"]) + amount)
    db.execute("UPDATE savings_goals SET saved_amount = ? WHERE id = ? AND user_id = ?", (new_saved, goal_id, user_id))
    db.commit()
    updated = db.execute("SELECT * FROM savings_goals WHERE id = ? AND user_id = ?", (goal_id, user_id)).fetchone()
    return jsonify({"goal": row_to_goal(updated)})


@goals_bp.post("/rebalance")
@login_required
@csrf_protected
def rebalance_goals():
    user_id = session["user_id"]
    db = get_db()
    ws = load_user_workspace(db, user_id)
    m = compute_core_metrics(ws)
    goals = ws["goals"]
    total = sum(g["monthly"] for g in goals)
    if total <= 0 or m["monthlySurplus"] <= 0:
        return jsonify({"error": "Cannot rebalance with zero surplus."}), 400

    factor = (m["monthlySurplus"] * 0.95) / total
    for g in goals:
        new_mo = max(1000.0, round((g["monthly"] * factor) / 500.0) * 500.0)
        db.execute("UPDATE savings_goals SET monthly_contribution = ? WHERE id = ? AND user_id = ?", (new_mo, g["id"], user_id))
    db.commit()
    rows = db.execute("SELECT * FROM savings_goals WHERE user_id = ? ORDER BY created_at ASC", (user_id,)).fetchall()
    return jsonify({"goals": [row_to_goal(r) for r in rows]})
