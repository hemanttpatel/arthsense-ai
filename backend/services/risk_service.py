"""Crisis Radar & Rule-Based Transaction Anomaly Watch service."""
from backend.services.financial_engine import compute_core_metrics, format_inr


def compute_crisis_radar(workspace: dict) -> list[dict]:
    m = compute_core_metrics(workspace)
    recurring = workspace.get("recurring", [])
    goals = workspace.get("goals", [])
    cluster_5_12 = sum(r["amount"] for r in recurring if r.get("active", True) and 5 <= int(r.get("day", 1)) <= 12)
    total_goal_monthly = sum(g.get("monthly", 0) for g in goals)
    goal_gap = max(0.0, total_goal_monthly - m["monthlySurplus"])

    risks = []
    if m["monthlyExpenses"] > m["monthlyIncome"]:
        risks.append({
            "title": "Expenses Exceeding Income",
            "level": "Critical",
            "category": "Cashflow Deficit",
            "evidence": f"Monthly spend ({format_inr(m['monthlyExpenses'])}) exceeds income ({format_inr(m['monthlyIncome'])}).",
            "action": "Pause non-essential bills and reduce discretionary spending.",
        })
    if m["runwayMonths"] < 4:
        risks.append({
            "title": "Low Emergency Savings",
            "level": "Critical" if m["runwayMonths"] < 2 else "High",
            "category": "Emergency Buffer",
            "evidence": f"Runway is {m['runwayMonths']:.2f} months vs 6-month target.",
            "action": "Direct surplus to your Emergency Shield goal first.",
        })
    risks.append({
        "title": "Early-Month Bill Rush (5th–12th)",
        "level": "High" if cluster_5_12 > m["monthlyIncome"] * 0.42 else "Moderate",
        "category": "Payment Timing",
        "evidence": f"{format_inr(cluster_5_12)} debits between the 5th and 12th.",
        "action": "Shift your ₹15,000 SIP date from the 10th to the 18th.",
    })
    if goal_gap > 0:
        risks.append({
            "title": "Goal Surplus Shortage",
            "level": "Critical",
            "category": "Goal Collision",
            "evidence": f"Goals request {format_inr(total_goal_monthly)}/mo vs {format_inr(m['monthlySurplus'])}/mo surplus.",
            "action": "Rebalance monthly goal allocations.",
        })
    return risks


def detect_anomalies(workspace: dict) -> list[dict]:
    txs = [t for t in workspace.get("transactions", []) if t.get("type") == "expense"]
    non_housing = [t for t in txs if t.get("category") != "Housing"]
    avg = (sum(t["amount"] for t in non_housing) / len(non_housing)) if non_housing else 5000.0

    anomalies = []
    for t in non_housing:
        if t["amount"] > avg * 2:
            anomalies.append({
                "id": f"anom_high_{t['id']}",
                "severity": "High",
                "type": "High Spend Outlier",
                "title": f"{t['description']} ({format_inr(t['amount'])})",
                "reason": f"Amount is {t['amount'] / max(1.0, avg):.1f}× typical non-housing spend ({format_inr(avg)}).",
                "date": t["date"],
            })
    return anomalies
