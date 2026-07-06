import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from src.index.bm25 import bm25_scores, bm25_search  # noqa: E402


RECORDS = [
    {"id": "a", "text": "Fractions grade 6 curriculum standards for comparing and ordering fractions."},
    {"id": "b", "text": "Warm-up retrieval practice and misconception check before core teaching."},
    {"id": "c", "text": "Inclusive teaching guidelines for differentiation and accessibility."},
]


def test_bm25_scores_favor_matching_terms():
    scores = bm25_scores("fractions curriculum standards", RECORDS)
    assert len(scores) == len(RECORDS)
    assert scores[0] > scores[1]
    assert scores[0] > scores[2]


def test_bm25_scores_zero_for_no_overlap():
    scores = bm25_scores("zzzznotarealword", RECORDS)
    assert all(score == 0 for score in scores)


def test_bm25_search_returns_ranked_top_k():
    results = bm25_search("fractions curriculum", RECORDS, top_k=2)
    assert len(results) <= 2
    assert results[0]["id"] == "a"
    assert results[0]["retriever"] == "bm25"
    assert results[0]["score"] >= results[-1]["score"]


def test_bm25_search_excludes_zero_score_records():
    results = bm25_search("zzzznotarealword", RECORDS, top_k=3)
    assert results == []


def test_bm25_search_empty_records():
    assert bm25_search("anything", [], top_k=3) == []
