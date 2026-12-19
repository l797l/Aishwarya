
import json
import uuid

import httpx

from ..config import settings


class LLMError(Exception):
    pass


def prepare_messages(messages: list[dict]) -> list[dict]:

    prepared = []

    for original in messages:
        message = dict(original)

        # Ollama لا يحتاج tool_call_id بصيغة OpenAI
        if message.get("role") == "tool":
            message.pop("tool_call_id", None)

        # تنظيف tool_calls السابقة
        if message.get("role") == "assistant" and message.get("tool_calls"):
            calls = []

            for original_call in message["tool_calls"]:
                call = dict(original_call)
                call.pop("id", None)

                function = dict(call.get("function") or {})
                arguments = function.get("arguments", {})

                if isinstance(arguments, str):
                    try:
                        arguments = json.loads(arguments)
                    except json.JSONDecodeError:
                        arguments = {}

                function["arguments"] = arguments
                call["function"] = function
                calls.append(call)

            message["tool_calls"] = calls

        prepared.append(message)

    return prepared


def normalize_tool_calls(message: dict) -> dict:
    """توحيد رد Ollama حتى يفهمه core.py."""

    result = dict(message)
    calls = []

    for original_call in result.get("tool_calls") or []:
        call = dict(original_call)
        function = dict(call.get("function") or {})

        arguments = function.get("arguments", {})

        if isinstance(arguments, dict):
            function["arguments"] = json.dumps(
                arguments,
                ensure_ascii=False
            )
        elif not isinstance(arguments, str):
            function["arguments"] = "{}"

        call["id"] = call.get("id") or f"ollama_{uuid.uuid4().hex}"
        call["function"] = function
        calls.append(call)

    result["tool_calls"] = calls

    return result


async def chat_completion(messages: list[dict], tools: list[dict], num_predict: int = 300) -> dict:
    url = f"{settings.ollama_base_url.rstrip('/')}/api/chat"

    body = {
        "model": settings.ollama_model,
        "messages": prepare_messages(messages),
        "tools": tools,
        "stream": False,
        "think": False,
        "keep_alive": "30m",
        "options": {
            "temperature": 0.2,
            "num_predict": num_predict,  # الردود 1-3 جمل، فلا داعي لـ 1500
            "num_ctx": 4096
        }
    }

    timeout = httpx.Timeout(120.0, connect=10.0)

    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            response = await client.post(url, json=body)

        if response.status_code != 200:
            raise LLMError(
                f"ollama {response.status_code}: {response.text[:500]}"
            )

        data = response.json()
        message = data.get("message")

        if not isinstance(message, dict):
            raise LLMError("Ollama returned an invalid response")

        message = normalize_tool_calls(message)

        return {
            "message": message
        }

    except httpx.HTTPError as exc:
        raise LLMError(f"Ollama connection error: {exc}") from exc
    except (ValueError, KeyError) as exc:
        raise LLMError(f"Invalid Ollama response: {exc}") from exc

async def warm_up() -> None:
    """يحمّل الموديل بالذاكرة عند تشغيل السيرفر حتى أول زبون ما ينتظر تحميله"""
    url = f"{settings.ollama_base_url.rstrip('/')}/api/generate"
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(180.0, connect=5.0)) as client:
            await client.post(url, json={"model": settings.ollama_model, "prompt": "", "keep_alive": "30m"})
    except httpx.HTTPError:
        pass  # Ollama مو شغال هسه، أول طلب حقيقي راح يبيّن الخطأ


async def vocalize_for_tts(text: str, lang: str = "ar") -> str:
    """
    إضافة التشكيل العربي لتحسين نطق Edge TTS.
    لا تغيّر الكلمات أو الأرقام أو المعنى.
    """

    if not text or lang[:2].lower() != "ar":
        return text

    url = f"{settings.ollama_base_url.rstrip('/')}/api/chat"

    body = {
        "model": settings.ollama_model,
        "stream": False,
        "think": False,
        "keep_alive": "10m",
        "messages": [
            {
                "role": "system",
                "content": """
أنت متخصص في التشكيل العربي لتحسين النطق الصوتي.

مهمتك:
- أضف الحركات العربية المناسبة للكلمات.
- حافظ على اللهجة العراقية كما هي.
- لا تغيّر أي كلمة أو ترتيب الكلمات.
- لا تترجم النص ولا تعيد صياغته.
- لا تغيّر الأسماء أو أرقام الهواتف أو الأسعار أو أسماء الباقات.
- لا تضف أي شرح أو مقدمة أو علامات اقتباس.
- أخرج النص المشكول فقط.
"""
            },
            {
                "role": "user",
                "content": text
            }
        ],
        "options": {
            "temperature": 0,
            "num_predict": 500,
            "num_ctx": 2048
        }
    }

    try:
        timeout = httpx.Timeout(60.0, connect=10.0)

        async with httpx.AsyncClient(timeout=timeout) as client:
            response = await client.post(url, json=body)

        response.raise_for_status()

        result = response.json()
        vocalized = result.get("message", {}).get("content", "").strip()

        if not vocalized:
            return text

        return vocalized

    except (httpx.HTTPError, ValueError, KeyError):
        return text
