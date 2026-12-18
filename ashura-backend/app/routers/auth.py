from fastapi import APIRouter, Depends, HTTPException, Request, Response, status

from .. import queries, security
from ..db import engine
from ..schemas import LoginIn, RegisterIn

router = APIRouter(prefix="/auth", tags=["auth"])


def _public(c: dict) -> dict:
    return {"name": c["full_name"], "email": c["email"]}


@router.post("/login")
def login(body: LoginIn, request: Request, response: Response):
    key = f"{request.client.host if request.client else '?'}|{body.email.lower()}"
    security.login_limiter.check(key)
    with engine.connect() as conn:
        row = queries.credentials_by_email(conn, body.email.lower())
    if not security.verify_password(body.password, row and row["password_hash"]):
        security.login_limiter.hit(key)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password")
    security.login_limiter.reset(key)
    security.set_session(response, row["customer_id"])
    return {"name": row["full_name"], "email": row["email"]}


@router.post("/register", status_code=201)
def register(body: RegisterIn, response: Response):
    email = body.email.lower()
    with engine.begin() as conn:
        if queries.contact_taken(conn, email, body.phone):
            # رسالة عامة حتى ما نكشف مين مسجل عندنا
            raise HTTPException(status.HTTP_409_CONFLICT, "Email or phone already registered")
        cid = queries.create_customer(conn, body.name.strip(), email, body.phone, security.hash_password(body.password))
    security.set_session(response, cid)
    return {"name": body.name.strip(), "email": email}


@router.post("/logout", status_code=204)
def logout(response: Response):
    response.delete_cookie(security.COOKIE, path="/")


@router.get("/me")
def me(customer: dict = Depends(security.current_customer)):
    return _public(customer | {"full_name": customer["full_name"]})
