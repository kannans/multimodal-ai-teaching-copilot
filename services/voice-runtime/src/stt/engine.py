"""Speech-to-text engine backed by faster-whisper.

The Whisper model is loaded lazily on first use and cached for the process
lifetime. If faster-whisper is not installed, audio transcription raises
SttUnavailableError while the typed-transcript path keeps working.
"""

import io
import os
import threading
from typing import Any, Optional

_model = None
_model_lock = threading.Lock()


class SttUnavailableError(RuntimeError):
    pass


def _whisper_model():
    global _model
    if _model is not None:
        return _model
    with _model_lock:
        if _model is None:
            try:
                from faster_whisper import WhisperModel
            except ImportError as exc:
                raise SttUnavailableError(
                    "faster-whisper is not installed. Run: pip install faster-whisper"
                ) from exc
            model_size = os.environ.get("WHISPER_MODEL", "base")
            compute_type = os.environ.get("WHISPER_COMPUTE", "int8")
            _model = WhisperModel(model_size, device="cpu", compute_type=compute_type)
    return _model


def transcribe(text: str) -> str:
    """Normalize an already-typed transcript (text input path)."""
    return text.strip()


def transcribe_audio(audio_bytes: bytes, language: Optional[str] = None) -> dict[str, Any]:
    """Transcribe recorded audio (wav/webm/ogg/mp3) into text with Whisper."""
    model = _whisper_model()

    segments, info = model.transcribe(
        io.BytesIO(audio_bytes),
        language=language or None,
        vad_filter=True,
        beam_size=5,
    )

    parts = []
    logprobs = []
    for segment in segments:
        parts.append(segment.text.strip())
        logprobs.append(segment.avg_logprob)

    text = " ".join(part for part in parts if part).strip()
    avg_logprob = sum(logprobs) / len(logprobs) if logprobs else None

    return {
        "text": text,
        "language": info.language,
        "language_probability": round(info.language_probability, 4),
        "duration_seconds": round(info.duration, 2),
        "avg_logprob": round(avg_logprob, 4) if avg_logprob is not None else None,
        "model": os.environ.get("WHISPER_MODEL", "base"),
    }
