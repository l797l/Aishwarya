import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import Cookie, HTTPException, Response, status

from . import queries
from .config import settings
from .db import engine

COOKIE = "ashura_session"
_DUMMY = bcrypt.hashpw(b"dummy-password", bcrypt.gensalt(12))


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt(12)).decode()


def verify_password(password: str, hashed: str | None) -> bool:
    # نفس الوقت تقريباً حتى لو الحساب غير موجود (ضد تخمين الإيميلات)
    return bcrypt.checkpw(password.encode(), (hashed or _DUMMY.decode()).encode()) and hashed is not None


def set_session(response: Response, customer_id: int) -> None:
    now = datetime.now(timezone.utc)
    exp = now + timedelta(minutes=settings.jwt_access_token_expire_minutes)
    token = jwt.encode({"sub": str(customer_id), "iat": now, "exp": exp}, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)
    response.set_cookie(COOKIE, token, max_age=settings.jwt_access_token_expire_minutes * 60, httponly=True,
                        secure=settings.cookie_secure, samesite="lax", path="/")


def current_customer(ashura_session: str | None = Cookie(default=None)) -> dict:
    """هوية الزبون تجي من الـ JWT بالكوكي فقط، وتنقرا من قاعدة البيانات كل طلب"""
    unauthorized = HTTPException(status.HTTP_401_UNAUTHORIZED, "Not authenticated")
    if not ashura_session:
        raise unauthorized
    try:
        payload = jwt.decode(ashura_session, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
        customer_id = int(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        raise unauthorized
    with engine.connect() as conn:
        customer = queries.customer(conn, customer_id)
    if not customer:
        raise unauthorized
    return customer


class RateLimiter:
    """محدد بسيط بالذاكرة (عملية وحدة). للإنتاج متعدد العمليات استخدم Redis"""

    def __init__(self, limit: int, window: int):
        self.limit, self.window, self.hits = limit, window, defaultdict(deque)

    def _prune(self, key: str) -> deque:
        q, now = self.hits[key], time.monotonic()
        while q and now - q[0] > self.window:
            q.popleft()
        return q

    def check(self, key: str) -> None:
        if len(self._prune(key)) >= self.limit:
            raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many attempts, try later")

    def hit(self, key: str) -> None:
        self._prune(key).append(time.monotonic())

    def reset(self, key: str) -> None:
        self.hits.pop(key, None)


login_limiter = RateLimiter(5, 15 * 60)
chat_limiter = RateLimiter(20, 60)
tts_limiter = RateLimiter(30, 60)
