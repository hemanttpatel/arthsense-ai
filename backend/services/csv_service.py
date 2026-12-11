"""CSV import/export & validation service (uses Pandas when available, stdlib csv fallback)."""
import csv
import io
from backend.utils.validators import validate_transaction_payload

try:
    import pandas as pd  # type: ignore
except ImportError:
    pd = None


def parse_and_validate_csv(csv_text: str, existing_transactions: list[dict]) -> tuple[list[dict], int, list[str]]:
    if not csv_text or not csv_text.strip():
        return [], 0, ["CSV content is empty."]

    existing_keys = {
        (t["date"], round(float(t["amount"]), 2), t["description"].strip().lower())
        for t in existing_transactions
    }

    rows_raw: list[dict] = []
    if pd is not None:
        try:
            df = pd.read_csv(io.StringIO(csv_text))
            df.columns = [str(c).strip().lower() for c in df.columns]
            rows_raw = df.to_dict(orient="records")
        except Exception as exc:
            return [], 0, [f"Invalid CSV format: {exc}"]
    else:
        reader = csv.DictReader(io.StringIO(csv_text))
        for r in reader:
            rows_raw.append({str(k).strip().lower(): v for k, v in r.items() if k is not None})

    valid_rows: list[dict] = []
    duplicates = 0
    errors: list[str] = []

    for idx, row in enumerate(rows_raw, start=2):
        ok, err, cleaned = validate_transaction_payload({
            "date": row.get("date") or row.get("transaction_date") or "2026-12-10",
            "description": row.get("description") or row.get("title") or "",
            "category": row.get("category") or "Other",
            "type": row.get("type") or "expense",
            "amount": row.get("amount") or 0,
            "paymentMode": row.get("paymentmode") or row.get("payment_mode") or "UPI",
        })
        if not ok:
            errors.append(f"Row {idx}: {err}")
            continue

        key = (cleaned["transaction_date"], round(float(cleaned["amount"]), 2), cleaned["description"].lower())
        if key in existing_keys:
            duplicates += 1
            continue
        existing_keys.add(key)
        valid_rows.append(cleaned)

    return valid_rows, duplicates, errors


def export_transactions_csv(transactions: list[dict]) -> str:
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Date", "Description", "Category", "Type", "PaymentMode", "Amount"])
    for t in transactions:
        writer.writerow([
            t.get("date", ""),
            t.get("description", ""),
            t.get("category", ""),
            t.get("type", ""),
            t.get("paymentMode", "UPI"),
            t.get("amount", 0),
        ])
    return output.getvalue()
