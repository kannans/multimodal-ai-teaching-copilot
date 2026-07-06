import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from src.index.hybrid import cosine_similarity, hybrid_search  # noqa: E402


RECORDS_NO_EMBEDDING = [
    {"id": "a", "text": "Fractions grade 6 curriculum standards for comparing fractions."},
    {"id": "b", "text": "Inclusive teaching guidelines for differentiation."},
]

RECORDS_WITH_EMBEDDING = [
    {"id": "a", "text": "fractions text", "embedding": [1.0, 0.0, 0.0]},
    {"id": "b", "text": "unrelated text", "embedding": [0.0, 1.0, 0.0]},
]


def test_cosine_similarity_identical_vectors():
    assert cosine_similarity([1.0, 2.0, 3.0], [1.0, 2.0, 3.0]) == 1.0


def test_cosine_similarity_orthogonal_vectors():
    assert cosine_similarity([1.0, 0.0], [0.0, 1.0]) == 0.0


def test_cosine_similarity_zero_vector_is_safe():
    assert cosine_similarity([0.0, 0.0], [1.0, 1.0]) == 0.0


def test_hybrid_search_falls_back_to_bm25_without_embeddings():
    results = hybrid_search("fractions curriculum standards", RECORDS_NO_EMBEDDING, top_k=2)
    assert results
    assert results[0]["id"] == "a"
    assert results[0]["retriever"] == "bm25"


def test_hybrid_search_empty_records():
    assert hybrid_search("anything", [], top_k=3) == []
