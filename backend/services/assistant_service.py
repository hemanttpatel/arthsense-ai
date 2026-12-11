"""AI Financial Copilot service: Gemini API (when configured) with Live Data Demo fallback."""
import json
import re
import urllib.request
import urllib.error
from flask import current_app
from backend.services.financial_engine import compute_core_metrics, format_inr
from backend.services.affordability_service import evaluate_smart_buy
from backend.services.forecasting_service import compute_digital_twin
from backend.services.risk_service import compute_crisis_radar


def _grounded_demo_reply(workspace: dict, query: str, lang: str) -> dict:
    m = compute_core_metrics(workspace)
    twin = compute_digital_twin(workspace, {"horizonMonths": 12})
    risks = compute_crisis_radar(workspace)
    q = (query or "").lower()
    is_hi = lang == "hi" or bool(re.search(r"[\u0900-\u097F]", query or ""))
    price_match = re.search(r"(\d{4,7})", (query or "").replace(",", ""))

    if any(k in q for k in ("going", "most", "spend", "कहाँ", "जा रहा")):
        cats = sorted(m["categoryBreakdown"].items(), key=lambda x: x[1], reverse=True)[:3]
        top_str = ", ".join(f"{k} ({format_inr(v)})" for k, v in cats) or "Housing, Food"
        return {
            "mode": "Live Data Demo Mode",
            "text": (
                f"आपका सर्वाधिक खर्च {top_str} में है। कुल मासिक खर्च {format_inr(m['monthlyExpenses'])} है।"
                if is_hi else
                f"Your top expense categories from logged transactions are {top_str}. Total monthly outflow is {format_inr(m['monthlyExpenses'])}."
            ),
            "cards": [
                {"label": "Monthly Expenses", "value": format_inr(m["monthlyExpenses"])},
                {"label": "Top Category", "value": cats[0][0] if cats else "Housing"},
            ],
        }

    if any(k in q for k in ("laptop", "afford", "buy", "खरीद", "लैपटॉप")):
        price = float(price_match.group(1)) if price_match else 75000.0
        adv = evaluate_smart_buy(workspace, {"price": price})
        return {
            "mode": "Live Data Demo Mode",
            "text": (
                f"{format_inr(price)} के लिए अफोर्डेबिलिटी स्कोर {adv['affordabilityScore']}/100 ({adv['verdict']}) है। {adv['waitMonths']} महीने बचत करके खरीदना सुरक्षित है।"
                if is_hi else
                f"Affordability Score for {format_inr(price)}: {adv['affordabilityScore']}/100 ({adv['verdict']}). Saving over {adv['waitMonths']} months protects your {m['runwayMonths']:.2f}-month runway."
            ),
            "cards": [
                {"label": "Affordability", "value": f"{adv['affordabilityScore']}/100"},
                {"label": "Verdict", "value": adv["verdict"]},
            ],
        }

    if any(k in q for k in ("risk", "biggest", "crisis", "जोखिम")):
        top = risks[0] if risks else {"title": "None", "level": "Low", "evidence": "Healthy", "action": "Stay steady"}
        return {
            "mode": "Live Data Demo Mode",
            "text": (
                f"मुख्य जोखिम '{top['title']}' ({top['level']}) है: {top['evidence']} सुझाव: {top['action']}"
                if is_hi else
                f"Biggest risk: {top['title']} ({top['level']}) — {top['evidence']} Action: {top['action']}"
            ),
            "cards": [{"label": "Top Risk", "value": top["level"]}, {"label": "Active Risks", "value": str(len(risks))}],
        }

    if any(k in q for k in ("support", "how long", "runway", "कितने समय")):
        lean_mo = m["totalSavings"] / max(1.0, m["monthlyExpenses"] * 0.8)
        return {
            "mode": "Live Data Demo Mode",
            "text": (
                f"आपकी {format_inr(m['totalSavings'])} बचत सामान्य खर्च पर {m['runwayMonths']:.2f} माह और Lean (-20%) मोड में {lean_mo:.2f} माह चलेगी।"
                if is_hi else
                f"Your {format_inr(m['totalSavings'])} emergency savings support {m['runwayMonths']:.2f} months at normal spend, or {lean_mo:.2f} months in Lean (-20%) mode."
            ),
            "cards": [{"label": "Normal Runway", "value": f"{m['runwayMonths']:.2f} Mo"}, {"label": "Lean (-20%)", "value": f"{lean_mo:.2f} Mo"}],
        }

    if any(k in q for k in ("predict", "12", "six", "future", "भविष्य")):
        end_bal = twin["endBalance"]
        return {
            "mode": "Live Data Demo Mode",
            "text": (
                f"अगले 12 महीनों में आपका अनुमानित नेट वर्थ {format_inr(end_bal)} हो सकता है (Deterministic Estimate)।"
                if is_hi else
                f"Deterministic 12-Month Estimate: From {format_inr(m['totalBalance'])} today with {format_inr(m['monthlySurplus'])}/mo surplus, projected net worth reaches {format_inr(end_bal)}."
            ),
            "cards": [{"label": "12-Mo Estimate", "value": format_inr(end_bal)}, {"label": "Surplus", "value": format_inr(m["monthlySurplus"])}],
        }

    if any(k in q for k in ("health", "score", "स्कोर")):
        return {
            "mode": "Live Data Demo Mode",
            "text": (
                f"आपका मनी हेल्थ स्कोर {m['healthScore']}/100 ({m['scoreLabel']}) है।"
                if is_hi else
                f"Your AI Money Health Index is {m['healthScore']}/100 ({m['scoreLabel']}). {m['healthBreakdown']['explanation']}"
            ),
            "cards": [{"label": "Health Score", "value": f"{m['healthScore']}/100"}, {"label": "Savings Rate", "value": f"{m['savingsRate']}%"}],
        }

    return {
        "mode": "Live Data Demo Mode",
        "text": (
            f"आपका मासिक अधिशेष {format_inr(m['monthlySurplus'])} ({m['savingsRate']}%) और कुल बैलेंस {format_inr(m['totalBalance'])} है।"
            if is_hi else
            f"You earn {format_inr(m['monthlyIncome'])}/mo, spend {format_inr(m['monthlyExpenses'])}/mo, and save {format_inr(m['monthlySurplus'])}/mo ({m['savingsRate']}%). Total Balance: {format_inr(m['totalBalance'])}."
        ),
        "cards": [{"label": "Monthly Surplus", "value": format_inr(m["monthlySurplus"])}, {"label": "Total Balance", "value": format_inr(m["totalBalance"])}],
    }


