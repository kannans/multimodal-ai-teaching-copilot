import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from src.adapters.retrieval import local_retrieval  # noqa: E402
from src.adapters.retrieval.local_retrieval import (  # noqa: E402
    clear_index_cache,
    rank_records,
    retrieve_context,
)
from src.domain.models import LessonRequest  # noqa: E402


RECORDS = [
    {
        "id": "std-1",
        "source_name": "standards-grade6-fractions.md",
        "text": "Grade 6 students compare and order fractions using visual models and number lines.",
    },
    {
        "id": "inc-1",
        "source_name": "inclusive-teaching-guidelines.md",
        "text": "Provide differentiated supports for diverse learners during instruction.",
    },
]


def _request(**overrides) -> LessonRequest:
    defaults = dict(
        subject="Mathematics",
        grade_level="6",
        topic="Fractions",
        duration_minutes=45,
        learning_objectives=["Compare fractions"],
    )
    defaults.update(overrides)
    return LessonRequest(**defaults)


def test_rank_records_prefers_matching_document():
    selected, retriever = rank_records("fractions grade 6 compare", RECORDS)
    assert selected
    assert selected[0]["id"] == "std-1"
    assert retriever == "bm25"  # no embeddings present on these ad-hoc records


def test_rank_records_empty_when_no_records():
    selected, retriever = rank_records("anything", [])
    assert selected == []
    assert retriever == "none"


def test_retrieve_context_uses_index_file(tmp_path, monkeypatch):
    clear_index_cache()
    index_path = tmp_path / "rag_index.json"
    index_path.write_text(json.dumps(RECORDS), encoding="utf-8")
    monkeypatch.setattr(
        "src.adapters.retrieval.local_retrieval.INDEX_PATH", str(index_path)
    )

    snippets, citations = retrieve_context(_request())

    assert any("fractions" in snippet.lower() for snippet in snippets)
    assert citations[0].source == "standards-grade6-fractions.md"


def test_retrieve_context_falls_back_when_index_missing(tmp_path, monkeypatch):
    clear_index_cache()
    missing_path = tmp_path / "does_not_exist.json"
    monkeypatch.setattr(
        "src.adapters.retrieval.local_retrieval.INDEX_PATH", str(missing_path)
    )

    snippets, citations = retrieve_context(_request())

    assert len(snippets) == 1
    assert citations[0].id == "FALLBACK-001"


def test_load_index_caches_until_mtime_changes(tmp_path, monkeypatch):
    clear_index_cache()
    index_path = tmp_path / "rag_index.json"
    index_path.write_text(json.dumps(RECORDS), encoding="utf-8")
    monkeypatch.setattr(local_retrieval, "INDEX_PATH", str(index_path))

    first = local_retrieval._load_index()
    second = local_retrieval._load_index()
    assert first is second
    assert len(first) == 2

    updated = RECORDS + [
        {
            "id": "extra-1",
            "source_name": "extra.md",
            "text": "Extra curriculum chunk about fractions.",
        }
    ]
    index_path.write_text(json.dumps(updated), encoding="utf-8")
    # Ensure mtime advances on filesystems with coarse timestamp resolution.
    newer = index_path.stat().st_mtime + 2
    os.utime(index_path, (newer, newer))

    third = local_retrieval._load_index()
    assert third is not second
    assert len(third) == 3
