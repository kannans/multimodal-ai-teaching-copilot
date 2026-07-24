"""Swappable dense-retrieval backends: linear cosine scan (default) or Chroma.

Selected by RAG_DENSE_BACKEND=linear|chroma. Chroma deps are optional — if the
backend is set to chroma but LangChain/Chroma are missing or the on-disk store
is empty, callers fall back to linear scores (or None).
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
    """Return a per-record similarity score list aligned with `records` order."""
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

    # Chroma cosine space returns distance ≈ 1 - cosine_similarity (lower is better).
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
    """Backend-selected dense scores; chroma falls back to linear on failure."""
    if dense_backend() == "chroma":
        chroma_scores = chroma_dense_scores(query, records)
        if chroma_scores is not None:
            return chroma_scores
        logger.info("Chroma dense backend unavailable; falling back to linear scan")
    return linear_dense_scores(query, records, embed_query)


def persist_chroma(records: list[dict], path: Optional[str] = None, collection: Optional[str] = None) -> int:
    """Upsert records into an on-disk Chroma collection. Returns docs written."""
    if not records:
        return 0
    if not _chroma_available():
        raise RuntimeError(
            "Chroma persistence requires chromadb, langchain-community, and langchain-chroma"
        )

    from langchain_chroma import Chroma
    from langchain_community.embeddings import FastEmbedEmbeddings
    from langchain_core.documents import Document

    persist_dir = path or chroma_persist_path()
    collection_name = collection or chroma_collection_name()
    os.makedirs(persist_dir, exist_ok=True)

    documents = [
        Document(
            page_content=record.get("text", ""),
            metadata={
                "record_id": str(record.get("id", "")),
                "source_name": str(record.get("source_name", record.get("source", ""))),
                "source": str(record.get("source", "")),
                "chunk_index": int(record.get("chunk_index", 0) or 0),
            },
        )
        for record in records
        if record.get("text")
    ]
    ids = [str(record.get("id", f"rec-{index}")) for index, record in enumerate(records) if record.get("text")]

    embeddings = FastEmbedEmbeddings(model_name=EMBEDDING_MODEL)
    # Rebuild collection so ingest is idempotent with the JSON index.
    try:
        import chromadb

        client = chromadb.PersistentClient(path=persist_dir)
        try:
            client.delete_collection(collection_name)
        except Exception:
            pass
    except Exception as exc:
        logger.warning("Could not reset Chroma collection before ingest: %s", exc)

    Chroma.from_documents(
        documents=documents,
        embedding=embeddings,
        ids=ids,
        collection_name=collection_name,
        persist_directory=persist_dir,
    )
    return len(documents)
