"""كل الوصول للبيانات هنا. كل استعلام مربوط بـ customer_id ومعاملاته parameterized"""
from datetime import date, datetime, timedelta
from decimal import Decimal

from sqlalchemy import text


def _clean(row) -> dict:
    out = {}
    for k, v in dict(row).items():
        out[k] = float(v) if isinstance(v, Decimal) else v.isoformat() if isinstance(v, (date, datetime)) else v
    return out


def _all(conn, sql: str, **params) -> list[dict]:
    return [_clean(r) for r in conn.execute(text(sql), params).mappings().all()]


def _one(conn, sql: str, **params) -> dict | None:
    r = conn.execute(text(sql), params).mappings().first()
    return _clean(r) if r else None


# ---------- قراءة ----------
def customer(conn, cid: int):
    return _one(conn, "SELECT customer_id, full_name, phone_number, email, address FROM customers WHERE customer_id=:c", c=cid)


def subscriptions(conn, cid: int):
    return _all(conn, """SELECT s.subscription_id, s.phone_number, s.status, s.start_date, p.plan_id, p.plan_name,
        p.data_limit_gb, p.call_minutes, p.sms_limit, p.monthly_price
        FROM subscriptions s JOIN plans p ON p.plan_id=s.plan_id WHERE s.customer_id=:c ORDER BY s.subscription_id""", c=cid)


def bills(conn, cid: int, status: str | None = None, limit: int = 12):
    return _all(conn, """SELECT b.bill_id, b.subscription_id, b.amount, b.issue_date, b.due_date, b.status
        FROM bills b JOIN subscriptions s ON s.subscription_id=b.subscription_id
        WHERE s.customer_id=:c AND (:st IS NULL OR b.status=:st) ORDER BY b.issue_date DESC, b.bill_id DESC LIMIT :n""",
        c=cid, st=status, n=limit)


def payments(conn, cid: int, limit: int = 10):
    return _all(conn, """SELECT py.payment_id, py.bill_id, py.amount, py.payment_date, py.payment_method
        FROM payments py JOIN bills b ON b.bill_id=py.bill_id JOIN subscriptions s ON s.subscription_id=b.subscription_id
        WHERE s.customer_id=:c ORDER BY py.payment_date DESC LIMIT :n""", c=cid, n=limit)


def usage(conn, cid: int, days: int = 30, subscription_id: int | None = None):
    """مجموع الاستهلاك لآخر N يوم لكل خط"""
    since = date.today() - timedelta(days=days)
    return _all(conn, """SELECT s.subscription_id, s.phone_number, COALESCE(SUM(u.data_used_gb),0) AS data_used_gb,
        COALESCE(SUM(u.calls_used_minutes),0) AS calls_used_minutes, COALESCE(SUM(u.sms_used),0) AS sms_used,
        p.data_limit_gb, p.call_minutes, p.sms_limit
        FROM subscriptions s JOIN plans p ON p.plan_id=s.plan_id
        LEFT JOIN usage_records u ON u.subscription_id=s.subscription_id AND u.usage_date>=:since
        WHERE s.customer_id=:c AND (:sid IS NULL OR s.subscription_id=:sid) GROUP BY s.subscription_id, p.plan_id
        ORDER BY s.subscription_id""", c=cid, since=since, sid=subscription_id)


def tickets(conn, cid: int, limit: int = 10):
    return _all(conn, """SELECT * FROM (
        SELECT ticket_id AS id, 'ticket' AS kind, issue_type AS title, description, status, created_at FROM support_tickets WHERE customer_id=:c
        UNION ALL
        SELECT complaint_id, 'complaint', subject, description, status, created_at FROM complaints WHERE customer_id=:c) t
        ORDER BY created_at DESC LIMIT :n""", c=cid, n=limit)


def plans(conn):
    return _all(conn, "SELECT plan_id, plan_name, data_limit_gb, call_minutes, sms_limit, monthly_price FROM plans WHERE is_active=1 ORDER BY monthly_price")


