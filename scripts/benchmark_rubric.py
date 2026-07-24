#!/usr/bin/env python3
"""Check pedagogical scorecard consistency across topics and grades."""

from __future__ import annotations

import argparse
import json
import os
import statistics
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_BASE_URL = os.environ.get("BASE_URL", "http://localhost:8000")


def _stdev(values: list[float]) -> float:
    """Sample standard deviation, 0.0 for fewer than 2 samples."""
    return round(statistics.stdev(values), 4) if len(values) > 1 else 0.0

RUBRIC_CASES = [
    ("Mathematics", "6", "Fractions"),
    ("Science", "7", "Photosynthesis"),
    ("English", "8", "Persuasive Writing"),
    ("History", "9", "Industrial Revolution"),
    ("Mathematics", "5", "Decimals"),
    ("Geography", "6", "Climate Zones"),
    ("Biology", "8", "Cell Structure"),
    ("Physics", "9", "Motion and Forces"),
    ("Civics", "7", "Democracy"),
    ("Art", "6", "Color Theory"),
    # Scaled from 10 to 20 cases (final-submission-plan.md Phase A3) so summary
    # statistics are reported with a less trivially small sample.
    ("Mathematics", "7", "Ratios and Proportions"),
    ("Science", "6", "States of Matter"),
    ("English", "7", "Narrative Writing"),
    ("History", "8", "The Renaissance"),
    ("Mathematics", "8", "Linear Equations"),
    ("Geography", "8", "Plate Tectonics"),
    ("Biology", "9", "Genetics Basics"),
    ("Chemistry", "10", "Periodic Table Trends"),
    ("Civics", "9", "Constitutional Rights"),
    ("Music", "6", "Rhythm and Notation"),
]

DIMENSIONS = [
    "objective_clarity",
    "curriculum_alignment",
    "blooms_taxonomy",
    "learner_engagement",
    "assessment_readiness",
    "inclusiveness",
    "sequencing",
]


def post_json(url: str, payload: dict) -> dict:
    request = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=120) as response:
        return json.loads(response.read().decode("utf-8"))


def run_rubric_benchmark(base_url: str, mode: str = "full") -> dict:
    rows = []
    for subject, grade, topic in RUBRIC_CASES:
        payload = {
            "subject": subject,
            "grade_level": grade,
            "topic": topic,
            "duration_minutes": 45,
            "learning_objectives": [f"Understand {topic.lower()}", f"Apply {topic.lower()} concepts"],
            "language": "en",
        }
        if mode == "naive":
            payload["skip_retrieval"] = True
        generated = post_json(f"{base_url}/v1/lesson-plans/generate", payload)
        reviewed = post_json(
            f"{base_url}/v1/lesson-plans/review",
            {"lesson_plan": generated["lesson_plan"], "include_llm_judge": False},
        )
        scorecard = reviewed.get("pedagogical_scorecard", {})
        row = {
            "subject": subject,
            "grade_level": grade,
            "topic": topic,
            "dimensions_present": all(dim in scorecard for dim in DIMENSIONS),
            "scorecard": scorecard,
            "average_score": round(sum(scorecard.values()) / max(len(scorecard), 1), 2),
        }
        rows.append(row)

    average_scores = [row["average_score"] for row in rows]
    return {
        "mode": mode,
        "cases": rows,
        "summary": {
            "cases_run": len(rows),
            "all_dimensions_present": all(row["dimensions_present"] for row in rows),
            "average_score_mean": round(sum(average_scores) / len(average_scores), 2),
            "average_score_std": _stdev(average_scores),
        },
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Benchmark pedagogical rubric consistency")
    parser.add_argument("--base-url", default=DEFAULT_BASE_URL)
    parser.add_argument(
        "--mode",
        choices=["full", "naive"],
        default="full",
        help="'full' uses the standard RAG-grounded path; 'naive' sets skip_retrieval=True for a naive-LLM baseline",
    )
    parser.add_argument("--output", help="Optional JSON output path")
    args = parser.parse_args()

    try:
        results = run_rubric_benchmark(args.base_url.rstrip("/"), mode=args.mode)
    except urllib.error.URLError as exc:
        print(f"Rubric benchmark failed: {exc}", file=sys.stderr)
        return 1

    payload = json.dumps(results, indent=2)
    print(payload)
    if args.output:
        Path(args.output).write_text(payload + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
