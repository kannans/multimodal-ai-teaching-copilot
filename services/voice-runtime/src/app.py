import base64
import binascii
from typing import Optional

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

from src.language.detect import detect_language
from src.session_state.store import append_turn, get_turns
from src.stt.engine import SttUnavailableError, transcribe, transcribe_audio
from src.tts.engine import synthesize


class VoiceInput(BaseModel):
    session_id: str
    language: str
    transcript: str


class VoiceOutput(BaseModel):
    session_id: str
    language: str
    normalized_text: str


class AudioInput(BaseModel):
    session_id: str
    language: Optional[str] = None
    audio_base64: str
    mime_type: str = "audio/webm"


class AudioTranscription(BaseModel):
    session_id: str
    language: str
    language_probability: float
    normalized_text: str
    duration_seconds: float
    model: str


class TTSRequest(BaseModel):
    text: str
    language: str = "en"


class TTSResponse(BaseModel):
    language: str
    byte_length: int


app = FastAPI(title="voice-runtime", version="0.1.0")


@app.get("/health")
def health() -> dict[str, bool]:
    return {"ok": True}


@app.post("/v1/stt", response_model=VoiceOutput)
def stt(payload: VoiceInput) -> VoiceOutput:
    normalized = transcribe(payload.transcript)
    append_turn(payload.session_id, normalized)

    language = payload.language or detect_language(normalized)
    return VoiceOutput(
        session_id=payload.session_id,
        language=language,
        normalized_text=normalized,
    )


@app.post("/v1/stt-audio", response_model=AudioTranscription)
def stt_audio(payload: AudioInput) -> AudioTranscription:
    try:
        audio_bytes = base64.b64decode(payload.audio_base64)
    except (binascii.Error, ValueError) as exc:
        raise HTTPException(status_code=400, detail=f"Invalid base64 audio: {exc}")

    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Empty audio payload")

    try:
        result = transcribe_audio(audio_bytes, language=payload.language)
    except SttUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Transcription failed: {exc}")

    append_turn(payload.session_id, result["text"])
    return AudioTranscription(
        session_id=payload.session_id,
        language=result["language"],
        language_probability=result["language_probability"],
        normalized_text=result["text"],
        duration_seconds=result["duration_seconds"],
        model=result["model"],
    )


@app.get("/v1/sessions/{session_id}")
def session_history(session_id: str) -> dict[str, list[str]]:
    return {"turns": get_turns(session_id)}


@app.post("/v1/tts", response_model=TTSResponse)
def tts(payload: TTSRequest) -> TTSResponse:
    audio = synthesize(payload.text)
    return TTSResponse(language=payload.language, byte_length=len(audio))
