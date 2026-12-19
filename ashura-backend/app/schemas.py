import re
from typing import Literal

from pydantic import BaseModel, EmailStr, Field, field_validator

Lang = Literal["ar", "en", "fr", "es", "zh"]


def _password(v: str) -> str:
    if len(v.encode()) > 72:
        raise ValueError("password too long")
    if len(v) < 8 or not re.search(r"[^\W\d_]", v) or not re.search(r"\d", v):
        raise ValueError("password must have 8+ chars with a letter and a number")
    return v


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(max_length=72)


class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    email: EmailStr
    phone: str
    password: str

    @field_validator("phone")
    @classmethod
    def phone_ok(cls, v: str) -> str:
        v = re.sub(r"[\s\-]", "", v)
        if not re.fullmatch(r"\+?\d{7,15}", v):
            raise ValueError("invalid phone")
        return v

    _pw = field_validator("password")(classmethod(lambda cls, v: _password(v)))


class ChatIn(BaseModel):
    lang: Lang = "ar"
    text: str = Field(min_length=1, max_length=1000)
    sessionId: str | None = None
    voice: bool = False      # الرسالة منطوقة: رد محادثة قصير وطبيعي
    tashkeel: bool = False   # اختياري: رد عربي مشكّل (للأصوات اللي تحتاجه فقط)


class TtsIn(BaseModel):
    lang: str = "ar-IQ"
    text: str = Field(min_length=1, max_length=600)
    gender: str = "female"


class DiacIn(BaseModel):
    text: str = Field(min_length=1, max_length=600)


class PayIn(BaseModel):
    billId: int | None = None
