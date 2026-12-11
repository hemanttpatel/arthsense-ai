"""Analytics APIs: Spending, Behaviour DNA, Anomaly Watch & Financial Scorecard."""
from flask import Blueprint, jsonify, session
from backend.database import get_db
from backend.models import load_user_workspace
from backend.services.financial_engine import compute_core_metrics
from backend.services.risk_service import detect_anomalies
from backend.utils.security import login_required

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
