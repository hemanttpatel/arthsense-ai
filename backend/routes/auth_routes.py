"""Authentication REST endpoints: register, login, logout, me, forgot-password, csrf."""
from flask import Blueprint, jsonify, request, session
from werkzeug.security import check_password_hash, generate_password_hash
from backend.database import get_db, seed_user_workspace
from backend.utils.security import check_rate_limit, get_or_create_csrf_token, login_required
from backend.utils.validators import validate_email, validate_password_strength

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@auth_bp.get("/csrf")
def get_csrf():
    return jsonify({"csrfToken": get_or_create_csrf_token()})


@auth_bp.post("/register")
def register():
    data = request.get_json(silent=True) or {}
    full_name = str(data.get("fullName") or data.get("name") or "").strip()
    email = str(data.get("email") or "").strip().lower()
    password = str(data.get("password") or "")

    if len(full_name) < 2 or len(full_name) > 80:
        return jsonify({"error": "Full name must be 2–80 characters."}), 400
    if not validate_email(email):
        return jsonify({"error": "Please enter a valid email address."}), 400
    ok_pw, msg_pw = validate_password_strength(password)
    if not ok_pw:
        return jsonify({"error": msg_pw}), 400

    db = get_db()
    if db.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone():
        return jsonify({"error": "An account with this email already exists."}), 409

    cur = db.execute(
        "INSERT INTO users (full_name, email, password_hash, is_demo) VALUES (?, ?, ?, 0)",
        (full_name, email, generate_password_hash(password)),
    )
    user_id = cur.lastrowid
    seed_user_workspace(db, user_id, full_name, is_demo=False)
    db.commit()

    session.clear()
    session.permanent = True
    session["user_id"] = user_id
    session["is_demo"] = False
    csrf = get_or_create_csrf_token()

    return jsonify({
        "user": {"id": user_id, "name": full_name, "email": email, "isDemo": False},
        "csrfToken": csrf,
    }), 201


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email") or "").strip().lower()
    password = str(data.get("password") or "")
    remember = bool(data.get("remember", True))

    rl_key = f"{request.remote_addr}:{email}"
    if not check_rate_limit(rl_key, limit=8, window_sec=60):
        return jsonify({"error": "Too many login attempts. Please wait 60 seconds."}), 429

    if not validate_email(email) or not password:
        return jsonify({"error": "Email and password are required."}), 400

    db = get_db()
    user = db.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
    if not user or not check_password_hash(user["password_hash"], password):
        return jsonify({"error": "Invalid email or password."}), 401

    session.clear()
    session.permanent = remember
    session["user_id"] = user["id"]
    session["is_demo"] = bool(user["is_demo"])
    csrf = get_or_create_csrf_token()

    return jsonify({
        "user": {
            "id": user["id"],
            "name": user["full_name"],
            "email": user["email"],
            "isDemo": bool(user["is_demo"]),
        },
        "csrfToken": csrf,
    })


@auth_bp.post("/logout")
def logout():
    session.clear()
    return jsonify({"message": "Logged out successfully"})


@auth_bp.get("/me")
@login_required
def me():
    db = get_db()
    user = db.execute("SELECT id, full_name, email, is_demo FROM users WHERE id = ?", (session["user_id"],)).fetchone()
    if not user:
        session.clear()
        return jsonify({"error": "Session expired"}), 401
    return jsonify({
        "user": {
            "id": user["id"],
            "name": user["full_name"],
            "email": user["email"],
            "isDemo": bool(user["is_demo"]),
        },
        "csrfToken": get_or_create_csrf_token(),
    })


@auth_bp.post("/forgot-password")
def forgot_password():
    """Development-only password reset flow (never pretends an email was dispatched)."""
    data = request.get_json(silent=True) or {}
    email = str(data.get("email") or "").strip().lower()
    new_pw = str(data.get("newPassword") or "")

    if not validate_email(email):
        return jsonify({"error": "Valid email is required."}), 400
    ok_pw, msg_pw = validate_password_strength(new_pw)
    if not ok_pw:
        return jsonify({"error": msg_pw}), 400

    db = get_db()
    user = db.execute("SELECT id, is_demo FROM users WHERE email = ?", (email,)).fetchone()
    if not user:
        return jsonify({"error": "No account found for that email."}), 404
    if user["is_demo"]:
        return jsonify({"error": "Demo account password cannot be changed; use Quick Demo Login."}), 403

    db.execute("UPDATE users SET password_hash = ? WHERE id = ?", (generate_password_hash(new_pw), user["id"]))
    db.commit()
    return jsonify({"message": "Development reset complete: password updated in SQLite."})
