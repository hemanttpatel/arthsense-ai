"""Deterministic forecasting, Digital Twin, What-If, Flight Plan & Decision Replay services."""
from datetime import datetime
from backend.services.financial_engine import compute_core_metrics, format_inr


def compute_digital_twin(workspace: dict, overrides: dict | None = None) -> dict:
    m = compute_core_metrics(workspace)
    t = dict(workspace.get("twin", {}))
    if overrides:
        t.update(overrides)

    horizon = max(6, min(60, int(t.get("horizonMonths", 12))))
    inc_growth = float(t.get("incomeDeltaPct", 8)) / 100.0
    inflation = float(t.get("inflationPct", 6)) / 100.0
    creep = float(t.get("lifestyleCreepPct", 3)) / 100.0
    step_up = float(t.get("sipStepUpPct", 10)) / 100.0
    medical = float(t.get("unexpectedMedical", 0))
    pause_months = int(t.get("incomeLossMonths", 0))
    freelance = float(t.get("freelanceBoost", 0))
    new_sub = float(t.get("newSubscription", 0))

    start_income = m["monthlyIncome"] + freelance
    start_expenses = m["monthlyExpenses"] + new_sub

    bal = m["totalBalance"]
    bal_cons = m["totalBalance"]
    bal_agg = m["totalBalance"]
    labels, projected, conservative, aggressive = [], [], [], []
    cumulative = 0.0

    for i in range(1, horizon + 1):
        year_idx = (i - 1) // 12
        m_inc = 0.0 if i <= pause_months else start_income * ((1 + inc_growth) ** year_idx)
        m_exp = start_expenses * ((1 + inflation + creep) ** year_idx)
        m_med = medical if i == 1 else 0.0
        sip_boost = 15000 * (((1 + step_up) ** year_idx) - 1)

        net = m_inc - m_exp - m_med
        cumulative += net
        bal = bal * 1.006 + net + sip_boost * 0.15
        bal_cons = bal_cons * 1.004 + net * 0.85
        bal_agg = bal_agg * 1.009 + net + 5000 * ((1 + step_up) ** year_idx) * 0.35

        labels.append(f"M{i}")
        projected.append(round(bal))
        conservative.append(round(bal_cons))
        aggressive.append(round(bal_agg))

    return {
        "label": "Deterministic Estimates",
        "horizonMonths": horizon,
        "labels": labels,
        "projectedBalance": projected,
        "conservativeArr": conservative,
        "aggressiveArr": aggressive,
        "endBalance": projected[-1],
        "endConservative": conservative[-1],
        "endAggressive": aggressive[-1],
        "cumulativeSurplus": round(cumulative),
    }


def compute_flight_plan(workspace: dict, params: dict) -> dict:
    m = compute_core_metrics(workspace)
    target = max(10000.0, float(params.get("targetSavings", 600000)))
    planned = max(0.0, float(params.get("plannedPurchase", 60000)))
    target_date_str = str(params.get("targetDate", "2027-12-31"))
    try:
        dt = datetime.strptime(target_date_str, "%Y-%m-%d")
        now = datetime.now()
        months_left = max(1, (dt.year - now.year) * 12 + (dt.month - now.month))
    except ValueError:
        months_left = 12

    total_needed = max(0.0, target + planned - m["totalSavings"])
    required_monthly = round(total_needed / months_left)
    gap = required_monthly - m["monthlySurplus"]
    return {
        "targetSavings": target,
        "plannedPurchase": planned,
        "monthsLeft": months_left,
        "requiredMonthly": required_monthly,
        "currentSurplus": m["monthlySurplus"],
        "monthlyGap": round(gap),
        "feasible": gap <= 0,
        "summary": f"Requires {format_inr(required_monthly)}/mo over {months_left} months.",
    }


def compute_decision_replay(workspace: dict, params: dict) -> dict:
    m = compute_core_metrics(workspace)
    cost = max(0.0, float(params.get("cost", 75000)))
    monthly_delta = float(params.get("monthlyDelta", 0))

    new_balance = max(0.0, m["totalBalance"] - cost)
    new_savings = max(0.0, m["totalSavings"] - max(0.0, cost - m["liquidCash"]))
    new_surplus = m["monthlySurplus"] + monthly_delta
    new_expenses = m["monthlyExpenses"] - min(0.0, monthly_delta)
    new_runway = round(new_savings / new_expenses, 2) if new_expenses > 0 else 0.0
    new_health = max(15, min(98, round(m["healthScore"] + (new_surplus - m["monthlySurplus"]) / 2500 - (cost / 35000))))

    return {
        "label": "Deterministic Estimates",
        "before": {"balance": m["totalBalance"], "surplus": m["monthlySurplus"], "runway": m["runwayMonths"], "healthScore": m["healthScore"]},
        "after": {"balance": round(new_balance), "surplus": round(new_surplus), "runway": new_runway, "healthScore": new_health},
        "timeline": [
            {"month": mo, "baseline": round(m["totalBalance"] + m["monthlySurplus"] * mo), "postDecision": round(m["totalBalance"] - cost + new_surplus * mo)}
            for mo in (1, 3, 6, 12)
        ],
    }