def generate_ai_chat_reply(workspace: dict, question: str, lang: str = "en") -> dict:
    api_key = current_app.config.get("GEMINI_API_KEY", "")
    if not api_key:
        return _grounded_demo_reply(workspace, question, lang)

    m = compute_core_metrics(workspace)
    model = current_app.config.get("GEMINI_MODEL", "gemini-2.0-flash")
    context_summary = (
        f"User monthly income: {format_inr(m['monthlyIncome'])}, monthly expenses: {format_inr(m['monthlyExpenses'])}, "
        f"surplus: {format_inr(m['monthlySurplus'])}, total savings: {format_inr(m['totalSavings'])}, "
        f"total balance: {format_inr(m['totalBalance'])}, runway: {m['runwayMonths']:.2f} months, "
        f"health score: {m['healthScore']}/100. Respond concisely in {'Hindi' if lang == 'hi' else 'English'} using only these facts."
    )
    payload = json.dumps({
        "contents": [{"parts": [{"text": f"{context_summary}\n\nUser question: {question}"}]}]
    }).encode("utf-8")

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    req = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            text = data["candidates"][0]["content"]["parts"][0]["text"]
            return {
                "mode": "Gemini AI (Live)",
                "text": text,
                "cards": [{"label": "Surplus", "value": format_inr(m["monthlySurplus"])}, {"label": "Health", "value": f"{m['healthScore']}/100"}],
            }
    except Exception:
        return _grounded_demo_reply(workspace, question, lang)
