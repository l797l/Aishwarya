
import logging
import time
from threading import RLock

from .. import queries
from ..db import engine

log = logging.getLogger("ashura.agent")

PENDING_TTL = 600

# مناسب للاختبار المحلي بعملية Backend واحدة.
# عند تشغيل عدة workers انقل التخزين إلى Redis أو قاعدة البيانات.
_pending: dict[tuple[int, str], dict] = {}
_pending_lock = RLock()

CONFIRMABLE_TOOLS = {
    "subscribe_to_plan",
    "change_plan",
    "update_contact_info",
}


def _tool(name, description, properties=None, required=None):
    return {
        "type": "function",
        "function": {
            "name": name,
            "description": description,
            "parameters": {
                "type": "object",
                "properties": properties or {},
                "required": required or [],
                "additionalProperties": False,
            },
        },
    }


INT, STR = {"type": "integer"}, {"type": "string"}

TOOLS = [
    _tool("get_my_profile", "The verified customer's own profile (name, phone, email, address)."),
    _tool("get_my_subscriptions", "The customer's lines with plan, status, limits and monthly price."),
    _tool("get_my_bills", "The customer's bills (newest first).", {
        "status": {"type": "string", "enum": ["paid", "unpaid", "overdue"]}
    }),
    _tool("get_my_payments", "The customer's recent payments."),
    _tool("get_my_usage", "Data, call minutes and SMS used in the last N days per line, with the plan limits.", {
        "days": {"type": "integer", "minimum": 1, "maximum": 90}
    }),
    _tool("get_my_tickets_and_complaints", "The customer's support tickets and complaints with their status."),
    _tool("list_available_plans", "Plans the customer can switch to."),
    _tool("check_network_outages", "Active network outages in the customer's own area. Pass area only to check another area by name.", {
        "area": STR
    }),
    _tool("search_knowledge_base", "Search official help articles for how-to and troubleshooting answers.", {
        "query": STR
    }, ["query"]),
    _tool("create_support_ticket", "Open a technical or service support ticket for the customer.", {
        "issue_type": {
            "type": "string",
            "description": "short category e.g. Internet, Billing, Connection, Subscription"
        },
        "description": STR
    }, ["issue_type", "description"]),
    _tool("create_complaint", "Register a formal complaint for the customer.", {
        "subject": STR,
        "description": STR
    }, ["subject", "description"]),
    _tool(
        "subscribe_to_plan",
        "Request activation of a plan. The server will show a preview and ask the customer for confirmation.",
        {"plan_id": INT, "confirmed": {"type": "boolean"}},
        ["plan_id", "confirmed"],
    ),
    _tool(
        "change_plan",
        "Request changing a line's plan. The server will show a preview and ask the customer for confirmation.",
        {
            "subscription_id": INT,
            "plan_id": INT,
            "confirmed": {"type": "boolean"},
        },
        ["subscription_id", "plan_id", "confirmed"],
    ),
    _tool(
        "update_contact_info",
        "Request updating the customer's email and/or address. The server will show a preview and ask the customer for confirmation.",
        {
            "email": STR,
            "address": STR,
            "confirmed": {"type": "boolean"},
        },
        ["confirmed"],
    ),
]


def _cleanup_pending():
    now = time.time()
    expired = [
        slot for slot, value in _pending.items()
        if value["exp"] <= now
    ]
    for slot in expired:
        _pending.pop(slot, None)


def has_pending(cid: int) -> bool:
    with _pending_lock:
        _cleanup_pending()
        return any(customer_id == cid for customer_id, _ in _pending)


def _save_pending(cid: int, action: str, key: dict, turn_id: str):
    with _pending_lock:
        _cleanup_pending()

        # لا نسمح باستبدال عملية معلقة من دون إلغاء أو انتهاء صلاحيتها.
        for (customer_id, pending_action), value in _pending.items():
            if customer_id == cid:
                if pending_action == action and value["key"] == key:
                    return {
                        "status": "needs_confirmation",
                        "details": key,
                        "instruction": "This exact operation is already awaiting customer confirmation.",
                    }

                return {
                    "error": "another operation is awaiting confirmation; ask the customer to confirm or cancel it first"
                }

        _pending[(cid, action)] = {
            "key": dict(key),
            "turn": turn_id,
            "exp": time.time() + PENDING_TTL,
        }

    return {
        "status": "needs_confirmation",
        "action": action,
        "details": key,
        "instruction": "Explain the exact changes and ask the customer for a clear yes or no. Do not execute the operation yet.",
    }


