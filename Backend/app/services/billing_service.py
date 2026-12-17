from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession


async def get_customer_bills(
    db: AsyncSession,
    customer_id: int
):

    query = text("""
        SELECT
            b.bill_id,
            b.amount,
            b.issue_date,
            b.due_date,
            b.status,
            s.phone_number

        FROM bills b

        INNER JOIN subscriptions s
            ON s.subscription_id = b.subscription_id

        WHERE s.customer_id = :customer_id

        ORDER BY b.issue_date DESC
    """)

    result = await db.execute(
        query,
        {"customer_id": customer_id}
    )

    return [
        dict(row)
        for row in result.mappings().all()
    ]