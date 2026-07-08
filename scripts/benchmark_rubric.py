#!/usr/bin/env python3
"""Check pedagogical scorecard consistency across topics and grades."""

from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_BASE_URL = os.environ.get("BASE_URL", "http://localhost:8000")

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


def run_rubric_benchmark(base_url: str) -> dict:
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

    return {
        "cases": rows,
        "summary": {
            "cases_run": len(rows),
            "all_dimensions_present": all(row["dimensions_present"] for row in rows),
            "average_score_mean": round(sum(row["average_score"] for row in rows) / len(rows), 2),
        },
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Benchmark pedagogical rubric consistency")
    parser.add_argument("--base-url", default=DEFAULT_BASE_URL)
    parser.add_argument("--output", help="Optional JSON output path")
    args = parser.parse_args()

    try:
        results = run_rubric_benchmark(args.base_url.rstrip("/"))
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
