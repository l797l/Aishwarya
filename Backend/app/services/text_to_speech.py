
import os
import tempfile
import wave

from groq import Groq
from app.config import GROQ_API_KEY

client = Groq(api_key=GROQ_API_KEY)


def generate_speech(text: str):

    if not text.strip():
        raise ValueError("Text is empty")

    if len(text) > 200:
        raise ValueError("Text exceeds 200 characters")

    temp_path = None

    try:
        response = client.audio.speech.create(
            model="canopylabs/orpheus-arabic-saudi",
            voice="fahad",
            input=text,
            response_format="wav"
        )

        with tempfile.NamedTemporaryFile(
            suffix=".wav",
            delete=False
        ) as temp:
            temp_path = temp.name

        response.write_to_file(temp_path)

        with wave.open(temp_path, "rb") as wav:
            frames = wav.getnframes()
            rate = wav.getframerate()
            duration = frames / rate if rate else 0

            print("Audio duration:", duration)
            print("Audio frames:", frames)
            print("Sample rate:", rate)

            if frames == 0 or duration == 0:
                raise ValueError("Generated WAV contains no audio frames")

        with open(temp_path, "rb") as file:
            audio_bytes = file.read()

        print("Audio file size:", len(audio_bytes))

        return audio_bytes

    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)
