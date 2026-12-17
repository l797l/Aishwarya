
from pydantic import BaseModel


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class CustomerLoginResponse(BaseModel):
    access_token: str
    token_type: str
    customer_id: int
    full_name: str
