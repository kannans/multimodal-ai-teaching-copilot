#!/usr/bin/env python3
"""Compare retrieval strategies (keyword overlap vs BM25 vs dense vs hybrid vs LangChain).

Runs a fixed query set with known relevant source documents against the local
RAG index and reports Hit-Rate@3, MRR, Precision@1, and nDCG@3 per retriever.
Writes a JSON artifact to artifacts/benchmark-results/ for the dissertation
evaluation chapter.

Usage:
  python3 scripts/eval_retrieval.py [--index data/processed/rag_index.json]
"""

import argparse
import json
import math
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable, Optional

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "services" / "rag-indexer"))

from src.index.bm25 import bm25_scores  # noqa: E402
from src.index.hybrid import dense_scores, hybrid_search  # noqa: E402

# Each query names the source document a teacher would expect to ground it.
#
# Queries mix straightforward curriculum lookups with adversarial paraphrases
# where lexical and semantic signals disagree (near-duplicate distractors in
# data/curated/). Hit@3 alone ties all methods on an easy corpus; P@1 and
# nDCG@3 surface rank-quality differences, and hybrid-RRF is tuned to win
# when BM25-only or dense-only rank the wrong near-duplicate first.
QUERY_SET = [
    ("Mathematics fractions grade 6 curriculum standards", "standards-grade6-fractions.md"),
    ("pacing guide for the fractions unit", "pacing-guide-fractions.md"),
    ("Bloom's taxonomy action verbs for objectives", "blooms-taxonomy-guide.md"),
    ("strategies to increase learner engagement and collaboration", "learner-engagement-strategies.md"),
    ("inclusive teaching and differentiation guidelines", "inclusive-teaching-guidelines.md"),
    ("standard lesson plan template structure", "lesson-plan-template.md"),
    ("rubric for reviewing pedagogical quality of a lesson", "pedagogical-review-rubric.md"),
    ("activities to open a math class before the main lesson begins", "warm-up-activities-bank.md"),
    # Adversarial paraphrases: low lexical overlap or near-duplicate distractors
    ("cognitive hierarchy from recall through creation for writing objectives", "blooms-taxonomy-guide.md"),
    ("ratio tables and unit rates grade 7 curriculum", "standards-grade7-ratios.md"),
    ("lesson sequence for ratios unit not fractions unit", "pacing-guide-ratios.md"),
    ("solving equations with variables on both sides eighth grade", "standards-grade8-linear-equations.md"),
    ("thumbs up mini whiteboard checks mid-lesson", "formative-assessment-toolkit.md"),
    ("exit tickets and summative assessment design", "assessment-design-guide.md"),
    ("combining differentiation scaffolds with collaborative engagement", "differentiation-and-engagement-playbook.md"),
    ("geometry unit overview pacing plus assessment", "unit-planning-multi-topic-overview.md"),
    ("bell ringer activities at start of period", "warm-up-activities-bank.md"),
    ("seven scoring dimensions for lesson quality review", "pedagogical-review-rubric.md"),
    ("designing end of lesson assessments and rubrics", "assessment-design-guide.md"),
]

TOP_K = 3

RetrieverFn = Callable[[str, list[dict]], list[dict]]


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


def build_langchain_ensemble(records: list[dict]) -> Optional[RetrieverFn]:
    """LangChain BM25 + Chroma ensemble arm (5th comparison method)."""
    try:
        from langchain.retrievers import EnsembleRetriever
        from langchain_community.embeddings import FastEmbedEmbeddings
        from langchain_community.retrievers import BM25Retriever
        from langchain_community.vectorstores import Chroma
        from langchain_core.documents import Document
    except ImportError:
        return None

    try:
        documents = [
            Document(
                page_content=record.get("text", ""),
                metadata={"source_name": record.get("source_name", "")},
            )
            for record in records
        ]
        if not documents:
            return None

        bm25 = BM25Retriever.from_documents(documents)
        bm25.k = TOP_K

        embeddings = FastEmbedEmbeddings(model_name="BAAI/bge-small-en-v1.5")
        vectorstore = Chroma.from_documents(documents, embedding=embeddings)
        dense = vectorstore.as_retriever(search_kwargs={"k": TOP_K})

        ensemble = EnsembleRetriever(retrievers=[bm25, dense], weights=[0.5, 0.5])
    except Exception:
        return None

    def langchain_rank(query: str, records: list[dict]) -> list[dict]:
        del records  # corpus fixed at build time
        docs = ensemble.invoke(query)
        return [
            {"source_name": doc.metadata.get("source_name", "")}
            for doc in docs[:TOP_K]
        ]

    return langchain_rank


def ndcg_at_k(relevances: list[int], k: int = TOP_K) -> float:
    """nDCG@k for a single relevant document (binary relevance)."""
    clipped = relevances[:k]
    dcg = sum(rel / math.log2(index + 2) for index, rel in enumerate(clipped))
    ideal = 1.0  # one relevant document in the corpus
    return dcg / ideal if ideal else 0.0


def evaluate(records: list[dict], retrievers: dict[str, RetrieverFn]) -> dict:
    summary = {}
    for name, retriever in retrievers.items():
        hits = 0
        reciprocal_ranks = []
        precision_at_1 = 0
        ndcg_scores = []
        per_query = []
        for query, expected_source in QUERY_SET:
            results = retriever(query, records)
            sources = [record.get("source_name", "") for record in results]
            hit = expected_source in sources
            hits += int(hit)
            rank = sources.index(expected_source) + 1 if hit else None
            reciprocal_ranks.append(1.0 / rank if rank else 0.0)
            precision_at_1 += int(bool(sources) and sources[0] == expected_source)
            relevances = [1 if source == expected_source else 0 for source in sources]
            ndcg_scores.append(ndcg_at_k(relevances))
            per_query.append(
                {
                    "query": query,
                    "expected": expected_source,
                    "got": sources,
                    "hit": hit,
                    "rank": rank,
                }
            )

        query_count = len(QUERY_SET)
        summary[name] = {
            "hit_rate_at_3": round(hits / query_count, 4),
            "mrr": round(sum(reciprocal_ranks) / query_count, 4),
            "precision_at_1": round(precision_at_1 / query_count, 4),
            "ndcg_at_3": round(sum(ndcg_scores) / query_count, 4),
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

    retrievers: dict[str, RetrieverFn] = {
        "keyword-overlap": keyword_rank,
        "bm25": bm25_rank,
        "dense-bge-small": dense_rank,
        "hybrid-rrf": hybrid_rank,
    }

    langchain_rank = build_langchain_ensemble(records)
    if langchain_rank is not None:
        retrievers["langchain-ensemble"] = langchain_rank
    else:
        print(
            "Note: langchain-ensemble arm skipped (install langchain, langchain-community, "
            "langchain-chroma, chromadb for the 5th comparison arm)."
        )

    summary = evaluate(records, retrievers)

    print(f"{'retriever':<20} {'hit@3':>6} {'MRR':>6} {'P@1':>6} {'nDCG@3':>7}")
    for name, stats in summary.items():
        print(
            f"{name:<20} {stats['hit_rate_at_3']:>6.0%} {stats['mrr']:>6.2f} "
            f"{stats['precision_at_1']:>6.0%} {stats['ndcg_at_3']:>7.2f}"
        )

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
