#!/usr/bin/env python3
"""Compare linear-scan vs Chroma dense query latency at synthetic corpus sizes.

Builds synthetic chunk corpora of 50 / 200 / 1000 records, times dense retrieval
for both backends, and writes artifacts/benchmark-results/vector-scale-benchmark.json
for the Reports dashboard / scalability chapter.

Usage:
  python3 scripts/benchmark_vector_scale.py
  python3 scripts/benchmark_vector_scale.py --sizes 50,200 --queries 5
"""

from __future__ import annotations

import argparse
import json
import os
import statistics
import sys
import tempfile
import time
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "services" / "rag-indexer"))

from src.index.dense_backend import (  # noqa: E402
    chroma_dense_scores,
    linear_dense_scores,
    persist_chroma,
)
from src.index.embed import embed_text, embed_texts, embedding_available  # noqa: E402

DEFAULT_SIZES = (50, 200, 1000)
QUERIES = [
    "grade 6 fractions curriculum standards comparing fractions",
    "inclusive teaching differentiation scaffolding mixed ability",
    "formative assessment exit ticket checkpoints",
    "pacing guide unit planning multi topic overview",
    "bloom taxonomy higher order thinking verbs",
]


def _synthetic_records(n: int) -> list[dict]:
    topics = [
        "fractions",
        "ratios",
        "photosynthesis",
        "cell division",
        "grammar clauses",
        "civil war",
        "algebraic expressions",
        "water cycle",
    ]
    records = []
    for i in range(n):
        topic = topics[i % len(topics)]
        text = (
            f"Synthetic curriculum chunk {i} about {topic} for grade "
            f"{(i % 7) + 3}. Includes standards language, pacing notes, "
            f"and pedagogical guidance for classroom practice number {i}."
        )
        records.append(
            {
                "id": f"synth-{i:04d}",
                "source": "synthetic",
                "source_name": f"synthetic-{topic}.md",
                "chunk_index": i,
                "text": text,
            }
        )
    return records


def _timed_ms(fn, repeats: int) -> list[float]:
    samples = []
    for _ in range(repeats):
        start = time.perf_counter()
        fn()
        samples.append((time.perf_counter() - start) * 1000.0)
    return samples


def _summarize(samples: list[float]) -> dict:
    ordered = sorted(samples)
    p95_idx = min(len(ordered) - 1, max(0, int(round(0.95 * (len(ordered) - 1)))))
    return {
        "n": len(samples),
        "mean_ms": round(statistics.fmean(samples), 3),
        "p50_ms": round(statistics.median(samples), 3),
        "p95_ms": round(ordered[p95_idx], 3),
        "std_ms": round(statistics.pstdev(samples), 3) if len(samples) > 1 else 0.0,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sizes", default="50,200,1000", help="Comma-separated corpus sizes")
    parser.add_argument("--queries", type=int, default=len(QUERIES), help="Queries per size")
    parser.add_argument("--repeats", type=int, default=3, help="Timed repeats per query")
    parser.add_argument(
        "--json-out",
        default="artifacts/benchmark-results/vector-scale-benchmark.json",
    )
    args = parser.parse_args()

    if not embedding_available():
        print("fastembed required for vector scale benchmark")
        return 1

    sizes = [int(part.strip()) for part in args.sizes.split(",") if part.strip()]
    query_set = QUERIES[: max(1, args.queries)]
    results = []

    for size in sizes:
        print(f"\n=== corpus size {size} ===", flush=True)
        records = _synthetic_records(size)
        print("  embedding records...", flush=True)
        vectors = embed_texts([record["text"] for record in records])
        for record, vector in zip(records, vectors):
            if vector is not None:
                record["embedding"] = vector

        with tempfile.TemporaryDirectory(prefix=f"chroma-scale-{size}-") as tmp:
            chroma_path = str(Path(tmp) / "chroma")
            print("  persisting chroma...", flush=True)
            persist_chroma(records, path=chroma_path)

            # Point chroma backend at this temp store for queries.
            os.environ["RAG_CHROMA_PATH"] = chroma_path
            os.environ["RAG_CHROMA_COLLECTION"] = "copilot-rag"

            linear_samples: list[float] = []
            chroma_samples: list[float] = []

            # Warm embedder / chroma once outside timed loop.
            _ = embed_text(query_set[0])
            _ = chroma_dense_scores(query_set[0], records)

            for query in query_set:
                linear_samples.extend(
                    _timed_ms(
                        lambda q=query: linear_dense_scores(q, records, embed_text),
                        args.repeats,
                    )
                )
                chroma_samples.extend(
                    _timed_ms(
                        lambda q=query: chroma_dense_scores(q, records),
                        args.repeats,
                    )
                )

            entry = {
                "corpus_size": size,
                "queries": len(query_set),
                "repeats_per_query": args.repeats,
                "linear_scan": _summarize(linear_samples),
                "chroma": _summarize(chroma_samples),
            }
            results.append(entry)
            print(
                f"  linear p50={entry['linear_scan']['p50_ms']}ms  "
                f"chroma p50={entry['chroma']['p50_ms']}ms",
                flush=True,
            )

    report = {
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "embedding_model": "BAAI/bge-small-en-v1.5",
        "sizes": sizes,
        "results": results,
        "notes": (
            "Synthetic corpus. Linear path scores every JSON embedding in-process; "
            "Chroma path uses a persisted LangChain Chroma collection. Absolute times "
            "depend on machine/load; the curve vs corpus size is the evidence."
        ),
    }

    out_path = ROOT / args.json_out
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(f"\nWrote {out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