def outages(conn, address: str | None = None, area: str | None = None):
    """انقطاعات فعالة. بالعنوان: المنطقة هي بداية عنوان الزبون. بالمنطقة: بحث نصي"""
    if area:
        like = "%" + area.replace("%", "").replace("_", "") + "%"
        return _all(conn, "SELECT area_name, description, status, started_at, resolved_at FROM network_outages WHERE area_name LIKE :a ORDER BY started_at DESC LIMIT 5", a=like)
    return _all(conn, "SELECT area_name, description, status, started_at FROM network_outages WHERE status='active' AND :addr LIKE CONCAT(area_name,'%')", addr=address or "")


def knowledge(conn, lang: str, query: str | None = None, limit: int = 6):
    words = [w for w in (query or "").replace("%", "").replace("_", "").split() if len(w) > 2][:5]
    cond = " OR ".join(f"question LIKE :w{i} OR answer LIKE :w{i} OR category LIKE :w{i}" for i in range(len(words))) or "1=1"
    params = {f"w{i}": f"%{w}%" for i, w in enumerate(words)}
    rows = _all(conn, f"""SELECT category, question, answer, language FROM knowledge_base WHERE is_active=1 AND ({cond})
        ORDER BY (language=:lang) DESC LIMIT :n""", lang=lang, n=limit, **params)
    return rows


def history(conn, cid: int, limit: int = 8):
    rows = _all(conn, "SELECT user_message, agent_response, interaction_date FROM agent_interactions WHERE customer_id=:c ORDER BY interaction_id DESC LIMIT :n", c=cid, n=limit)
    return rows[::-1]


# ---------- كتابة ----------
def add_interaction(conn, cid: int, user_message: str, reply: str):
    conn.execute(text("INSERT INTO agent_interactions (customer_id, user_message, agent_response) VALUES (:c,:u,:r)"), dict(c=cid, u=user_message, r=reply))


def audit(conn, cid: int, tool: str, args: dict, result):
    import json
    conn.execute(text("INSERT INTO agent_audit_log (customer_id, tool, arguments, result) VALUES (:c,:t,:a,:r)"),
                 dict(c=cid, t=tool, a=json.dumps(args, ensure_ascii=False, default=str), r=json.dumps(result, ensure_ascii=False, default=str)[:60000]))


def create_ticket(conn, cid: int, issue_type: str, description: str) -> dict:
    dup = _one(conn, "SELECT ticket_id FROM support_tickets WHERE customer_id=:c AND status<>'closed' AND issue_type=:t AND description=:d LIMIT 1", c=cid, t=issue_type, d=description)
    if dup:
        return {"ticket_id": dup["ticket_id"], "status": "already_open"}
    r = conn.execute(text("INSERT INTO support_tickets (customer_id, issue_type, description) VALUES (:c,:t,:d)"), dict(c=cid, t=issue_type, d=description))
    return {"ticket_id": r.lastrowid, "status": "open"}


def create_complaint(conn, cid: int, subject: str, description: str) -> dict:
    r = conn.execute(text("INSERT INTO complaints (customer_id, subject, description) VALUES (:c,:s,:d)"), dict(c=cid, s=subject, d=description))
    return {"complaint_id": r.lastrowid, "status": "open"}


def change_plan(conn, cid: int, subscription_id: int, plan_id: int) -> dict:
    sub = _one(conn, "SELECT subscription_id, plan_id, status FROM subscriptions WHERE subscription_id=:s AND customer_id=:c FOR UPDATE", s=subscription_id, c=cid)
    if not sub:
        return {"error": "subscription not found on this account"}
    if sub["status"] != "active":
        return {"error": f"subscription is {sub['status']}; plan can only be changed on active lines"}
    plan = _one(conn, "SELECT plan_id, plan_name, monthly_price FROM plans WHERE plan_id=:p AND is_active=1", p=plan_id)
    if not plan:
        return {"error": "plan not available"}
    if sub["plan_id"] == plan_id:
        return {"error": "line is already on this plan"}
    conn.execute(text("UPDATE subscriptions SET plan_id=:p WHERE subscription_id=:s AND customer_id=:c"), dict(p=plan_id, s=subscription_id, c=cid))
    return {"ok": True, "subscription_id": subscription_id, "new_plan": plan["plan_name"], "monthly_price": plan["monthly_price"]}


