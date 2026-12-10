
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
        # 1. Check audio
        if audio.size and audio.size > 25 * 1024 * 1024:
            raise HTTPException(
                status_code=413,
                detail="Audio file is too large"
            )

        if not audio.content_type or not audio.content_type.startswith("audio/"):
            raise HTTPException(
                status_code=400,
                detail="Please upload an audio file"
            )

        # 2. Speech To Text
        user_text = await transcribe_audio(audio)

        if not user_text or not user_text.strip():
            raise HTTPException(
                status_code=400,
                detail="No speech detected"
            )

        # 3. AI Agent
        answer = await get_ai_response([
            {
                "role": "user",
                "content": user_text
            }
        ])

        if not isinstance(answer, dict):
            raise ValueError("AI response must be a JSON object")

        original_response = answer.get("response")
        spoken_response = answer.get("spoken_response")

        if not original_response or not spoken_response:
            raise ValueError("AI response or spoken_response is missing")

        # 4. Text To Speech
        audio_bytes = await run_in_threadpool(
            generate_speech,
            spoken_response
        )

        if not audio_bytes:
            raise ValueError("Generated audio is empty")

        # 5. Prepare headers
        headers = {
            "Content-Disposition": 'attachment; filename="reply.wav"',
            "X-User-Text": urllib.parse.quote(user_text, safe=""),
            "X-AI-Response": urllib.parse.quote(original_response, safe=""),
            "X-AI-Spoken": urllib.parse.quote(spoken_response, safe="")
        }

        # 6. Download WAV file
        return Response(
            content=audio_bytes,
            media_type="audio/wav",
            headers=headers
        )

    except HTTPException:
        raise

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )
