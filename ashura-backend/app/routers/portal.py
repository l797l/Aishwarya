from fastapi import APIRouter, Depends, HTTPException, status

from .. import queries, security
from ..config import settings
from ..db import engine
from ..schemas import Lang, PayIn

router = APIRouter(tags=["portal"])

_HINTS = {"ar": ("arab", "عرب"), "en": ("engl",), "fr": ("fren", "fran"), "es": ("span", "espa"), "zh": ("chin", "中文")}


def _in_lang(value, lang: str) -> bool:
    v = (value or "").strip().lower()
    return v[:2] == lang or any(h in v for h in _HINTS[lang])


@router.get("/portal/overview")
def overview(lang: Lang = "ar", customer: dict = Depends(security.current_customer)):
    cid = customer["customer_id"]
    with engine.connect() as conn:
        subs = queries.subscriptions(conn, cid)
        bills = queries.bills(conn, cid, limit=12)
        pays = queries.payments(conn, cid, limit=5)
        use = {u["subscription_id"]: u for u in queries.usage(conn, cid)}
        tickets = queries.tickets(conn, cid, limit=5)
        outages = queries.outages(conn, address=customer["address"])
        faq = [k for k in queries.knowledge(conn, lang, limit=40) if _in_lang(k.get("language"), lang)][:8]  # بلغة الواجهة فقط
        plan_list = queries.plans(conn)

    main = next((s for s in subs if s["status"] == "active"), subs[0] if subs else None)
    u = use.get(main["subscription_id"]) if main else None
    unpaid = sorted((b for b in bills if b["status"] != "paid"), key=lambda b: b["due_date"] or "")
    current = unpaid[0] if unpaid else (bills[0] if bills else None)
    activity = sorted(
        [{"type": "invoice", "date": b["issue_date"]} for b in bills[:3]] + [{"type": "payment", "date": p["payment_date"][:10]} for p in pays],
        key=lambda x: x["date"], reverse=True)[:5]
    return {
        "account": {"number": str(cid), "name": customer["full_name"], "phone": main["phone_number"] if main else customer["phone_number"],
                    "address": customer["address"], "since": main["start_date"] if main else None},
        "plan": main and {"id": main["plan_id"], "line": main["phone_number"], "startDate": main["start_date"], "name": main["plan_name"], "dataLimitGb": main["data_limit_gb"], "minutes": main["call_minutes"],
                          "sms": main["sms_limit"], "price": main["monthly_price"], "status": main["status"]},
        "bill": current and {"id": current["bill_id"], "amount": current["amount"], "currency": settings.currency,
                             "dueDate": current["due_date"], "status": current["status"]},
        "usage": u and {"dataUsedGb": u["data_used_gb"], "dataLimitGb": u["data_limit_gb"], "minutesUsed": u["calls_used_minutes"],
                        "minutesLimit": u["call_minutes"], "smsUsed": u["sms_used"], "smsLimit": u["sms_limit"]},
        "network": {"online": not outages and (not main or main["status"] == "active"), "outage": outages[0]["description"] if outages else None,
                    "area": outages[0]["area_name"] if outages else None},
        "activity": activity,
        "invoices": [{"id": b["bill_id"], "month": b["issue_date"][:7], "amount": b["amount"], "status": b["status"]} for b in bills],
        "tickets": [{"id": t["id"], "kind": t["kind"], "title": t["title"], "status": t["status"], "date": t["created_at"][:10]} for t in tickets],
        "faq": [{"q": k["question"], "a": k["answer"]} for k in faq],
        "plans": [{"id": p["plan_id"], "name": p["plan_name"], "dataLimitGb": p["data_limit_gb"], "minutes": p["call_minutes"],
                   "sms": p["sms_limit"], "price": p["monthly_price"]} for p in plan_list],
    }


@router.post("/billing/pay")
def pay(body: PayIn, customer: dict = Depends(security.current_customer)):
    if not settings.allow_demo_payments:
        raise HTTPException(status.HTTP_501_NOT_IMPLEMENTED, "Payment gateway is not configured")
    with engine.begin() as conn:
        result = queries.pay_bill(conn, customer["customer_id"], body.billId)
    if "error" in result:
        raise HTTPException(status.HTTP_409_CONFLICT, result["error"])
    return result
