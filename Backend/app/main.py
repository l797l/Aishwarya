
import logging
import urllib.parse

from fastapi import (
    FastAPI,
    HTTPException,
    UploadFile,
    File
)
from fastapi.responses import Response
from fastapi.concurrency import run_in_threadpool

from app.services.speech_to_text import transcribe_audio
from app.services.groq_service import get_ai_response
from app.services.text_to_speech import generate_speech


logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

MAX_AUDIO_SIZE = 25 * 1024 * 1024

app = FastAPI(
    title="Iraqi Voice Call Center",
    description="AI Voice Customer Service",
    version="1.0.0"
)


@app.get("/")
async def home():
    return {
        "success": True,
        "message": "Iraqi Voice Call Center is running"
    }


@app.post("/voice/chat")
async def voice_chat(audio: UploadFile = File(...)):

    try:
        # 1. Validate audio content type
        if not audio.content_type or not audio.content_type.startswith("audio/"):
            raise HTTPException(
                status_code=400,
                detail="Please upload an audio file"
            )

        # 2. Read and validate file size
        audio_bytes = await audio.read()

        if not audio_bytes:
            raise HTTPException(
                status_code=400,
                detail="Audio file is empty"
            )

        if len(audio_bytes) > MAX_AUDIO_SIZE:
            raise HTTPException(
                status_code=413,
                detail="Audio file is too large"
            )

        # 3. Speech To Text
        user_text = await transcribe_audio(audio_bytes)

        if not user_text or not user_text.strip():
            raise HTTPException(
                status_code=400,
                detail="No speech detected"
            )

        # 4. AI Agent
        answer = await get_ai_response([
            {
                "role": "user",
                "content": user_text
            }
        ])

        original_response = answer.get("response")
        spoken_response = answer.get("spoken_response")

        if not isinstance(original_response, str) or not original_response.strip():
            raise ValueError("Invalid AI response")

        if not isinstance(spoken_response, str) or not spoken_response.strip():
            raise ValueError("Invalid spoken response")

        # 5. Text To Speech
        audio_result = await run_in_threadpool(
            generate_speech,
            spoken_response
        )

        if not audio_result:
            raise ValueError("Generated audio is empty")

        # 6. Response headers
        headers = {
            "Content-Disposition": 'attachment; filename="reply.wav"',
            "X-User-Text": urllib.parse.quote(user_text, safe=""),
            "X-AI-Response": urllib.parse.quote(original_response, safe=""),
            "X-AI-Spoken": urllib.parse.quote(spoken_response, safe="")
        }

        # 7. Return audio
        return Response(
            content=audio_result,
            media_type="audio/wav",
            headers=headers
        )

    except HTTPException:
        raise

    except Exception:
        logger.exception("Voice chat failed")

        raise HTTPException(
            status_code=500,
            detail="An internal server error occurred"
        )

    finally:
        await audio.close()
