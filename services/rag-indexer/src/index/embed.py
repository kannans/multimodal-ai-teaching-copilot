"""Dense embeddings via fastembed (ONNX, no torch dependency).

Model download happens once on first use (~130MB). When fastembed is not
installed the indexer still produces a keyword/BM25-searchable index.
"""

import threading
from typing import Optional

EMBEDDING_MODEL = "BAAI/bge-small-en-v1.5"

_model = None
_model_lock = threading.Lock()


def _embedding_model():
    global _model
    if _model is not None:
        return _model
    with _model_lock:
        if _model is None:
            from fastembed import TextEmbedding

            _model = TextEmbedding(EMBEDDING_MODEL)
    return _model


def embedding_available() -> bool:
    try:
        import fastembed  # noqa: F401

        return True
    except ImportError:
        return False


def embed_text(text: str) -> list[float]:
    return embed_texts([text])[0]


def embed_texts(texts: list[str]) -> list[Optional[list[float]]]:
    if not embedding_available():
        return [None] * len(texts)
    model = _embedding_model()
    return [[float(value) for value in vector] for vector in model.embed(texts)]
