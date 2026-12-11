"""AI Financial Copilot endpoint (/api/ai-chat)."""
from flask import Blueprint, jsonify, request, session
from backend.database import get_db
from backend.models import load_user_workspace
from backend.services.assistant_service import generate_ai_chat_reply
from backend.utils.security import csrf_protected, login_required

ai_bp = Blueprint("assistant", __name__, url_prefix="/api")


@ai_bp.post("/ai-chat")
@login_required
@csrf_protected
def ai_chat():
    data = request.get_json(silent=True) or {}
    question = str(data.get("question") or data.get("message") or "").strip()
    lang = str(data.get("language") or "en").strip().lower()
    if not question:
        return jsonify({"error": "Question is required."}), 400

    ws = load_user_workspace(get_db(), session["user_id"])
    reply = generate_ai_chat_reply(ws, question, lang)
    return jsonify(reply)
