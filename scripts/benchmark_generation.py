#!/usr/bin/env python3
"""Benchmark generation quality against golden lesson plans."""

from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "libs" / "shared-evals"))

from metrics.bleu import score_bleu  # noqa: E402
from metrics.rouge import score_rouge_l  # noqa: E402

DEFAULT_BASE_URL = os.environ.get("BASE_URL", "http://localhost:8000")
GOLDENS_PATH = ROOT / "libs" / "shared-evals" / "datasets" / "goldens" / "lesson_plans.json"


def flatten_plan(plan: dict) -> str:
    parts = [plan.get("title", "")]
    for section in plan.get("sections", []):
        parts.append(section.get("heading", ""))
        parts.append(section.get("content", ""))
    return " ".join(part for part in parts if part)


def relevance_score(request: dict, generated_text: str) -> float:
    keywords = [
        request["topic"].lower(),
        request["subject"].lower(),
        f"grade {request['grade_level']}".lower(),
    ]
    keywords.extend(objective.lower() for objective in request.get("learning_objectives", []))
    hits = sum(1 for keyword in keywords if keyword and keyword in generated_text.lower())
    return round(hits / max(len(keywords), 1), 3)


def post_generate(base_url: str, request: dict) -> dict:
    payload = json.dumps(request).encode("utf-8")
    req = urllib.request.Request(
        f"{base_url}/v1/lesson-plans/generate",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=120) as response:
        return json.loads(response.read().decode("utf-8"))


def run_generation_benchmark(base_url: str) -> dict:
    goldens = json.loads(GOLDENS_PATH.read_text(encoding="utf-8"))
    rows = []
    bleu_scores = []
    rouge_scores = []
    relevance_scores = []

    for golden in goldens:
        request = golden["request"]
        reference_text = flatten_plan(golden["reference_plan"])
        generated = post_generate(base_url, request)
        generated_text = flatten_plan(generated.get("lesson_plan", {}))
        bleu = score_bleu(reference_text, generated_text)
        rouge = score_rouge_l(reference_text, generated_text)
        relevance = relevance_score(request, generated_text)
        bleu_scores.append(bleu)
        rouge_scores.append(rouge)
        relevance_scores.append(relevance)
        rows.append(
            {
                "id": golden["id"],
                "topic": request["topic"],
                "grade_level": request["grade_level"],
                "bleu": round(bleu, 4),
                "rouge_l": round(rouge, 4),
                "relevance": relevance,
            }
        )

    return {
        "cases": rows,
        "summary": {
            "bleu_mean": round(sum(bleu_scores) / len(bleu_scores), 4),
            "rouge_l_mean": round(sum(rouge_scores) / len(rouge_scores), 4),
            "relevance_mean": round(sum(relevance_scores) / len(relevance_scores), 4),
        },
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Benchmark generation quality")
    parser.add_argument("--base-url", default=DEFAULT_BASE_URL)
    parser.add_argument("--output", help="Optional JSON output path")
    args = parser.parse_args()

    try:
        results = run_generation_benchmark(args.base_url.rstrip("/"))
    except urllib.error.URLError as exc:
        print(f"Generation benchmark failed: {exc}", file=sys.stderr)
        return 1

    payload = json.dumps(results, indent=2)
    print(payload)
    if args.output:
        Path(args.output).write_text(payload + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
