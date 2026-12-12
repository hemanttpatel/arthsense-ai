"""Futuristic intelligence services: UPI/Bank SMS parser, Voice Command parser, and Indian Tax Optimizer."""
import datetime
import re


CATEGORY_KEYWORDS = {
    "Food": ("swiggy", "zomato", "zepto", "blinkit", "instamart", "bigbasket", "cafe", "coffee", "restaurant", "food", "dinner", "lunch", "chai", "pizza", "biryani"),
    "Transport": ("uber", "ola", "rapido", "metro", "irctc", "petrol", "fuel", "fastag", "indigo", "flight", "bus", "auto", "cab"),
    "Shopping": ("amazon", "flipkart", "myntra", "ajio", "croma", "apple", "nike", "nykaa", "shopping", "clothes", "laptop", "phone"),
    "Utilities": ("bescom", "airtel", "jio", "act", "electricity", "water", "gas", "broadband", "recharge", "wifi", "bill"),
    "Entertainment": ("netflix", "spotify", "prime", "hotstar", "youtube", "bookmyshow", "pvr", "movie", "game"),
    "Healthcare": ("apollo", "pharmeasy", "1mg", "hospital", "pharmacy", "doctor", "dental", "clinic", "medical"),
    "Education": ("udemy", "coursera", "book", "tuition", "college", "exam", "course", "coaching"),
    "Housing": ("rent", "maintenance", "landlord", "nobroker", "society", "flat"),
    "Income": ("salary", "credited", "freelance", "refund", "cashback", "bonus", "dividend", "received"),
}


def infer_category(text: str, tx_type: str) -> str:
    if tx_type == "income":
        return "Income"
    low = (text or "").lower()
    for cat, kws in CATEGORY_KEYWORDS.items():
        if cat == "Income":
            continue
        if any(k in low for k in kws):
            return cat
    return "Other"


def parse_indian_bank_sms(sms_text: str) -> dict:
    """Parse an Indian bank/UPI alert SMS deterministically into transaction fields."""
    raw = (sms_text or "").strip()
    low = raw.lower()
    if not raw:
        return {"error": "Paste a bank or UPI SMS first."}

    # Amount patterns: Rs. 1,250.00 / INR 840 / ₹450
    amt_match = re.search(r"(?:rs\.?|inr|₹)\s*([0-9,]+(?:\.[0-9]{1,2})?)", raw, re.IGNORECASE)
    if not amt_match:
        amt_match = re.search(r"\b([0-9]{2,7}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?)\b", raw)
    amount = float(amt_match.group(1).replace(",", "")) if amt_match else 0.0

    is_credit = any(w in low for w in ("credited", "received", "refund", "deposited", "cashback", "salary cr"))
    is_debit = any(w in low for w in ("debited", "spent", "paid", "withdrawn", "sent", "purchase"))
    tx_type = "income" if (is_credit and not is_debit) else "expense"

    if "upi" in low or "vpa" in low or "@" in low:
        payment_mode = "UPI"
    elif "credit card" in low or "cc " in low or "card ending" in low:
        payment_mode = "Credit Card"
    elif "debit card" in low or "atm" in low:
        payment_mode = "Debit Card"
    elif "neft" in low or "imps" in low or "rtgs" in low or "netbanking" in low:
        payment_mode = "NetBanking"
    else:
        payment_mode = "UPI"

    # Merchant extraction
    merchant = ""
    m_match = re.search(
        r"(?:to|at|towards|from|info[:\s]+|vpa\s+)([A-Za-z0-9][A-Za-z0-9\s&\.\-_]{1,36}?)(?:\s+(?:on|via|ref|upi|avl|bal|\(|$))",
        raw,
        re.IGNORECASE,
    )
    if m_match:
        merchant = m_match.group(1).strip(" .:-")
    if not merchant:
        merchant = "UPI Salary / Credit" if tx_type == "income" else "UPI / Bank Payment"

    # Date extraction (YYYY-MM-DD or DD-MM-YY/YYYY)
    today_iso = datetime.date.today().isoformat()
    date_iso = today_iso
    iso_m = re.search(r"\b(20\d{2}-\d{2}-\d{2})\b", raw)
    dmy_m = re.search(r"\b(\d{1,2})[-/](\d{1,2})[-/](20\d{2}|\d{2})\b", raw)
    if iso_m:
        date_iso = iso_m.group(1)
    elif dmy_m:
        d, m, y = int(dmy_m.group(1)), int(dmy_m.group(2)), dmy_m.group(3)
        yr = int(y) if len(y) == 4 else (2000 + int(y))
        if 1 <= m <= 12 and 1 <= d <= 31:
            date_iso = f"{yr:04d}-{m:02d}-{d:02d}"

    category = infer_category(raw + " " + merchant, tx_type)
    description = f"{merchant} ({payment_mode})" if payment_mode not in merchant else merchant

    return {
        "amount": round(amount, 2),
        "type": tx_type,
        "category": category,
        "paymentMode": payment_mode,
        "description": description[:120],
        "date": date_iso,
        "confidence": "High" if amount > 0 else "Low",
    }


