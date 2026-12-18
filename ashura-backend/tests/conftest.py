import os

os.environ.update(DB_USER="ashura_app", DB_PASSWORD="testpass", JWT_SECRET_KEY="k" * 40, ALLOW_DEMO_PAYMENTS="true", GROQ_API_KEY="test")
