"""Deterministic financial KPI, Indian currency formatting, and Health Index engine."""


def format_inr(num: float) -> str:
    n = round(float(num or 0))
    sign = "-" if n < 0 else ""
    s = str(abs(n))
    if len(s) <= 3:
        return f"{sign}₹{s}"
    last3 = s[-3:]
    rest = s[:-3]
    parts = []
    while len(rest) > 2:
        parts.append(rest[-2:])
        rest = rest[:-2]
    if rest:
        parts.append(rest)
    return f"{sign}₹{','.join(reversed(parts))},{last3}"


def compute_core_metrics(workspace: dict, period_override: str | None = None) -> dict:
    p = workspace.get("profile", {})
    period = period_override or workspace.get("period", "this_month")
    period_mult = 3 if period == "last_3_months" else (6 if period == "last_6_months" else (9 if period == "fy_2026" else 1))

    recurring = workspace.get("recurring", [])
    paused_non_essential = sum(r["amount"] for r in recurring if not r.get("active", True) and not r.get("essential", True))
    active_subs_list = [r for r in recurring if r.get("active", True) and not r.get("essential", True)]
    active_subs = sum(r["amount"] for r in active_subs_list)
    active_bills_list = [r for r in recurring if r.get("active", True)]
    upcoming_bills_total = sum(r["amount"] for r in active_bills_list)

    base_income = max(0.0, float(p.get("monthlyIncome", 125000)))
    base_expenses = max(0.0, float(p.get("fixedExpenses", 48500)) + float(p.get("variableExpenses", 31500)) - paused_non_essential)

    # Adjust latest month with extra transactions added beyond seeded baseline
    txs = workspace.get("transactions", [])
    dec_tx = [t for t in txs if str(t.get("date", "")).startswith("2026-12")]
    default_suffixes = {f"t{i}" for i in range(1, 10)}
    extra_inc = sum(t["amount"] for t in dec_tx if t["type"] == "income" and not any(t["id"].endswith(s) for s in default_suffixes))
    extra_exp = sum(t["amount"] for t in dec_tx if t["type"] == "expense" and not any(t["id"].endswith(s) for s in default_suffixes))

    monthly_income = max(0.0, base_income + extra_inc)
    monthly_expenses = max(0.0, base_expenses + extra_exp)
    monthly_surplus = monthly_income - monthly_expenses
    savings_rate = (monthly_surplus / monthly_income * 100) if monthly_income > 0 else 0.0

    total_savings = max(0.0, float(p.get("existingSavings", 340000)))
    liquid_cash = max(0.0, float(p.get("liquidCash", 145000)))
    total_balance = total_savings + liquid_cash
    runway_months = (total_savings / monthly_expenses) if monthly_expenses > 0 else 0.0
    debt_payment = float(p.get("monthlyDebtPayment", 12500))
    debt_to_income = (debt_payment / monthly_income * 100) if monthly_income > 0 else 0.0

    savings_discipline = max(15, min(98, round(42 + max(0.0, savings_rate) * 1.38)))
    debt_burden_score = max(20, min(98, round(100 - debt_to_income * 1.4)))
    liquidity_score = max(20, min(98, round((liquid_cash / max(1.0, monthly_expenses)) * 45)))
    emergency_strength = max(15, min(98, round((runway_months / 5.0) * 90)))
    spending_control = max(20, min(98, round(92 - (active_subs / max(1.0, monthly_income)) * 110)))

    score = round(
        savings_discipline * 0.28
        + debt_burden_score * 0.20
        + liquidity_score * 0.17
        + emergency_strength * 0.20
        + spending_control * 0.15
    )
    if monthly_surplus < 0:
        score -= 18
    score = max(15, min(98, score))

    score_label = "Strong Stability" if score >= 80 else ("Steady" if score >= 60 else "Needs Care")

    goals = workspace.get("goals", [])
    goals_target = sum(g.get("target", 0) for g in goals)
    goals_saved = sum(g.get("saved", 0) for g in goals)
    goals_pct = min(100, round(goals_saved / goals_target * 100)) if goals_target > 0 else 0

    # Category split from transactions (latest month or all)
    cat_totals: dict[str, float] = {}
    for t in txs:
        if t.get("type") == "expense":
            c = t.get("category", "Other")
            cat_totals[c] = cat_totals.get(c, 0.0) + float(t.get("amount", 0))

    return {
        "monthlyIncome": round(monthly_income, 2),
        "monthlyExpenses": round(monthly_expenses, 2),
        "monthlySurplus": round(monthly_surplus, 2),
        "savingsRate": round(savings_rate, 1),
        "liquidCash": round(liquid_cash, 2),
        "totalSavings": round(total_savings, 2),
        "totalBalance": round(total_balance, 2),
        "runwayMonths": round(runway_months, 2),
        "debtToIncome": round(debt_to_income, 1),
        "activeSubs": round(active_subs, 2),
        "activeSubsCount": len(active_subs_list),
        "upcomingBillsTotal": round(upcoming_bills_total, 2),
        "upcomingBillsCount": len(active_bills_list),
        "periodMult": period_mult,
        "periodIncome": round(monthly_income * period_mult, 2),
        "periodExpenses": round(monthly_expenses * period_mult, 2),
        "periodSurplus": round(monthly_surplus * period_mult, 2),
        "healthScore": score,
        "scoreLabel": score_label,
        "healthBreakdown": {
            "savingsDiscipline": savings_discipline,
            "debtBurdenScore": debt_burden_score,
            "liquidityScore": liquidity_score,
            "emergencyStrength": emergency_strength,
            "spendingControl": spending_control,
            "explanation": (
                f"Deterministic index weighted across {savings_rate:.0f}% savings rate, "
                f"{debt_to_income:.1f}% EMI-to-income ratio, {format_inr(liquid_cash)} checking liquidity, "
                f"and {runway_months:.2f} months emergency runway."
            ),
        },
        "goalsOverallPct": goals_pct,
        "categoryBreakdown": cat_totals,
        "monthlyHistory": workspace.get("monthlyHistory", []),
    }
