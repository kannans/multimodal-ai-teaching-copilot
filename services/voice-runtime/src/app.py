from fastapi import FastAPI
from pydantic import BaseModel


class VoiceInput(BaseModel):
    session_id: str
    language: str
    transcript: str


class VoiceOutput(BaseModel):
    session_id: str
    language: str
    normalized_text: str


app = FastAPI(title="voice-runtime", version="0.1.0")


@app.get("/health")
def health() -> dict[str, bool]:
    return {"ok": True}


@app.post("/v1/stt", response_model=VoiceOutput)
def stt(payload: VoiceInput) -> VoiceOutput:
    return VoiceOutput(
        session_id=payload.session_id,
        language=payload.language,
        normalized_text=payload.transcript.strip(),
    )
