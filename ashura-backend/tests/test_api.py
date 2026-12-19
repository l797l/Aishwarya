import json

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from app import security
from app.agent import llm
from app.db import engine
from app.main import app


@pytest.fixture(autouse=True)
def fresh_limits():
    for lim in (security.login_limiter, security.chat_limiter):
        lim.hits.clear()


def login(email="ahmed@example.com", pw="Pass1234"):
    c = TestClient(app)
    return c, c.post("/auth/login", json={"email": email, "password": pw})


def scripted(monkeypatch, steps):
    seen = []

    async def fake(messages, tools):
        seen.append(json.loads(json.dumps(messages)))
        return {"message": steps.pop(0)}

    monkeypatch.setattr(llm, "chat_completion", fake)
    return seen


def call(name, args, cid="c1"):
    return {"role": "assistant", "content": None, "tool_calls": [{"id": cid, "type": "function", "function": {"name": name, "arguments": json.dumps(args)}}]}


def say(t):
    return {"role": "assistant", "content": t}


def q(sql, **p):
    with engine.connect() as c:
        return c.execute(text(sql), p).mappings().all()


def test_login_overview_from_db():
    c, r = login()
    assert r.status_code == 200 and r.json()["name"] == "Ahmed Ali"
    assert "httponly" in r.headers["set-cookie"].lower()
    d = c.get("/portal/overview?lang=en").json()
    assert d["plan"]["name"] == "Plus 30GB" and d["bill"]["amount"] == 25000 and d["bill"]["currency"] == "IQD"
    assert d["network"]["online"] is False and d["network"]["area"] == "Baghdad - Karrada"  # عنوانه الكرادة
    assert d["usage"]["dataUsedGb"] == 8.5 and "faq" in d and d["tickets"]


def test_auth_required_and_throttle():
    assert TestClient(app).get("/portal/overview").status_code == 401
    assert TestClient(app).post("/agent/chat", json={"text": "hi"}).status_code == 401
    codes = [login(pw="Wrong1234")[1].status_code for _ in range(6)]
    assert codes == [401] * 5 + [429]


def test_agent_knows_identity_and_history(monkeypatch):
    c, _ = login()
    seen = scripted(monkeypatch, [call("get_my_bills", {}), say("عندك فاتورة غير مدفوعة.")])
    r = c.post("/agent/chat", json={"lang": "ar", "text": "شكد علي؟"})
    assert r.json()["reply"] == "عندك فاتورة غير مدفوعة."
    first = seen[0]
    assert "Ahmed Ali" in first[0]["content"] and "Sara" not in json.dumps(first)
    assert any("How much internet do I have left?" in (m.get("content") or "") for m in first)  # history
    tool_msg = json.loads(seen[1][-1]["content"])
    assert {b["bill_id"] for b in tool_msg} == {1}  # فاتورته فقط
    assert q("SELECT 1 FROM agent_interactions WHERE customer_id=1 AND user_message='شكد علي؟'")


def test_cannot_touch_other_customers(monkeypatch):
    c, _ = login()
    scripted(monkeypatch, [call("change_plan", {"subscription_id": 2, "plan_id": 1, "confirmed": False}), say("ok")])
    c.post("/agent/chat", json={"text": "غيّر باقة سارة"})
    scripted(monkeypatch, [call("change_plan", {"subscription_id": 2, "plan_id": 1, "confirmed": True}), say("ok")])
    c.post("/agent/chat", json={"text": "نعم"})
    assert q("SELECT plan_id FROM subscriptions WHERE subscription_id=2")[0]["plan_id"] == 3
    assert q("SELECT 1 FROM agent_audit_log WHERE customer_id=1 AND result LIKE '%not found%'")


