"""تعيين كلمة مرور لزبون موجود: python -m scripts.set_password 07800000001 'Pass1234'"""
import sys

from sqlalchemy import text

from app.db import engine
from app.security import hash_password

phone, password = sys.argv[1], sys.argv[2]
with engine.begin() as conn:
    row = conn.execute(text("SELECT customer_id FROM customers WHERE phone_number=:p"), {"p": phone}).first()
    if not row:
        sys.exit("customer not found")
    conn.execute(text("""INSERT INTO customer_credentials (customer_id, password_hash) VALUES (:c,:h)
        ON DUPLICATE KEY UPDATE password_hash=VALUES(password_hash)"""), {"c": row[0], "h": hash_password(password)})
print("ok")
