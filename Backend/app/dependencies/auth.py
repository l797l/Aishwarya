
import jwt

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text

from app.config import JWT_SECRET_KEY, JWT_ALGORITHM
from app.database.connection import get_db


oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl="/auth/login"
)


async def get_current_customer(
    token: str = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db)
):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired token",
        headers={"WWW-Authenticate": "Bearer"}
    )

    try:
        payload = jwt.decode(
            token,
            JWT_SECRET_KEY,
            algorithms=[JWT_ALGORITHM]
        )

        customer_id = payload.get("sub")

        if not customer_id:
            raise credentials_exception

        customer_id = int(customer_id)

    except (jwt.InvalidTokenError, ValueError, TypeError):
        raise credentials_exception

    result = await db.execute(
        text("""
            SELECT customer_id, full_name, phone_number, email, address
            FROM customers
            WHERE customer_id = :customer_id
        """),
        {"customer_id": customer_id}
    )

    customer = result.mappings().first()

    if not customer:
        raise credentials_exception

    return dict(customer)
