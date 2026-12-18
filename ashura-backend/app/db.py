from sqlalchemy import URL, create_engine

from .config import settings

engine = create_engine(
    URL.create(
        "mysql+pymysql",
        username=settings.db_user,
        password=settings.db_password,  # URL.create يتعامل مع الرموز الخاصة
        host=settings.db_host,
        port=settings.db_port,
        database=settings.db_name,
        query={"charset": "utf8mb4"},
    ),
    pool_pre_ping=True,
    pool_recycle=1800,
)
