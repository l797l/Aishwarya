
from groq import AsyncGroq

from app.config import GROQ_API_KEY

client = AsyncGroq(api_key=GROQ_API_KEY)


async def transcribe_audio(audio_file):

    audio_bytes = await audio_file.read()

    result = await client.audio.transcriptions.create(
        file=(
            audio_file.filename or "recording.webm",
            audio_bytes
        ),
        model="whisper-large-v3-turbo",
        language="ar",
        response_format="json",
        temperature=0.0
    )

    return result.text
