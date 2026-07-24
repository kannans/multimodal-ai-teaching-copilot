"""Hybrid retrieval over the local RAG index artifact.

Ranking strategy (best available wins):
1. hybrid  - BM25 + dense cosine similarity fused with Reciprocal Rank Fusion
             (requires fastembed installed and embeddings present in the index)
2. bm25    - lexical Okapi BM25 only
3. fallback synthetic snippet when nothing matches

The service stays fully functional without fastembed; it degrades to BM25.
"""

import json
import logging
import math
import os
import re
import threading
from typing import Optional

from src.adapters.retrieval.dense_backend import dense_backend, dense_scores
from src.domain.models import Citation, LessonRequest

logger = logging.getLogger(__name__)

INDEX_PATH = os.environ.get("RAG_INDEX_PATH", "data/processed/rag_index.json")
TOP_K = 3
BM25_K1 = 1.5
BM25_B = 0.75
RRF_K = 60

_embedder = None
_embedder_lock = threading.Lock()


def _tokenize(text: str) -> list[str]:
    return re.findall(r"[a-z0-9]+", text.lower())


def _load_index() -> list[dict]:
    if not os.path.exists(INDEX_PATH):
        return []
    with open(INDEX_PATH, "r", encoding="utf-8") as stream:
        payload = json.load(stream)
    return payload if isinstance(payload, list) else []


def _build_query(request: LessonRequest) -> str:
    objectives = " ".join(request.learning_objectives)
    return f"{request.subject} {request.topic} grade {request.grade_level} {objectives}"


def _bm25_scores(query: str, records: list[dict]) -> list[float]:
    corpus = [_tokenize(record.get("text", "")) for record in records]
    doc_count = len(corpus)
    avg_length = sum(len(doc) for doc in corpus) / doc_count

    df: dict[str, int] = {}
    for doc in corpus:
        for term in set(doc):
            df[term] = df.get(term, 0) + 1

    query_terms = _tokenize(query)
    scores = []
    for doc in corpus:
        term_freq: dict[str, int] = {}
        for term in doc:
            term_freq[term] = term_freq.get(term, 0) + 1

        score = 0.0
        for term in query_terms:
            if term not in term_freq:
                continue
            idf = math.log(1 + (doc_count - df[term] + 0.5) / (df[term] + 0.5))
            tf = term_freq[term]
            norm = tf * (BM25_K1 + 1) / (tf + BM25_K1 * (1 - BM25_B + BM25_B * len(doc) / avg_length))
            score += idf * norm
        scores.append(score)
    return scores


def _query_embedding(query: str) -> Optional[list[float]]:
    global _embedder
    try:
        from fastembed import TextEmbedding
    except ImportError:
        return None

    with _embedder_lock:
        if _embedder is None:
            _embedder = TextEmbedding("BAAI/bge-small-en-v1.5")
    try:
        return [float(value) for value in next(iter(_embedder.embed([query])))]
    except Exception as exc:
        logger.warning("Query embedding failed: %s", exc)
        return None


def _rrf(scores: list[float]) -> list[float]:
    order = sorted(range(len(scores)), key=lambda i: scores[i], reverse=True)
    contributions = [0.0] * len(scores)
    for rank, index in enumerate(order):
        if scores[index] > 0:
            contributions[index] = 1.0 / (RRF_K + rank + 1)
    return contributions


def rank_records(query: str, records: list[dict], top_k: int = TOP_K) -> tuple[list[dict], str]:
    """Return (top records, retriever name used)."""
    if not records:
        return [], "none"

    lexical = _bm25_scores(query, records)
    fused = _rrf(lexical)
    retriever = "bm25"

    dense = dense_scores(query, records, _query_embedding)
    if dense is not None:
        dense_rrf = _rrf(dense)
        fused = [a + b for a, b in zip(fused, dense_rrf)]
        retriever = f"hybrid-bm25+dense[{dense_backend()}]"

    ranked = sorted(zip(records, fused), key=lambda pair: pair[1], reverse=True)
    selected = [record for record, score in ranked[:top_k] if score > 0]
    return selected, retriever


def retrieve_context(request: LessonRequest) -> tuple[list[str], list[Citation]]:
    query = _build_query(request)
    records = _load_index()
    selected, retriever = rank_records(query, records)
    logger.info("Retrieved %d snippets via %s", len(selected), retriever)

    if not selected:
        selected = [
            {
                "id": "FALLBACK-001",
                "source": "internal-default",
                "text": (
                    f"Use grade {request.grade_level} curriculum-aligned examples for "
                    f"{request.subject} topic {request.topic}."
                ),
            }
        ]

    snippets = [record.get("text", "") for record in selected]
    citations = [
        Citation(
            id=str(record.get("id", f"REC-{index}")),
            source=str(record.get("source_name", record.get("source", "unknown-source"))),
        )
        for index, record in enumerate(selected)
    ]

    return snippets, citations
