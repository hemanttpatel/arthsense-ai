"""Analytics APIs: Spending, Behaviour DNA, Anomaly Watch, Financial Scorecard & Futuristic Parsers."""
from flask import Blueprint, jsonify, request, session
from backend.database import get_db
from backend.models import load_user_workspace
from backend.services.financial_engine import compute_core_metrics
from backend.services.future_service import (
    compute_indian_tax_comparison,
    parse_indian_bank_sms,
    parse_voice_command,
)
from backend.services.risk_service import detect_anomalies
from backend.utils.security import csrf_protected, login_required

analytics_bp = Blueprint("analytics", __name__, url_prefix="/api/analytics")


@analytics_bp.get("/spending")
@login_required
def spending():
    ws = load_user_workspace(get_db(), session["user_id"])
    m = compute_core_metrics(ws)
    return jsonify({"categoryBreakdown": m["categoryBreakdown"], "recurring": ws["recurring"]})


@analytics_bp.get("/dna")
@login_required
def behaviour_dna():
    ws = load_user_workspace(get_db(), session["user_id"])
    m = compute_core_metrics(ws)
    profile_type = "Smart Saver" if m["savingsRate"] >= 35 and m["runwayMonths"] >= 4 else "Balanced Planner"
    return jsonify({
        "profileType": profile_type,
        "savingsRate": m["savingsRate"],
        "healthScore": m["healthScore"],
        "debtToIncome": m["debtToIncome"],
    })


@analytics_bp.get("/anomalies")
@login_required
def anomalies():
    ws = load_user_workspace(get_db(), session["user_id"])
    return jsonify({"anomalies": detect_anomalies(ws), "mode": "Rule-Based Anomaly Detection (MVP)"})


@analytics_bp.get("/scorecard")
@login_required
def scorecard():
    ws = load_user_workspace(get_db(), session["user_id"])
    m = compute_core_metrics(ws)
    top_cat = sorted(m["categoryBreakdown"].items(), key=lambda x: x[1], reverse=True)
    return jsonify({
        "healthScore": m["healthScore"],
        "savingsRate": m["savingsRate"],
        "topCategory": top_cat[0] if top_cat else ["Housing", 28000],
        "runwayMonths": m["runwayMonths"],
    })


@analytics_bp.post("/parse-sms")
@login_required
@csrf_protected
def parse_sms():
    data = request.get_json(silent=True) or {}
    parsed = parse_indian_bank_sms(str(data.get("smsText") or ""))
    if parsed.get("error"):
        return jsonify(parsed), 400
    return jsonify({"parsed": parsed})


@analytics_bp.post("/parse-voice")
@login_required
@csrf_protected
def parse_voice():
    data = request.get_json(silent=True) or {}
    res = parse_voice_command(str(data.get("command") or ""))
    return jsonify(res)


@analytics_bp.post("/tax-compare")
@login_required
@csrf_protected
def tax_compare():
    ws = load_user_workspace(get_db(), session["user_id"])
    data = request.get_json(silent=True) or {}
    annual_income = data.get("annualIncome")
    if annual_income is None:
        annual_income = float(ws["profile"].get("monthlyIncome", 125000)) * 12.0
    result = compute_indian_tax_comparison(annual_income, data.get("deductions") or {})
    return jsonify(result)