def _audit_safely(cid, name, args, result):
    try:
        with engine.begin() as conn:
            queries.audit(conn, cid, name, args, result)
    except Exception:
        # لا نخلي فشل الـ audit يغيّر نتيجة العملية الأساسية.
        log.exception("audit log failed for %s", name)


def _apply_pending(cid: int, action: str, key: dict):
    with engine.begin() as conn:
        if action == "change_plan":
            return queries.change_plan(conn, cid, **key)

        if action == "subscribe_to_plan":
            customer = queries.customer(conn, cid)
            return queries.subscribe(
                conn,
                cid,
                key["plan_id"],
                customer["phone_number"],
            )

        if action == "update_contact_info":
            return queries.update_contact(conn, cid, **key)

    return {"error": "unknown pending operation"}


def resolve_pending(cid: int, decision: str) -> dict:
    """
    يستدعيها السيرفر بعد تصنيف رسالة العميل.
    لا تستقبل أي معاملات من الموديل.
    decision: approve أو cancel.
    """
    if decision not in {"approve", "cancel"}:
        return {"status": "invalid_decision"}

    with _pending_lock:
        _cleanup_pending()

        slot = next(
            (s for s in _pending if s[0] == cid),
            None,
        )

        if slot is None:
            return {"status": "not_pending"}

        action = slot[1]
        pending = _pending[slot]
        key = dict(pending["key"])

        if decision == "cancel":
            _pending.pop(slot, None)
            return {
                "status": "cancelled",
                "action": action,
            }

        # منع تنفيذ العملية في نفس الدور الذي أنشأ المعاينة.
        # resolve_pending يستدعى من دور جديد في core.py.
        try:
            result = _apply_pending(cid, action, key)

            if isinstance(result, dict) and result.get("error"):
                return {
                    "status": "failed",
                    "action": action,
                    "result": result,
                }

            # نحذف العملية فقط بعد نجاح تنفيذ قاعدة البيانات.
            _pending.pop(slot, None)

        except Exception:
            log.exception("pending operation failed: %s", action)
            return {
                "status": "failed",
                "action": action,
                "result": {"error": "operation failed"},
            }

    _audit_safely(
        cid,
        action,
        key,
        {"status": "executed", "result": result},
    )

    return {
        "status": "executed",
        "action": action,
        "result": result,
    }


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
            return {
                "outages": q.outages(
                    conn,
                    address=address,
                    area=a.get("area"),
                ) or "none active"
            }

        if name == "search_knowledge_base":
            return q.knowledge(conn, lang, a.get("query"))

        if name == "create_support_ticket":
            return q.create_ticket(
                conn,
                cid,
                str(a["issue_type"])[:100],
                str(a["description"])[:2000],
            )

        if name == "create_complaint":
            return q.create_complaint(
                conn,
                cid,
                str(a["subject"])[:150],
                str(a["description"])[:2000],
            )

    # هذه العمليات لا ينفذها الموديل مباشرة.
    # كل استدعاء منها ينشئ معاينة فقط.
    if name == "change_plan":
        key = {
            "subscription_id": int(a["subscription_id"]),
            "plan_id": int(a["plan_id"]),
        }
        return _save_pending(cid, name, key, turn_id)

    if name == "subscribe_to_plan":
        key = {"plan_id": int(a["plan_id"])}
        return _save_pending(cid, name, key, turn_id)

    if name == "update_contact_info":
        key = {
            "email": (a.get("email") or "").strip().lower() or None,
            "address": (a.get("address") or "").strip()[:255] or None,
        }

        if not any(key.values()):
            return {"error": "nothing to update"}

        return _save_pending(cid, name, key, turn_id)

    return {"error": f"unknown tool {name}"}


def execute(
    cid: int,
    name: str,
    args: dict,
    lang: str,
    address: str | None,
    turn_id: str,
) -> dict | list:
    try:
        if name in CONFIRMABLE_TOOLS:
            # نتجاهل confirmed القادم من الموديل دائماً.
            # الموافقة الحقيقية يعالجها resolve_pending من السيرفر.
            result = _run(cid, name, args, lang, address, turn_id)
        else:
            result = _run(cid, name, args, lang, address, turn_id)

    except (KeyError, ValueError, TypeError) as exc:
        result = {"error": f"invalid arguments: {exc}"}

    except Exception:
        log.exception("tool %s failed", name)
        result = {"error": "internal error"}

    if name in {
        "create_support_ticket",
        "create_complaint",
    } or (isinstance(result, dict) and "error" in result):
        _audit_safely(cid, name, args, result)

    return result
