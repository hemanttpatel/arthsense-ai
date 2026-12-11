"""Transaction CRUD, bulk delete, and CSV import/export routes."""
import json
import time
from flask import Blueprint, Response, jsonify, request, session
from backend.database import get_db
from backend.models import load_user_workspace, row_to_transaction
from backend.services.csv_service import export_transactions_csv, parse_and_validate_csv
from backend.utils.security import csrf_protected, login_required
from backend.utils.validators import validate_transaction_payload

tx_bp = Blueprint("transactions", __name__, url_prefix="/api/transactions")


def _adjust_user_cash(db, user_id: int, delta_amount: float):
    row = db.execute("SELECT settings_json FROM app_settings WHERE user_id = ?", (user_id,)).fetchone()
    if not row:
        return
    settings = json.loads(row["settings_json"])
    settings["existingSavings"] = max(0.0, float(settings.get("existingSavings", 0)) + delta_amount)
    db.execute(
        "UPDATE app_settings SET settings_json = ?, updated_at = datetime('now') WHERE user_id = ?",
        (json.dumps(settings), user_id),
    )


@tx_bp.get("")
@login_required
def list_transactions():
    user_id = session["user_id"]
    search = str(request.args.get("search", "")).strip().lower()
    tx_type = str(request.args.get("type", "all")).strip().lower()
    category = str(request.args.get("category", "all")).strip()
    month = str(request.args.get("month", "all")).strip()

    db = get_db()
    rows = db.execute(
        "SELECT * FROM transactions WHERE user_id = ? ORDER BY transaction_date DESC, created_at DESC",
        (user_id,),
    ).fetchall()

    items = [row_to_transaction(r) for r in rows]
    if tx_type in ("income", "expense"):
        items = [t for t in items if t["type"] == tx_type]
    if category and category.lower() != "all":
        items = [t for t in items if t["category"] == category]
    if month and month.lower() != "all":
        items = [t for t in items if t["date"].startswith(month)]
    if search:
        items = [
            t for t in items
            if search in t["description"].lower() or search in t["category"].lower() or search in t["date"]
        ]
    return jsonify({"transactions": items})


