import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from src.index.dense_backend import dense_backend, linear_dense_scores  # noqa: E402


def test_dense_backend_defaults_to_linear(monkeypatch):
    monkeypatch.delenv("RAG_DENSE_BACKEND", raising=False)
    assert dense_backend() == "linear"


def test_dense_backend_accepts_chroma(monkeypatch):
    monkeypatch.setenv("RAG_DENSE_BACKEND", "chroma")
    assert dense_backend() == "chroma"


def test_dense_backend_rejects_unknown(monkeypatch):
    monkeypatch.setenv("RAG_DENSE_BACKEND", "faiss")
    assert dense_backend() == "linear"


def test_linear_dense_scores_ranks_matching_vector():
    records = [
        {"id": "a", "embedding": [1.0, 0.0, 0.0]},
        {"id": "b", "embedding": [0.0, 1.0, 0.0]},
    ]
    scores = linear_dense_scores("q", records, embed_query=lambda _: [1.0, 0.0, 0.0])
    assert scores is not None
    assert scores[0] > scores[1]


def test_linear_dense_scores_none_without_embeddings():
    assert linear_dense_scores("q", [{"id": "a", "text": "x"}], embed_query=lambda _: [1.0]) is None