def subscribe(conn, cid: int, plan_id: int, phone: str) -> dict:
    """اشتراك جديد على رقم الزبون المسجل، ويصدر أول فاتورة (تستحق بعد 14 يوم)"""
    if _one(conn, "SELECT 1 AS x FROM subscriptions WHERE customer_id=:c AND status<>'cancelled' LIMIT 1", c=cid):
        return {"error": "customer already has a line; use change_plan instead"}
    if _one(conn, "SELECT 1 AS x FROM subscriptions WHERE phone_number=:p", p=phone):
        return {"error": "this number already has a subscription record; a staff member must handle it"}
    plan = _one(conn, "SELECT plan_id, plan_name, monthly_price FROM plans WHERE plan_id=:p AND is_active=1", p=plan_id)
    if not plan:
        return {"error": "plan not available"}
    today = date.today()
    sid = conn.execute(text("INSERT INTO subscriptions (customer_id, plan_id, phone_number, status, start_date) VALUES (:c,:p,:ph,'active',:d)"),
                       dict(c=cid, p=plan_id, ph=phone, d=today)).lastrowid
    bid = conn.execute(text("INSERT INTO bills (subscription_id, amount, issue_date, due_date, status) VALUES (:s,:a,:d,:due,'unpaid')"),
                       dict(s=sid, a=plan["monthly_price"], d=today, due=today + timedelta(days=14))).lastrowid
    return {"ok": True, "subscription_id": sid, "bill_id": bid, "plan": plan["plan_name"], "first_bill": plan["monthly_price"], "line": phone}


def update_contact(conn, cid: int, email: str | None, address: str | None) -> dict:
    if email:
        taken = _one(conn, "SELECT customer_id FROM customers WHERE email=:e AND customer_id<>:c", e=email, c=cid)
        if taken:
            return {"error": "email already used by another account"}
    conn.execute(text("UPDATE customers SET email=COALESCE(:e,email), address=COALESCE(:a,address) WHERE customer_id=:c"), dict(e=email, a=address, c=cid))
    return {"ok": True, "email": email, "address": address}


def pay_bill(conn, cid: int, bill_id: int | None, method: str = "portal") -> dict:
    """يسجل دفعة ويحدّث حالة الفاتورة. بدون بوابة دفع حقيقية!"""
    row = _one(conn, """SELECT b.bill_id, b.amount, b.status FROM bills b JOIN subscriptions s ON s.subscription_id=b.subscription_id
        WHERE s.customer_id=:c AND b.status<>'paid' AND (:b IS NULL OR b.bill_id=:b) ORDER BY b.due_date LIMIT 1 FOR UPDATE""", c=cid, b=bill_id)
    if not row:
        return {"error": "no unpaid bill"}
    conn.execute(text("INSERT INTO payments (bill_id, amount, payment_method) VALUES (:b,:a,:m)"), dict(b=row["bill_id"], a=row["amount"], m=method))
    conn.execute(text("UPDATE bills SET status='paid' WHERE bill_id=:b"), dict(b=row["bill_id"]))
    return {"ok": True, "bill_id": row["bill_id"], "amount": row["amount"]}


# ---------- حسابات ----------
def credentials_by_email(conn, email: str):
    return _one(conn, """SELECT c.customer_id, c.full_name, c.email, cc.password_hash FROM customers c
        JOIN customer_credentials cc ON cc.customer_id=c.customer_id WHERE c.email=:e""", e=email)


def create_customer(conn, name: str, email: str, phone: str, password_hash: str) -> int:
    r = conn.execute(text("INSERT INTO customers (full_name, phone_number, email) VALUES (:n,:p,:e)"), dict(n=name, p=phone, e=email))
    cid = r.lastrowid
    conn.execute(text("INSERT INTO customer_credentials (customer_id, password_hash) VALUES (:c,:h)"), dict(c=cid, h=password_hash))
    return cid


def contact_taken(conn, email: str, phone: str) -> bool:
    return bool(_one(conn, "SELECT customer_id FROM customers WHERE email=:e OR phone_number=:p LIMIT 1", e=email, p=phone))
