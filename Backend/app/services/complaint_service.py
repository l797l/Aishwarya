from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession


async def get_customer_complaints(
    db: AsyncSession,
    customer_id: int
):

    query = text("""
        SELECT
            complaint_id,
            subject,
            description,
            status,
            created_at

        FROM complaints

        WHERE customer_id = :customer_id

        ORDER BY created_at DESC
    """)

    result = await db.execute(
        query,
        {"customer_id": customer_id}
    )

    return [
        dict(row)
        for row in result.mappings().all()
    ]


async def create_complaint(
    db: AsyncSession,
    customer_id: int,
    subject: str,
    description: str
):

    query = text("""
        INSERT INTO complaints
        (customer_id, subject, description, status)

        VALUES
        (:customer_id, :subject, :description, 'open')
    """)

    result = await db.execute(
        query,
        {
            "customer_id": customer_id,
            "subject": subject,
            "description": description
        }
    )

    await db.commit()

    return {
        "success": True,
        "complaint_id": result.lastrowid
    }