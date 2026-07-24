"""Swappable dense-retrieval backends: linear cosine scan (default) or Chroma.

Selected by RAG_DENSE_BACKEND=linear|chroma. Mirrors rag-indexer dense_backend so
the orchestrator container stays self-contained (Docker copies only service src).
"""

from __future__ import annotations

import logging
import math
import os
from typing import Callable, Optional

logger = logging.getLogger(__name__)

EMBEDDING_MODEL = "BAAI/bge-small-en-v1.5"
DEFAULT_CHROMA_PATH = "data/processed/chroma"
DEFAULT_COLLECTION = "copilot-rag"


def dense_backend() -> str:
    value = os.environ.get("RAG_DENSE_BACKEND", "linear").strip().lower()
    return value if value in {"linear", "chroma"} else "linear"


def chroma_persist_path() -> str:
    return os.environ.get("RAG_CHROMA_PATH", DEFAULT_CHROMA_PATH)


def chroma_collection_name() -> str:
    return os.environ.get("RAG_CHROMA_COLLECTION", DEFAULT_COLLECTION)


def cosine_similarity(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(y * y for y in b))
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return dot / (norm_a * norm_b)


def linear_dense_scores(
    query: str,
    records: list[dict],
    embed_query: Callable[[str], Optional[list[float]]],
) -> Optional[list[float]]:
    if not any(record.get("embedding") for record in records):
        return None
    query_vector = embed_query(query)
    if query_vector is None:
        return None
    return [
        cosine_similarity(query_vector, record["embedding"]) if record.get("embedding") else 0.0
        for record in records
    ]


def _chroma_available() -> bool:
    try:
        import chromadb  # noqa: F401
        from langchain_chroma import Chroma  # noqa: F401
        from langchain_community.embeddings import FastEmbedEmbeddings  # noqa: F401
    except ImportError:
        return False
    return True


def _open_chroma():
    from langchain_chroma import Chroma
    from langchain_community.embeddings import FastEmbedEmbeddings

    path = chroma_persist_path()
    if not os.path.isdir(path):
        return None
    embeddings = FastEmbedEmbeddings(model_name=EMBEDDING_MODEL)
    return Chroma(
        collection_name=chroma_collection_name(),
        persist_directory=path,
        embedding_function=embeddings,
    )


def chroma_dense_scores(query: str, records: list[dict]) -> Optional[list[float]]:
    if not records:
        return None
    if not _chroma_available():
        logger.warning("RAG_DENSE_BACKEND=chroma but LangChain/Chroma not installed")
        return None

    try:
        store = _open_chroma()
        if store is None:
            logger.warning("Chroma path missing (%s); dense backend falling back", chroma_persist_path())
            return None
        pairs = store.similarity_search_with_score(query, k=len(records))
    except Exception as exc:
        logger.warning("Chroma dense query failed: %s", exc)
        return None

    by_id: dict[str, float] = {}
    for doc, distance in pairs:
        record_id = str(doc.metadata.get("record_id") or doc.metadata.get("id") or "")
        if not record_id:
            continue
        try:
            dist = float(distance)
        except (TypeError, ValueError):
            continue
        similarity = max(0.0, 1.0 - dist)
        by_id[record_id] = max(by_id.get(record_id, 0.0), similarity)

    if not by_id:
        return None
    return [by_id.get(str(record.get("id", "")), 0.0) for record in records]


def dense_scores(
    query: str,
    records: list[dict],
    embed_query: Callable[[str], Optional[list[float]]],
) -> Optional[list[float]]:
    if dense_backend() == "chroma":
        chroma_scores = chroma_dense_scores(query, records)
        if chroma_scores is not None:
            return chroma_scores
        logger.info("Chroma dense backend unavailable; falling back to linear scan")
    return linear_dense_scores(query, records, embed_query)
