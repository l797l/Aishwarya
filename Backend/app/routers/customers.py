
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from pydantic import BaseModel, Field

from app.database.connection import get_db
from app.dependencies.auth import get_current_customer


router = APIRouter(
    prefix="/customers",
    tags=["Customers"]
)


# 1. Customer Profile
@router.get("/me")
async def get_profile(
    customer=Depends(get_current_customer)
):
    return {
        "success": True,
        "customer": customer
    }


# 2. Subscription and Plan
@router.get("/me/subscription")
async def get_subscription(
    customer=Depends(get_current_customer),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        text("""
            SELECT
                s.subscription_id,
                s.phone_number,
                s.status,
                s.start_date,
                p.plan_id,
                p.plan_name,
                p.data_limit_gb,
                p.call_minutes,
                p.sms_limit,
                p.monthly_price
            FROM subscriptions s
            INNER JOIN plans p ON p.plan_id = s.plan_id
            WHERE s.customer_id = :customer_id
        """),
        {"customer_id": customer["customer_id"]}
    )

    subscription = result.mappings().first()

    if not subscription:
        raise HTTPException(
            status_code=404,
            detail="No subscription found"
        )

    return {
        "success": True,
        "subscription": dict(subscription)
    }


# 3. Usage
@router.get("/me/usage")
async def get_usage(
    customer=Depends(get_current_customer),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        text("""
            SELECT
                s.subscription_id,
                p.plan_name,
                p.data_limit_gb,
                p.call_minutes,
                p.sms_limit,
                COALESCE(SUM(u.data_used_gb), 0) AS data_used_gb,
                COALESCE(SUM(u.calls_used_minutes), 0) AS calls_used_minutes,
                COALESCE(SUM(u.sms_used), 0) AS sms_used
            FROM subscriptions s
            INNER JOIN plans p ON p.plan_id = s.plan_id
            LEFT JOIN usage_records u
                ON u.subscription_id = s.subscription_id
            WHERE s.customer_id = :customer_id
            GROUP BY
                s.subscription_id,
                p.plan_name,
                p.data_limit_gb,
                p.call_minutes,
                p.sms_limit
        """),
        {"customer_id": customer["customer_id"]}
    )

    usage = result.mappings().first()

    if not usage:
        raise HTTPException(
            status_code=404,
            detail="No usage records found"
        )

    data = dict(usage)

    data["data_remaining_gb"] = max(
        0,
        float(data["data_limit_gb"] or 0) -
        float(data["data_used_gb"] or 0)
    )

    data["calls_remaining_minutes"] = max(
        0,
        int(data["call_minutes"] or 0) -
        int(data["calls_used_minutes"] or 0)
    )

    data["sms_remaining"] = max(
        0,
        int(data["sms_limit"] or 0) -
        int(data["sms_used"] or 0)
    )

    return {
        "success": True,
        "usage": data
    }


# 4. Bills
@router.get("/me/bills")
async def get_bills(
    customer=Depends(get_current_customer),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        text("""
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
            ORDER BY b.issue_date DESC, b.bill_id DESC
        """),
        {"customer_id": customer["customer_id"]}
    )

    bills = [dict(row) for row in result.mappings().all()]

    return {
        "success": True,
        "count": len(bills),
        "bills": bills
    }


# 5. Complaints
@router.get("/me/complaints")
async def get_complaints(
    customer=Depends(get_current_customer),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        text("""
            SELECT
                complaint_id,
                subject,
                description,
                status,
                created_at
            FROM complaints
            WHERE customer_id = :customer_id
            ORDER BY created_at DESC
        """),
        {"customer_id": customer["customer_id"]}
    )

    complaints = [
        dict(row) for row in result.mappings().all()
    ]

    return {
        "success": True,
        "count": len(complaints),
        "complaints": complaints
    }


# 6. Create Complaint
class ComplaintCreate(BaseModel):
    subject: str = Field(min_length=3, max_length=150)
    description: str = Field(min_length=5)


@router.post("/me/complaints", status_code=201)
async def create_complaint(
    body: ComplaintCreate,
    customer=Depends(get_current_customer),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        text("""
            INSERT INTO complaints (
                customer_id,
                subject,
                description,
                status
            )
            VALUES (
                :customer_id,
                :subject,
                :description,
                'open'
            )
        """),
        {
            "customer_id": customer["customer_id"],
            "subject": body.subject,
            "description": body.description
        }
    )

    await db.commit()

    return {
        "success": True,
        "message": "Complaint created successfully",
        "complaint_id": result.lastrowid
    }
