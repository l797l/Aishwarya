
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text

from app.database.connection import get_db
from app.core.security import (
    verify_password,
    create_access_token
)
from app.schemas.auth import CustomerLoginResponse


router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)


@router.post("/login", response_model=CustomerLoginResponse)
async def login(
    form: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_db)
):
    phone_number = form.username

    result = await db.execute(
        text("""
            SELECT
                c.customer_id,
                c.full_name,
                cc.password_hash
            FROM customers c
            INNER JOIN customer_credentials cc
                ON cc.customer_id = c.customer_id
            WHERE c.phone_number = :phone_number
        """),
        {"phone_number": phone_number}
    )

    customer = result.mappings().first()

    if not customer or not verify_password(
        form.password,
        customer["password_hash"]
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect phone number or password"
        )

    token = create_access_token(customer["customer_id"])

    return {
        "access_token": token,
        "token_type": "bearer",
        "customer_id": customer["customer_id"],
        "full_name": customer["full_name"]
    }
