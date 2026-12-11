"""Dashboard Overview, Health Index, Forecast & Intelligence Feed APIs."""
from flask import Blueprint, jsonify, request, session
from backend.database import get_db
from backend.models import load_user_workspace
from backend.services.financial_engine import compute_core_metrics
from backend.services.forecasting_service import compute_digital_twin
from backend.services.risk_service import compute_crisis_radar
from backend.utils.security import login_required

dash_bp = Blueprint("dashboard", __name__, url_prefix="/api/dashboard")


@dash_bp.get("/overview")
@login_required
def overview():
    period = request.args.get("period")
    ws = load_user_workspace(get_db(), session["user_id"])
    metrics = compute_core_metrics(ws, period)
    return jsonify({
        "overview": metrics,
        "upcomingBills": [r for r in ws["recurring"] if r.get("active")],
        "goals": ws["goals"],
    })


@dash_bp.get("/health")
@login_required
def health():
    ws = load_user_workspace(get_db(), session["user_id"])
    m = compute_core_metrics(ws)
    return jsonify({
        "healthScore": m["healthScore"],
        "scoreLabel": m["scoreLabel"],
        "breakdown": m["healthBreakdown"],
    })


@dash_bp.get("/forecast")
@login_required
def forecast():
    ws = load_user_workspace(get_db(), session["user_id"])
    twin = compute_digital_twin(ws, {"horizonMonths": 12})
    return jsonify({"forecast": twin})


@dash_bp.get("/intelligence")
@login_required
def intelligence():
    ws = load_user_workspace(get_db(), session["user_id"])
    m = compute_core_metrics(ws)
    risks = compute_crisis_radar(ws)
    return jsonify({
        "risks": risks,
        "savingsRate": m["savingsRate"],
        "runwayMonths": m["runwayMonths"],
        "activeSubs": m["activeSubs"],
    })