def parse_voice_command(command_text: str) -> dict:
    """Interpret natural English/Hinglish voice/text commands into ArthSense actions."""
    raw = (command_text or "").strip()
    low = raw.lower()
    if not raw:
        return {"intent": "unknown", "message": "Say or type a command like 'Add 450 Zomato dinner'."}

    # Navigation / Copilot intents
    nav_map = {
        "tax-optimizer": ("tax", "regime", "80c", "deduction"),
        "wealth-timemachine": ("time machine", "fire", "retire", "2040", "2035"),
        "subscription-killer": ("subscription", "ott", "netflix", "cancel sub"),
        "split-bill": ("split", "roommate", "friends bill"),
        "crisis-radar": ("crisis", "risk", "radar", "alert"),
        "decision-replay": ("laptop", "afford", "buy", "खरीद"),
        "overview": ("overview", "dashboard", "home"),
    }
    if any(w in low for w in ("open ", "show ", "go to ", "dikhao", "kholo")):
        for page, keys in nav_map.items():
            if any(k in low for k in keys):
                return {"intent": "navigate", "page": page, "message": f"Opening {page.replace('-', ' ').title()}."}

    if any(w in low for w in ("can i afford", "afford", "खरीद सकता")):
        return {"intent": "copilot", "question": raw, "message": "Routing question to AI Copilot."}

    # Transaction extraction
    cleaned_num = re.sub(r"(\d+(?:\.\d+)?)\s*k\b", lambda m: str(int(float(m.group(1)) * 1000)), low)
    amt_m = re.search(r"([0-9,]+(?:\.[0-9]{1,2})?)", cleaned_num)
    amount = float(amt_m.group(1).replace(",", "")) if amt_m else 0.0
    if amount <= 0:
        return {"intent": "copilot", "question": raw, "message": "No amount detected — asking AI Copilot."}

    is_income = any(w in low for w in ("received", "income", "salary", "earned", "bonus", "refund", "credit", "mila", "aaya"))
    tx_type = "income" if is_income else "expense"

    if "cash" in low:
        mode = "Cash"
    elif "card" in low:
        mode = "Credit Card"
    elif "netbanking" in low or "bank" in low:
        mode = "NetBanking"
    else:
        mode = "UPI"

    desc = re.sub(
        r"\b(add|log|spent|paid|received|income|expense|rs\.?|inr|rupees|via|upi|cash|card|today|aaj|ka|ke|ki)\b|₹|[0-9,]+(?:\.[0-9]+)?k?",
        " ",
        raw,
        flags=re.IGNORECASE,
    )
    desc = re.sub(r"\s+", " ", desc).strip().title() or ("Voice Income Entry" if is_income else "Voice Expense Entry")
    cat = infer_category(raw, tx_type)

    return {
        "intent": "add_tx",
        "transaction": {
            "description": desc[:100],
            "amount": round(amount, 2),
            "type": tx_type,
            "category": cat,
            "paymentMode": mode,
            "date": datetime.date.today().isoformat(),
        },
        "message": f"Parsed {tx_type}: {desc} — ₹{amount:,.0f} ({cat})",
    }


def compute_indian_tax_comparison(annual_income: float, deductions: dict | None = None) -> dict:
    """Compare FY 2026-27 New vs Old Indian Income Tax Regime deterministically."""
    d = deductions or {}
    income = max(0.0, float(annual_income or 0))
    sec_80c = min(150000.0, max(0.0, float(d.get("sec80c", 0))))
    sec_80d = min(75000.0, max(0.0, float(d.get("sec80d", 0))))
    nps_80ccd = min(50000.0, max(0.0, float(d.get("nps", 0))))
    hra = max(0.0, float(d.get("hra", 0)))

    # New Regime (FY 2025-26 / 2026-27 slabs + ₹75k std deduction + 87A up to ₹12L taxable)
    new_std = min(75000.0, income)
    new_taxable = max(0.0, income - new_std)
    new_slabs = [(400000, 0.0), (400000, 0.05), (400000, 0.10), (400000, 0.15), (400000, 0.20), (400000, 0.25), (float("inf"), 0.30)]
    new_base_tax = _calc_slabs(new_taxable, new_slabs)
    if new_taxable <= 1200000:
        new_base_tax = 0.0
    new_total_tax = round(new_base_tax * 1.04)

    # Old Regime (₹50k std deduction + Chapter VI-A deductions + 87A up to ₹5L)
    old_std = min(50000.0, income)
    total_old_ded = old_std + sec_80c + sec_80d + nps_80ccd + hra
    old_taxable = max(0.0, income - total_old_ded)
    old_slabs = [(250000, 0.0), (250000, 0.05), (500000, 0.20), (float("inf"), 0.30)]
    old_base_tax = _calc_slabs(old_taxable, old_slabs)
    if old_taxable <= 500000:
        old_base_tax = 0.0
    old_total_tax = round(old_base_tax * 1.04)

    better = "New Regime" if new_total_tax <= old_total_tax else "Old Regime"
    savings = abs(old_total_tax - new_total_tax)
    unused_80c = max(0.0, 150000.0 - sec_80c)
    unused_nps = max(0.0, 50000.0 - nps_80ccd)

    return {
        "annualIncome": round(income),
        "newRegime": {"taxableIncome": round(new_taxable), "stdDeduction": round(new_std), "totalTax": new_total_tax, "effectivePct": round((new_total_tax / max(1.0, income)) * 100, 1)},
        "oldRegime": {"taxableIncome": round(old_taxable), "totalDeductions": round(total_old_ded), "totalTax": old_total_tax, "effectivePct": round((old_total_tax / max(1.0, income)) * 100, 1)},
        "recommended": better,
        "taxSavings": savings,
        "unusedRoom": {"sec80c": round(unused_80c), "nps": round(unused_nps)},
        "disclaimer": "Deterministic FY 2026-27 slab estimate for planning; verify filing with a CA or official IT portal.",
    }


def _calc_slabs(taxable: float, slabs: list[tuple[float, float]]) -> float:
    rem = taxable
    tax = 0.0
    for width, rate in slabs:
        if rem <= 0:
            break
        chunk = min(rem, width)
        tax += chunk * rate
        rem -= chunk
    return tax
