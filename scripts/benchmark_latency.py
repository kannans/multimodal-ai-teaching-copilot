#!/usr/bin/env python3
"""Measure P50/P95 latency for gateway endpoints."""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "libs" / "shared-evals"))

from metrics.latency import percentile_latency  # noqa: E402

DEFAULT_BASE_URL = os.environ.get("BASE_URL", "http://localhost:8000")
SAMPLE_PAYLOAD = {
    "subject": "Mathematics",
    "grade_level": "6",
    "topic": "Fractions",
    "duration_minutes": 45,
    "learning_objectives": ["Understand fractions", "Solve simple fraction problems"],
    "language": "en",
}


def post_json(url: str, payload: dict) -> tuple[float, dict]:
    started = time.perf_counter()
    request = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=120) as response:
        body = json.loads(response.read().decode("utf-8"))
    elapsed_ms = (time.perf_counter() - started) * 1000
    return elapsed_ms, body


def run_latency(base_url: str, iterations: int, mode: str = "full") -> dict:
    generate_samples: list[float] = []
    refine_samples: list[float] = []
    last_plan = None

    payload = dict(SAMPLE_PAYLOAD)
    if mode == "naive":
        payload["skip_retrieval"] = True

    for _ in range(iterations):
        elapsed, body = post_json(f"{base_url}/v1/lesson-plans/generate", payload)
        generate_samples.append(elapsed)
        last_plan = body.get("lesson_plan")

    if last_plan:
        refine_payload = {
            "lesson_plan": last_plan,
            "refinement_input": "Add one collaborative activity",
        }
        for _ in range(min(iterations, 10)):
            elapsed, _ = post_json(f"{base_url}/v1/lesson-plans/refine", refine_payload)
            refine_samples.append(elapsed)

    return {
        "generate_ms": {
            "samples": len(generate_samples),
            "p50": round(percentile_latency(generate_samples, 0.50), 2),
            "p95": round(percentile_latency(generate_samples, 0.95), 2),
            "mean": round(sum(generate_samples) / len(generate_samples), 2),
        },
        "refine_ms": {
            "samples": len(refine_samples),
            "p50": round(percentile_latency(refine_samples, 0.50), 2),
            "p95": round(percentile_latency(refine_samples, 0.95), 2),
            "mean": round(sum(refine_samples) / max(len(refine_samples), 1), 2),
        },
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Benchmark gateway latency")
    parser.add_argument("--base-url", default=DEFAULT_BASE_URL)
    parser.add_argument("--iterations", type=int, default=20)
    parser.add_argument(
        "--mode",
        choices=["full", "naive"],
        default="full",
        help="'full' uses the standard RAG-grounded path; 'naive' sets skip_retrieval=True for a naive-LLM baseline",
    )
    parser.add_argument("--output", help="Optional JSON output path")
    args = parser.parse_args()

    try:
        results = run_latency(args.base_url.rstrip("/"), args.iterations, mode=args.mode)
    except urllib.error.URLError as exc:
        print(f"Latency benchmark failed: {exc}", file=sys.stderr)
        return 1

    payload = json.dumps(results, indent=2)
    print(payload)
    if args.output:
        Path(args.output).write_text(payload + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
