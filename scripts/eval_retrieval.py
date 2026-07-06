#!/usr/bin/env python3
"""Compare retrieval strategies (keyword overlap vs BM25 vs dense vs hybrid).

Runs a fixed query set with known relevant source documents against the local
RAG index and reports Hit-Rate@3 and MRR per retriever. Writes a JSON artifact
to artifacts/benchmark-results/ for the dissertation evaluation chapter.

Usage:
  python3 scripts/eval_retrieval.py [--index data/processed/rag_index.json]
"""

import argparse
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "services" / "rag-indexer"))

from src.index.bm25 import bm25_scores  # noqa: E402
from src.index.hybrid import dense_scores, hybrid_search  # noqa: E402

# Each query names the source document a teacher would expect to ground it.
QUERY_SET = [
    ("Mathematics fractions grade 6 curriculum standards", "standards-grade6-fractions.md"),
    ("pacing guide for the fractions unit", "pacing-guide-fractions.md"),
    ("Bloom's taxonomy action verbs for objectives", "blooms-taxonomy-guide.md"),
    ("strategies to increase learner engagement and collaboration", "learner-engagement-strategies.md"),
    ("inclusive teaching and differentiation guidelines", "inclusive-teaching-guidelines.md"),
    ("how to design formative assessment and exit tickets", "assessment-design-guide.md"),
    ("standard lesson plan template structure", "lesson-plan-template.md"),
    ("rubric for reviewing pedagogical quality of a lesson", "pedagogical-review-rubric.md"),
    ("measurable learning outcomes students will be able to", "blooms-taxonomy-guide.md"),
    ("warm-up retrieval practice and misconception check", "lesson-plan-template.md"),
]

TOP_K = 3


def keyword_rank(query: str, records: list[dict]) -> list[dict]:
    """The original token-set-overlap retriever, kept as the baseline."""

    def tokens(text: str) -> set:
        return set(re.findall(r"[a-zA-Z0-9]+", text.lower()))

    query_tokens = tokens(query)
    scored = [(record, len(tokens(record.get("text", "")) & query_tokens)) for record in records]
    ranked = sorted(scored, key=lambda pair: pair[1], reverse=True)
    return [record for record, score in ranked[:TOP_K] if score > 0]


def bm25_rank(query: str, records: list[dict]) -> list[dict]:
    scores = bm25_scores(query, records)
    ranked = sorted(zip(records, scores), key=lambda pair: pair[1], reverse=True)
    return [record for record, score in ranked[:TOP_K] if score > 0]


def dense_rank(query: str, records: list[dict]) -> list[dict]:
    scores = dense_scores(query, records)
    if scores is None:
        return []
    ranked = sorted(zip(records, scores), key=lambda pair: pair[1], reverse=True)
    return [record for record, score in ranked[:TOP_K] if score > 0]


def hybrid_rank(query: str, records: list[dict]) -> list[dict]:
    return hybrid_search(query, records, top_k=TOP_K)


RETRIEVERS = {
    "keyword-overlap": keyword_rank,
    "bm25": bm25_rank,
    "dense-bge-small": dense_rank,
    "hybrid-rrf": hybrid_rank,
}


def evaluate(records: list[dict]) -> dict:
    summary = {}
    for name, retriever in RETRIEVERS.items():
        hits = 0
        reciprocal_ranks = []
        per_query = []
        for query, expected_source in QUERY_SET:
            results = retriever(query, records)
            sources = [record.get("source_name", "") for record in results]
            hit = expected_source in sources
            hits += int(hit)
            rank = sources.index(expected_source) + 1 if hit else None
            reciprocal_ranks.append(1.0 / rank if rank else 0.0)
            per_query.append({"query": query, "expected": expected_source, "got": sources, "hit": hit})

        summary[name] = {
            "hit_rate_at_3": round(hits / len(QUERY_SET), 4),
            "mrr": round(sum(reciprocal_ranks) / len(QUERY_SET), 4),
            "queries": per_query,
        }
    return summary


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--index", default="data/processed/rag_index.json")
    parser.add_argument("--json-out", default="artifacts/benchmark-results/retrieval-comparison.json")
    args = parser.parse_args()

    index_path = ROOT / args.index
    if not index_path.exists():
        print(f"Index not found at {index_path}. Run: make rag-index")
        return 1

    records = json.loads(index_path.read_text(encoding="utf-8"))
    summary = evaluate(records)

    print(f"{'retriever':<18} {'hit@3':>6} {'MRR':>6}")
    for name, stats in summary.items():
        print(f"{name:<18} {stats['hit_rate_at_3']:>6.0%} {stats['mrr']:>6.2f}")

    report = {
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "index": str(args.index),
        "records": len(records),
        "queries": len(QUERY_SET),
        "summary": {name: {k: v for k, v in stats.items() if k != "queries"} for name, stats in summary.items()},
        "details": summary,
    }
    out_path = ROOT / args.json_out
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"\nReport written to {out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
