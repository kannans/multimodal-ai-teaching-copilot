from fastapi import FastAPI
from pydantic import BaseModel

from src.language.detect import detect_language
from src.session_state.store import append_turn, get_turns
from src.stt.engine import transcribe
from src.tts.engine import synthesize


class VoiceInput(BaseModel):
    session_id: str
    language: str
    transcript: str


class VoiceOutput(BaseModel):
    session_id: str
    language: str
    normalized_text: str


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


@app.get("/v1/sessions/{session_id}")
def session_history(session_id: str) -> dict[str, list[str]]:
    return {"turns": get_turns(session_id)}


@app.post("/v1/tts", response_model=TTSResponse)
def tts(payload: TTSRequest) -> TTSResponse:
    audio = synthesize(payload.text)
    return TTSResponse(language=payload.language, byte_length=len(audio))