def test_confirmation_needs_a_later_message(monkeypatch):
    c, _ = login()
    seen = scripted(monkeypatch, [call("change_plan", {"subscription_id": 1, "plan_id": 3, "confirmed": False}),
                                  call("change_plan", {"subscription_id": 1, "plan_id": 3, "confirmed": True}, "c2"), say("preview")])
    c.post("/agent/chat", json={"text": "اريد Premium"})
    assert json.loads(seen[1][-1]["content"])["status"] == "needs_confirmation"
    assert "earlier customer message" in json.loads(seen[2][-1]["content"])["error"]
    assert q("SELECT plan_id FROM subscriptions WHERE subscription_id=1")[0]["plan_id"] == 2  # ما تغيرت
    scripted(monkeypatch, [call("change_plan", {"subscription_id": 1, "plan_id": 3, "confirmed": True}), say("تم")])
    c.post("/agent/chat", json={"text": "نعم"})
    assert q("SELECT plan_id FROM subscriptions WHERE subscription_id=1")[0]["plan_id"] == 3


def test_ticket_is_written_and_audited(monkeypatch):
    c, _ = login()
    scripted(monkeypatch, [call("create_support_ticket", {"issue_type": "Internet", "description": "No signal at home"}), say("فتحت تذكرة")])
    c.post("/agent/chat", json={"text": "ماكو شبكة"})
    assert q("SELECT 1 FROM support_tickets WHERE customer_id=1 AND description='No signal at home'")
    assert q("SELECT 1 FROM agent_audit_log WHERE customer_id=1 AND tool='create_support_ticket'")


def test_pay_bill_once():
    c, _ = login()
    assert c.post("/billing/pay", json={"billId": 1}).status_code == 200
    assert q("SELECT status FROM bills WHERE bill_id=1")[0]["status"] == "paid"
    assert c.post("/billing/pay", json={"billId": 1}).status_code == 409
    assert c.post("/billing/pay", json={"billId": 2}).status_code == 409  # فاتورة غيره أو مدفوعة


def test_register_new_customer_and_duplicates():
    c = TestClient(app)
    body = {"name": "Zainab Ali", "email": "zainab@example.com", "phone": "0780 000 0099", "password": "Secret123"}
    assert c.post("/auth/register", json=body).status_code == 201
    d = c.get("/portal/overview?lang=ar").json()
    assert d["plan"] is None and d["bill"] is None and d["account"]["name"] == "Zainab Ali"
    assert TestClient(app).post("/auth/register", json=body).status_code == 409
    assert TestClient(app).post("/auth/register", json=body | {"email": "x@example.com", "password": "short"}).status_code == 422


def test_llm_failure_is_502(monkeypatch):
    c, _ = login()

    async def boom(m, t):
        raise llm.LLMError("down")

    monkeypatch.setattr(llm, "chat_completion", boom)
    assert c.post("/agent/chat", json={"text": "hi"}).status_code == 502


def test_new_customer_can_activate_plan(monkeypatch):
    c = TestClient(app)
    c.post("/auth/register", json={"name": "Sub Test", "email": "sub@example.com", "phone": "07811111111", "password": "Secret123"})
    scripted(monkeypatch, [call("subscribe_to_plan", {"plan_id": 1, "confirmed": False}), say("تريد Basic؟")])
    c.post("/agent/chat", json={"text": "فعّل الأولى"})
    assert not q("SELECT 1 FROM subscriptions WHERE phone_number='07811111111'")
    scripted(monkeypatch, [call("subscribe_to_plan", {"plan_id": 1, "confirmed": True}), say("فعّلتها")])
    c.post("/agent/chat", json={"text": "نعم"})
    d = c.get("/portal/overview").json()
    assert d["plan"]["name"] == "Basic 10GB" and d["bill"]["amount"] == 15000 and d["bill"]["status"] == "unpaid"
    seen = scripted(monkeypatch, [call("subscribe_to_plan", {"plan_id": 2, "confirmed": False}), call("subscribe_to_plan", {"plan_id": 2, "confirmed": True}, "c2"), say("x")])
    c.post("/agent/chat", json={"text": "فعّل ثانية"})
