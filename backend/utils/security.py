"""Security utilities: CSRF tokens, auth guards, and login rate limiting."""
import secrets
import time
from functools import wraps
from flask import jsonify, request, session

_RATE_BUCKET: dict[str, list[float]] = {}


def get_or_create_csrf_token() -> str:
    token = session.get("csrf_token")
    if not token:
        token = secrets.token_urlsafe(32)
        session["csrf_token"] = token
    return token


def verify_csrf_token() -> bool:
    expected = session.get("csrf_token")
    provided = request.headers.get("X-CSRF-Token") or request.form.get("csrf_token")
    if not expected or not provided:
        return False
    return secrets.compare_digest(str(expected), str(provided))


def check_rate_limit(key: str, limit: int = 8, window_sec: int = 60) -> bool:
    now = time.time()
    hits = [t for t in _RATE_BUCKET.get(key, []) if now - t < window_sec]
    if len(hits) >= limit:
        _RATE_BUCKET[key] = hits
        return False
    hits.append(now)
    _RATE_BUCKET[key] = hits
    return True


def reset_rate_limits():
    _RATE_BUCKET.clear()


def login_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if not session.get("user_id"):
            return jsonify({"error": "Authentication required"}), 401
        return fn(*args, **kwargs)
    return wrapper


def csrf_protected(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if request.method in ("POST", "PUT", "PATCH", "DELETE"):
            if not verify_csrf_token():
                return jsonify({"error": "Invalid or missing CSRF token"}), 403
        return fn(*args, **kwargs)
    return wrapper
