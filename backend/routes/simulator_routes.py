"""Financial Simulator APIs: Smart Buy, Digital Twin, What-If, Flight Plan & Decision Replay."""
from flask import Blueprint, jsonify, request, session
from backend.database import get_db
from backend.models import load_user_workspace
from backend.services.affordability_service import evaluate_smart_buy
from backend.services.forecasting_service import compute_decision_replay, compute_digital_twin, compute_flight_plan
from backend.utils.security import csrf_protected, login_required

sim_bp = Blueprint("simulator", __name__, url_prefix="/api/simulator")


@sim_bp.post("/smart-buy")
@login_required
@csrf_protected
def smart_buy():
    ws = load_user_workspace(get_db(), session["user_id"])
    return jsonify(evaluate_smart_buy(ws, request.get_json(silent=True) or {}))


@sim_bp.post("/digital-twin")
@login_required
@csrf_protected
def digital_twin():
    ws = load_user_workspace(get_db(), session["user_id"])
    return jsonify(compute_digital_twin(ws, request.get_json(silent=True) or {}))


@sim_bp.post("/flight-plan")
@login_required
@csrf_protected
def flight_plan():
    ws = load_user_workspace(get_db(), session["user_id"])
    return jsonify(compute_flight_plan(ws, request.get_json(silent=True) or {}))


@sim_bp.post("/decision-replay")
@login_required
@csrf_protected
def decision_replay():
    ws = load_user_workspace(get_db(), session["user_id"])
    return jsonify(compute_decision_replay(ws, request.get_json(silent=True) or {}))
