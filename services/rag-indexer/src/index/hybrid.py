"""Hybrid retrieval: BM25 + dense cosine similarity fused with Reciprocal Rank Fusion."""

from typing import Optional

from src.index.bm25 import bm25_scores
from src.index.dense_backend import cosine_similarity  # noqa: F401 — re-exported for tests
from src.index.dense_backend import dense_backend as dense_backend_name
from src.index.dense_backend import dense_scores as dense_scores_for_backend
from src.index.embed import embed_text, embedding_available

RRF_K = 60


def _embed_query(query: str) -> Optional[list[float]]:
    if not embedding_available():
        return None
    return embed_text(query)


def dense_scores(query: str, records: list[dict]) -> Optional[list[float]]:
    """Dense scores via RAG_DENSE_BACKEND (linear default, chroma opt-in)."""
    return dense_scores_for_backend(query, records, _embed_query)


def _rrf_from_scores(scores: list[float]) -> list[float]:
    order = sorted(range(len(scores)), key=lambda i: scores[i], reverse=True)
    contributions = [0.0] * len(scores)
    for rank, index in enumerate(order):
        if scores[index] > 0:
            contributions[index] = 1.0 / (RRF_K + rank + 1)
    return contributions


def hybrid_search(query: str, records: list[dict], top_k: int = 3) -> list[dict]:
    """Rank with BM25 and dense retrieval fused via RRF; falls back to BM25-only."""
    if not records:
        return []

    lexical = bm25_scores(query, records)
    dense = dense_scores(query, records)

    fused = _rrf_from_scores(lexical)
    backend = dense_backend_name()
    retriever = "bm25"
    if dense is not None:
        dense_rrf = _rrf_from_scores(dense)
        fused = [a + b for a, b in zip(fused, dense_rrf)]
        retriever = f"hybrid-bm25+dense[{backend}]"

    ranked = sorted(zip(records, fused), key=lambda pair: pair[1], reverse=True)
    return [
        {**record, "score": round(score, 6), "retriever": retriever}
        for record, score in ranked[:top_k]
        if score > 0
    ]
