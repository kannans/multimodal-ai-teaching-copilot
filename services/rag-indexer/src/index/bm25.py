"""Pure-Python Okapi BM25 ranking over indexed records."""

import math
import re

K1 = 1.5
B = 0.75


def tokenize(text: str) -> list[str]:
    return re.findall(r"[a-z0-9]+", text.lower())


def bm25_scores(query: str, records: list[dict]) -> list[float]:
    """Score every record against the query. Returns scores aligned to records."""
    if not records:
        return []

    corpus = [tokenize(record.get("text", "")) for record in records]
    doc_count = len(corpus)
    avg_length = sum(len(doc) for doc in corpus) / doc_count

    # Document frequency per term
    df: dict[str, int] = {}
    for doc in corpus:
        for term in set(doc):
            df[term] = df.get(term, 0) + 1

    query_terms = tokenize(query)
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
            norm = tf * (K1 + 1) / (tf + K1 * (1 - B + B * len(doc) / avg_length))
            score += idf * norm
        scores.append(score)

    return scores


def bm25_search(query: str, records: list[dict], top_k: int = 3) -> list[dict]:
    scores = bm25_scores(query, records)
    ranked = sorted(zip(records, scores), key=lambda pair: pair[1], reverse=True)
    return [
        {**record, "score": round(score, 4), "retriever": "bm25"}
        for record, score in ranked[:top_k]
        if score > 0
    ]
