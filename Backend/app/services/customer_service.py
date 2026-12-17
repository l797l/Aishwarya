from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession


async def get_customer_context(
    db: AsyncSession,
    phone_number: str
):

    query = text("""
        SELECT
            c.customer_id,
            c.full_name,
            c.phone_number,
            c.email,
            c.address,

            s.subscription_id,
            s.phone_number AS subscription_phone,
            s.status AS subscription_status,

            p.plan_name,
            p.data_limit_gb,
            p.call_minutes,
            p.sms_limit,
            p.monthly_price,

            COALESCE(SUM(u.data_used_gb), 0) AS data_used,
            COALESCE(SUM(u.calls_used_minutes), 0) AS calls_used,
            COALESCE(SUM(u.sms_used), 0) AS sms_used

        FROM customers c

        LEFT JOIN subscriptions s
            ON s.customer_id = c.customer_id

        LEFT JOIN plans p
            ON p.plan_id = s.plan_id

        LEFT JOIN usage_records u
            ON u.subscription_id = s.subscription_id

        WHERE c.phone_number = :phone

        GROUP BY
            c.customer_id,
            c.full_name,
            c.phone_number,
            c.email,
            c.address,
            s.subscription_id,
            s.phone_number,
            s.status,
            p.plan_name,
            p.data_limit_gb,
            p.call_minutes,
            p.sms_limit,
            p.monthly_price
    """)

    result = await db.execute(
        query,
        {"phone": phone_number}
    )

    rows = result.mappings().all()

    if not rows:
        return None

    customer = {
        "customer_id": rows[0]["customer_id"],
        "full_name": rows[0]["full_name"],
        "phone_number": rows[0]["phone_number"],
        "email": rows[0]["email"],
        "address": rows[0]["address"],
        "subscriptions": []
    }

    for row in rows:

        if row["subscription_id"] is None:
            continue

        data_limit = float(row["data_limit_gb"] or 0)
        data_used = float(row["data_used"] or 0)

        customer["subscriptions"].append({
            "subscription_id": row["subscription_id"],
            "phone_number": row["subscription_phone"],
            "status": row["subscription_status"],

            "plan": row["plan_name"],
            "monthly_price": float(row["monthly_price"] or 0),

            "data_limit_gb": data_limit,
            "data_used_gb": data_used,
            "data_remaining_gb": max(
                0,
                round(data_limit - data_used, 2)
            ),

            "call_minutes_limit": row["call_minutes"],
            "calls_used": row["calls_used"],

            "sms_limit": row["sms_limit"],
            "sms_used": row["sms_used"]
        })

    return customer