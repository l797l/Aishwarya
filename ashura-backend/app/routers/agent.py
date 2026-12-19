import asyncio
import logging

import edge_tts
from fastapi import APIRouter, Depends, HTTPException, Response

from .. import queries, security
from ..agent import core, llm, wording
from ..db import engine
from ..schemas import ChatIn, DiacIn, TtsIn

log = logging.getLogger("ashura.agent")
router = APIRouter(prefix="/agent", tags=["agent"])

VOICES = {"ar": "ar-IQ-RanaNeural", "en": "en-US-JennyNeural", "fr": "fr-FR-DeniseNeural", "es": "es-ES-ElviraNeural", "zh": "zh-CN-XiaoxiaoNeural"}


@router.post("/chat")
async def chat(body: ChatIn, customer: dict = Depends(security.current_customer)):
    key = str(customer["customer_id"])
    security.chat_limiter.check(key)
    security.chat_limiter.hit(key)
    try:
        reply, changed = await core.run(customer, body.lang, body.text.strip(), body.voice, body.tashkeel)
        return {"reply": reply, "changed": changed}
    except llm.LLMError as e:
        log.error("LLM failure: %s", e)
        raise HTTPException(502, "Assistant unavailable")


@router.get("/history")
def history(customer: dict = Depends(security.current_customer)):
    """محادثة الحساب المحفوظة، حتى ما تضيع بالـ refresh ولا بتغيير الجهاز"""
    with engine.connect() as conn:
        rows = queries.history(conn, customer["customer_id"], limit=40)
    return [{"user": r["user_message"], "reply": r["agent_response"]} for r in rows]


_diac: dict[str, str] = {}


@router.post("/diacritize")
async def diacritize(body: DiacIn, customer: dict = Depends(security.current_customer)):
    """تشكيل نص عربي للصوت (يستخدم للتحية وللنصوص اللي ما جاءت مشكّلة من الـ agent)"""
    key = str(customer["customer_id"])
    security.tts_limiter.check(key)
    security.tts_limiter.hit(key)
    text = body.text.strip()
    if text not in _diac:
        out = await llm.vocalize_for_tts(text, "ar")
        if out == text:
            return {"text": text}  # فشل أو ما تغير: لا نخزّنه حتى نعيد المحاولة لاحقاً
        if len(_diac) > 200:
            _diac.pop(next(iter(_diac)))
        _diac[text] = out
    return {"text": _diac[text]}


async def _synth(text: str, voice: str) -> bytes:
    return b"".join([c["data"] async for c in edge_tts.Communicate(text, voice).stream() if c["type"] == "audio"])


@router.post("/tts")
async def tts(body: TtsIn, customer: dict = Depends(security.current_customer)):
    """صوت أنثوي للردود. يستخدم edge-tts (خدمة Microsoft غير رسمية)، وللإنتاج بدّله بـ Azure Speech"""
    key = str(customer["customer_id"])
    security.tts_limiter.check(key)
    security.tts_limiter.hit(key)
    lang = body.lang[:2].lower()
    voice = VOICES.get(lang)
    if not voice:
        raise HTTPException(422, "Unsupported language")
    # النص للصوت العصبي بدون تشكيل (التشكيل يخليه يقرأ مثل نشرة أخبار). بالعربي: العربي بصوت عراقي والأسماء الإنكليزية بصوت إنكليزي
    text = wording.strip_tashkeel(body.text)
    parts = [(t, VOICES["en"] if lg == "en" else voice) for t, lg in wording.split_mixed(text)] if lang == "ar" else [(text, voice)]
    try:
        chunks = await asyncio.gather(*[_synth(t, v) for t, v in parts])
        audio = b"".join(chunks)
    except Exception:
        log.exception("tts failed")
        raise HTTPException(502, "Speech unavailable")
    return Response(audio, media_type="audio/mpeg")
