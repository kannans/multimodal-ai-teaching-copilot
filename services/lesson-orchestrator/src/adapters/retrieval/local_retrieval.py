import json
import os
import re

from src.domain.models import Citation, LessonRequest


INDEX_PATH = os.environ.get("RAG_INDEX_PATH", "data/processed/rag_index.json")


def _tokenize(text: str) -> set[str]:
    return set(re.findall(r"[a-zA-Z0-9]+", text.lower()))


def _load_index() -> list[dict]:
    if not os.path.exists(INDEX_PATH):
        return []
    with open(INDEX_PATH, "r", encoding="utf-8") as stream:
        payload = json.load(stream)
    return payload if isinstance(payload, list) else []


def _build_query(request: LessonRequest) -> str:
    objectives = " ".join(request.learning_objectives)
    return f"{request.subject} {request.topic} grade {request.grade_level} {objectives}"


def _score(record: dict, query_tokens: set[str]) -> int:
    record_tokens = _tokenize(record.get("text", ""))
    return len(record_tokens & query_tokens)


def retrieve_context(request: LessonRequest) -> tuple[list[str], list[Citation]]:
    query_tokens = _tokenize(_build_query(request))
    records = _load_index()

    ranked = sorted(records, key=lambda record: _score(record, query_tokens), reverse=True)
    selected = [record for record in ranked if _score(record, query_tokens) > 0][:3]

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
