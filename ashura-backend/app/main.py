import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from .config import settings
from .db import engine
from .agent import llm
from .routers import agent, auth, portal

logging.basicConfig(level=logging.INFO)
@asynccontextmanager
async def lifespan(_: FastAPI):
    warm = asyncio.create_task(llm.warm_up())
    yield
    warm.cancel()


app = FastAPI(title="Ashura Telecom API", lifespan=lifespan, docs_url="/docs" if not settings.cookie_secure else None, redoc_url=None)
app.add_middleware(CORSMiddleware, allow_origins=settings.origins, allow_credentials=True,
                   allow_methods=["GET", "POST"], allow_headers=["Content-Type"])
for r in (auth.router, portal.router, agent.router):
    app.include_router(r)


@app.exception_handler(Exception)
async def unhandled(_: Request, exc: Exception):
    logging.getLogger("ashura").exception("unhandled")
    return JSONResponse({"detail": "Internal error"}, status_code=500)


@app.get("/health")
def health():
    with engine.connect() as conn:
        conn.execute(text("SELECT 1 FROM customer_credentials LIMIT 1"))  # يفشل إذا ما شغلت sql/001
    return {"ok": True}
