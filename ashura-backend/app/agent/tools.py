"""أدوات الـ agent. customer_id يجي من السيرفر (الجلسة) ولا يمر بالموديل أبداً"""
import logging
import time

from .. import queries
from ..db import engine

log = logging.getLogger("ashura.agent")
PENDING_TTL = 600
_pending: dict[tuple[int, str], dict] = {}  # بالذاكرة (عملية وحدة). للإنتاج المتعدد خزّنها بجدول أو Redis


def _tool(name, description, properties=None, required=None):
    return {"type": "function", "function": {"name": name, "description": description, "parameters": {
        "type": "object", "properties": properties or {}, "required": required or [], "additionalProperties": False}}}


INT, STR = {"type": "integer"}, {"type": "string"}
TOOLS = [
    _tool("get_my_profile", "The verified customer's own profile (name, phone, email, address)."),
    _tool("get_my_subscriptions", "The customer's lines with plan, status, limits and monthly price."),
    _tool("get_my_bills", "The customer's bills (newest first).", {"status": {"type": "string", "enum": ["paid", "unpaid", "overdue"]}}),
    _tool("get_my_payments", "The customer's recent payments."),
    _tool("get_my_usage", "Data, call minutes and SMS used in the last N days per line, with the plan limits.", {"days": {"type": "integer", "minimum": 1, "maximum": 90}}),
    _tool("get_my_tickets_and_complaints", "The customer's support tickets and complaints with their status."),
    _tool("list_available_plans", "Plans the customer can switch to."),
    _tool("check_network_outages", "Active network outages in the customer's own area. Pass area only to check another area by name.", {"area": STR}),
    _tool("search_knowledge_base", "Search official help articles for how-to and troubleshooting answers.", {"query": STR}, ["query"]),
    _tool("create_support_ticket", "Open a technical or service support ticket for the customer.",
          {"issue_type": {"type": "string", "description": "short category e.g. Internet, Billing, Connection, Subscription"}, "description": STR}, ["issue_type", "description"]),
    _tool("create_complaint", "Register a formal complaint for the customer.", {"subject": STR, "description": STR}, ["subject", "description"]),
    _tool("subscribe_to_plan", "Activate a plan for a customer who has NO line yet (uses the customer's registered phone number and issues the first bill). Same two-step confirmation as change_plan.",
          {"plan_id": INT, "confirmed": {"type": "boolean"}}, ["plan_id", "confirmed"]),
    _tool("change_plan", "Change a line's plan. Call first with confirmed=false to preview; after the customer says yes in a LATER message, call again with confirmed=true.",
          {"subscription_id": INT, "plan_id": INT, "confirmed": {"type": "boolean"}}, ["subscription_id", "plan_id", "confirmed"]),
    _tool("update_contact_info", "Update the customer's email and/or address. Same two-step confirmation as change_plan.",
          {"email": STR, "address": STR, "confirmed": {"type": "boolean"}}, ["confirmed"]),
]


def _confirm_gate(cid: int, action: str, key: dict, confirmed: bool, turn_id: str):
    """التعديل يحتاج معاينة بدور سابق ثم تأكيد بدور لاحق من الزبون. يرجع None إذا مسموح"""
    now = time.time()
    for k in [k for k, v in _pending.items() if v["exp"] < now]:
        _pending.pop(k, None)
    slot = (cid, action)
    if not confirmed:
        _pending[slot] = {"key": key, "turn": turn_id, "exp": now + PENDING_TTL}
        return {"status": "needs_confirmation", "details": key,
                "instruction": "Tell the customer exactly what will change and ask for an explicit yes. Do not call again in this turn."}
    p = _pending.get(slot)
    if not p or p["key"] != key or p["turn"] == turn_id:
        return {"error": "no confirmed preview from an earlier customer message; call with confirmed=false first and wait for the customer's answer"}
    _pending.pop(slot, None)
    return None


def _run(cid: int, name: str, a: dict, lang: str, address: str | None, turn_id: str):
    with engine.begin() as conn:
        q = queries
        if name == "get_my_profile":
            return q.customer(conn, cid)
        if name == "get_my_subscriptions":
            return q.subscriptions(conn, cid)
        if name == "get_my_bills":
            return q.bills(conn, cid, status=a.get("status"))
        if name == "get_my_payments":
            return q.payments(conn, cid)
        if name == "get_my_usage":
            return q.usage(conn, cid, days=int(a.get("days") or 30))
        if name == "get_my_tickets_and_complaints":
            return q.tickets(conn, cid)
        if name == "list_available_plans":
            return q.plans(conn)
        if name == "check_network_outages":
            return {"outages": q.outages(conn, address=address, area=a.get("area")) or "none active"}
        if name == "search_knowledge_base":
            return q.knowledge(conn, lang, a.get("query"))
        if name == "create_support_ticket":
            return q.create_ticket(conn, cid, str(a["issue_type"])[:100], str(a["description"])[:2000])
        if name == "create_complaint":
            return q.create_complaint(conn, cid, str(a["subject"])[:150], str(a["description"])[:2000])
        if name == "change_plan":
            key = {"subscription_id": int(a["subscription_id"]), "plan_id": int(a["plan_id"])}
            gate = _confirm_gate(cid, name, key, bool(a.get("confirmed")), turn_id)
            if gate:
                return gate
            return q.change_plan(conn, cid, **key)
        if name == "subscribe_to_plan":
            key = {"plan_id": int(a["plan_id"])}
            gate = _confirm_gate(cid, name, key, bool(a.get("confirmed")), turn_id)
            if gate:
                return gate
            return q.subscribe(conn, cid, key["plan_id"], q.customer(conn, cid)["phone_number"])
        if name == "update_contact_info":
            key = {"email": (a.get("email") or "").strip().lower() or None, "address": (a.get("address") or "").strip()[:255] or None}
            if not any(key.values()):
                return {"error": "nothing to update"}
            gate = _confirm_gate(cid, name, key, bool(a.get("confirmed")), turn_id)
            if gate:
                return gate
            return q.update_contact(conn, cid, **key)
    return {"error": f"unknown tool {name}"}


def execute(cid: int, name: str, args: dict, lang: str, address: str | None, turn_id: str) -> dict | list:
    try:
        result = _run(cid, name, args, lang, address, turn_id)
    except (KeyError, ValueError, TypeError) as e:
        result = {"error": f"invalid arguments: {e}"}
    except Exception:
        log.exception("tool %s failed", name)
        result = {"error": "internal error"}
    if name in {"create_support_ticket", "create_complaint", "change_plan", "update_contact_info", "subscribe_to_plan"} or (isinstance(result, dict) and "error" in result):
        try:  # فشل السجل ما لازم يفشّل طلب الزبون
            with engine.begin() as conn:
                queries.audit(conn, cid, name, args, result)
        except Exception:
            log.exception("audit log failed for %s", name)
    return result
