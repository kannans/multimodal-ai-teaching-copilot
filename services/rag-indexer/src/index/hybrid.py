"""Hybrid retrieval: BM25 + dense cosine similarity fused with Reciprocal Rank Fusion."""

import math
from typing import Optional

from src.index.bm25 import bm25_scores
from src.index.embed import embed_text, embedding_available

RRF_K = 60


def cosine_similarity(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(y * y for y in b))
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return dot / (norm_a * norm_b)


def dense_scores(query: str, records: list[dict]) -> Optional[list[float]]:
    """Cosine similarity per record, or None when embeddings are unavailable."""
    if not embedding_available():
        return None
    if not any(record.get("embedding") for record in records):
        return None

    query_vector = embed_text(query)
    if query_vector is None:
        return None

    return [
        cosine_similarity(query_vector, record["embedding"]) if record.get("embedding") else 0.0
        for record in records
    ]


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
    retriever = "bm25"
    if dense is not None:
        dense_rrf = _rrf_from_scores(dense)
        fused = [a + b for a, b in zip(fused, dense_rrf)]
        retriever = "hybrid-bm25+dense"

    ranked = sorted(zip(records, fused), key=lambda pair: pair[1], reverse=True)
    return [
        {**record, "score": round(score, 6), "retriever": retriever}
        for record, score in ranked[:top_k]
        if score > 0
    ]
