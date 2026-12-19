import logging

import edge_tts
from fastapi import APIRouter, Depends, HTTPException, Response

from .. import security
from ..agent import core, llm
from ..schemas import ChatIn, TtsIn

log = logging.getLogger("ashura.agent")
router = APIRouter(prefix="/agent", tags=["agent"])

VOICES = {"ar": "ar-IQ-RanaNeural", "en": "en-US-JennyNeural", "fr": "fr-FR-DeniseNeural", "es": "es-ES-ElviraNeural", "zh": "zh-CN-XiaoxiaoNeural"}


@router.post("/chat")
async def chat(body: ChatIn, customer: dict = Depends(security.current_customer)):
    key = str(customer["customer_id"])
    security.chat_limiter.check(key)
    security.chat_limiter.hit(key)
    try:
        reply, changed = await core.run(customer, body.lang, body.text.strip())
        return {"reply": reply, "changed": changed}
    except llm.LLMError as e:
        log.error("LLM failure: %s", e)
        raise HTTPException(502, "Assistant unavailable")


@router.post("/tts")
async def tts(body: TtsIn, customer: dict = Depends(security.current_customer)):
    """صوت أنثوي للردود. يستخدم edge-tts (خدمة Microsoft غير رسمية)، وللإنتاج بدّله بـ Azure Speech"""
    key = str(customer["customer_id"])
    security.tts_limiter.check(key)
    security.tts_limiter.hit(key)
    voice = VOICES.get(body.lang[:2].lower())
    if not voice:
        raise HTTPException(422, "Unsupported language")
    try:
        audio = b"".join([c["data"] async for c in edge_tts.Communicate(body.text, voice).stream() if c["type"] == "audio"])
    except Exception:
        log.exception("tts failed")
        raise HTTPException(502, "Speech unavailable")
    return Response(audio, media_type="audio/mpeg")
