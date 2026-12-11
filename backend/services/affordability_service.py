"""Smart Buy Advisor deterministic affordability calculator."""
import math
from backend.services.financial_engine import compute_core_metrics, format_inr


def evaluate_smart_buy(workspace: dict, params: dict) -> dict:
    m = compute_core_metrics(workspace)
    price = max(1000.0, float(params.get("price", 60000)))
    income = max(1.0, float(params.get("income") or m["monthlyIncome"]))
    savings = max(0.0, float(params.get("savings") if params.get("savings") is not None else m["totalSavings"]))
    expenses = max(0.0, float(params.get("expenses") if params.get("expenses") is not None else m["monthlyExpenses"]))
    emi_months = max(3, int(params.get("emiMonths", 6)))
    emi_rate = float(params.get("emiRate", 0))

    surplus = income - expenses
    essential = max(1.0, round(expenses * 0.65))
    current_runway = savings / essential
    runway_after = max(0.0, (savings - price) / essential)
    savings_drop_pct = round((price / savings) * 100) if savings > 0 else 100
    price_to_income = price / income
    wait_months = max(1, math.ceil(price / max(3000.0, surplus * 0.45)))
    emi_monthly = round((price * (1 + (emi_rate / 100.0) * (emi_months / 12.0))) / emi_months)

    score = 100
    score -= 45 if price > savings else round(savings_drop_pct * 0.45)
    if runway_after < 3:
        score -= 25
    elif runway_after < 4.5:
        score -= 12
    if price_to_income > 1.0:
        score -= 20
    elif price_to_income > 0.5:
        score -= 10
    if surplus <= 0:
        score -= 25
    score = max(5, min(98, score))

    verdict = "BUY NOW"
    if score < 45 or runway_after < 2.5 or surplus <= 0:
        verdict = "NOT RECOMMENDED"
    elif score < 72 or runway_after < 4.5 or savings_drop_pct > 25:
        verdict = "WAIT AND SAVE"

    return {
        "affordabilityScore": score,
        "verdict": verdict,
        "waitMonths": wait_months,
        "emiMonthly": emi_monthly,
        "runwayAfter": round(runway_after, 2),
        "savingsDropPct": savings_drop_pct,
        "explanation": (
            f"Score {score}/100: Uses {savings_drop_pct}% of {format_inr(savings)} savings, "
            f"moves runway from {current_runway:.1f} mo to {runway_after:.1f} mo."
        ),
        "disclaimer": "Deterministic affordability calculation — not guaranteed financial advice.",
    }