@tx_bp.post("")
@login_required
@csrf_protected
def create_transaction():
    user_id = session["user_id"]
    data = request.get_json(silent=True) or {}
    ok, err, cleaned = validate_transaction_payload(data)
    if not ok:
        return jsonify({"error": err}), 400

    tx_id = str(data.get("id") or f"t_{user_id}_{int(time.time() * 1000)}")
    db = get_db()
    db.execute(
        """INSERT INTO transactions (id, user_id, description, amount, type, category, transaction_date, payment_mode)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            tx_id, user_id, cleaned["description"], cleaned["amount"],
            cleaned["type"], cleaned["category"], cleaned["transaction_date"], cleaned["payment_mode"],
        ),
    )
    delta = cleaned["amount"] if cleaned["type"] == "income" else -cleaned["amount"]
    _adjust_user_cash(db, user_id, delta)
    db.commit()

    row = db.execute("SELECT * FROM transactions WHERE id = ? AND user_id = ?", (tx_id, user_id)).fetchone()
    return jsonify({"transaction": row_to_transaction(row)}), 201


@tx_bp.get("/<tx_id>")
@login_required
def get_transaction(tx_id: str):
    row = get_db().execute(
        "SELECT * FROM transactions WHERE id = ? AND user_id = ?", (tx_id, session["user_id"])
    ).fetchone()
    if not row:
        return jsonify({"error": "Transaction not found"}), 404
    return jsonify({"transaction": row_to_transaction(row)})


@tx_bp.put("/<tx_id>")
@login_required
@csrf_protected
def update_transaction(tx_id: str):
    user_id = session["user_id"]
    db = get_db()
    existing = db.execute("SELECT * FROM transactions WHERE id = ? AND user_id = ?", (tx_id, user_id)).fetchone()
    if not existing:
        return jsonify({"error": "Transaction not found"}), 404

    data = request.get_json(silent=True) or {}
    ok, err, cleaned = validate_transaction_payload(data)
    if not ok:
        return jsonify({"error": err}), 400

    old_delta = float(existing["amount"]) if existing["type"] == "income" else -float(existing["amount"])
    new_delta = cleaned["amount"] if cleaned["type"] == "income" else -cleaned["amount"]
    _adjust_user_cash(db, user_id, new_delta - old_delta)

    db.execute(
        """UPDATE transactions
           SET description = ?, amount = ?, type = ?, category = ?, transaction_date = ?, payment_mode = ?
           WHERE id = ? AND user_id = ?""",
        (
            cleaned["description"], cleaned["amount"], cleaned["type"],
            cleaned["category"], cleaned["transaction_date"], cleaned["payment_mode"],
            tx_id, user_id,
        ),
    )
    db.commit()
    row = db.execute("SELECT * FROM transactions WHERE id = ? AND user_id = ?", (tx_id, user_id)).fetchone()
    return jsonify({"transaction": row_to_transaction(row)})


@tx_bp.delete("/<tx_id>")
@login_required
@csrf_protected
def delete_transaction(tx_id: str):
    user_id = session["user_id"]
    db = get_db()
    existing = db.execute("SELECT * FROM transactions WHERE id = ? AND user_id = ?", (tx_id, user_id)).fetchone()
    if not existing:
        return jsonify({"error": "Transaction not found"}), 404

    revert_delta = -float(existing["amount"]) if existing["type"] == "income" else float(existing["amount"])
    _adjust_user_cash(db, user_id, revert_delta)
    db.execute("DELETE FROM transactions WHERE id = ? AND user_id = ?", (tx_id, user_id))
    db.commit()
    return jsonify({"deleted": tx_id})


@tx_bp.delete("/bulk")
@login_required
@csrf_protected
def bulk_delete_transactions():
    user_id = session["user_id"]
    data = request.get_json(silent=True) or {}
    ids = data.get("ids") or []
    if not isinstance(ids, list) or not ids:
        return jsonify({"error": "Provide a non-empty list of transaction IDs."}), 400

    db = get_db()
    deleted_count = 0
    for tx_id in ids:
        existing = db.execute("SELECT * FROM transactions WHERE id = ? AND user_id = ?", (str(tx_id), user_id)).fetchone()
        if existing:
            revert = -float(existing["amount"]) if existing["type"] == "income" else float(existing["amount"])
            _adjust_user_cash(db, user_id, revert)
            db.execute("DELETE FROM transactions WHERE id = ? AND user_id = ?", (str(tx_id), user_id))
            deleted_count += 1
    db.commit()
    return jsonify({"deletedCount": deleted_count})


@tx_bp.get("/export")
@login_required
def export_csv():
    ws = load_user_workspace(get_db(), session["user_id"])
    csv_body = export_transactions_csv(ws["transactions"])
    return Response(
        csv_body,
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=arthsense-transactions.csv"},
    )


@tx_bp.post("/import")
@login_required
@csrf_protected
def import_csv():
    user_id = session["user_id"]
    data = request.get_json(silent=True) or {}
    csv_text = str(data.get("csvText") or "")
    db = get_db()
    ws = load_user_workspace(db, user_id)

    valid_rows, duplicates, errors = parse_and_validate_csv(csv_text, ws["transactions"])
    if not valid_rows and errors:
        return jsonify({"error": errors[0], "errors": errors}), 400

    imported = 0
    net_delta = 0.0
    base_ts = int(time.time() * 1000)
    for idx, row in enumerate(valid_rows):
        tx_id = f"csv_{user_id}_{base_ts}_{idx}"
        db.execute(
            """INSERT INTO transactions (id, user_id, description, amount, type, category, transaction_date, payment_mode)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (tx_id, user_id, row["description"], row["amount"], row["type"], row["category"], row["transaction_date"], row["payment_mode"]),
        )
        net_delta += row["amount"] if row["type"] == "income" else -row["amount"]
        imported += 1

    if net_delta != 0:
        _adjust_user_cash(db, user_id, net_delta)
    db.commit()
    return jsonify({"imported": imported, "duplicates": duplicates, "errors": errors})
