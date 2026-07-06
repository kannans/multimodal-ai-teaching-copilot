#!/usr/bin/env python3
"""Compare the heuristic rubric scorer against the LLM-as-judge across golden plans.

For each golden lesson plan, both scorers rate the same seven pedagogical
dimensions. The script reports, per dimension, the mean absolute difference
(MAD) and Pearson correlation between the two scorers, plus overall averages.

Requires Ollama running with the configured model (LLM_PROVIDER defaults to
ollama here). Writes artifacts/benchmark-results/judge-agreement.json.

Usage:
  python3 scripts/eval_judge_agreement.py
"""

import argparse
import json
import math
import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "services" / "review-engine"))

# Default to the LLM path; the judge only activates when provider == ollama.
os.environ.setdefault("LLM_PROVIDER", "ollama")

from src.app import score_lesson_plan  # noqa: E402
from src.scoring import llm_judge  # noqa: E402

GOLDENS = ROOT / "libs" / "shared-evals" / "datasets" / "goldens" / "lesson_plans.json"


def _to_plan(reference_plan: dict) -> SimpleNamespace:
    sections = [
        SimpleNamespace(heading=section["heading"], content=section["content"])
        for section in reference_plan.get("sections", [])
    ]
    return SimpleNamespace(title=reference_plan.get("title", "Untitled"), sections=sections)


def _pearson(xs: list[float], ys: list[float]) -> float:
    n = len(xs)
    if n < 2:
        return 0.0
    mean_x = sum(xs) / n
    mean_y = sum(ys) / n
    cov = sum((x - mean_x) * (y - mean_y) for x, y in zip(xs, ys))
    var_x = math.sqrt(sum((x - mean_x) ** 2 for x in xs))
    var_y = math.sqrt(sum((y - mean_y) ** 2 for y in ys))
    if var_x == 0 or var_y == 0:
        return 0.0
    return cov / (var_x * var_y)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--json-out", default="artifacts/benchmark-results/judge-agreement.json")
    args = parser.parse_args()

    if not llm_judge.judge_available():
        print("LLM judge unavailable. Set LLM_PROVIDER=ollama and ensure Ollama is running.")
        return 1

    goldens = json.loads(GOLDENS.read_text(encoding="utf-8"))

    dimensions = llm_judge.DIMENSIONS
    heuristic_by_dim: dict[str, list[float]] = {dim: [] for dim in dimensions}
    llm_by_dim: dict[str, list[float]] = {dim: [] for dim in dimensions}
    per_plan = []

    for golden in goldens:
        plan = _to_plan(golden["reference_plan"])
        heuristic = score_lesson_plan(plan)
        judged = llm_judge.judge_plan(plan)
        if judged is None:
            print(f"  {golden['id']}: LLM judge returned no result (skipped)")
            continue

        llm_scores = judged["scores"]
        for dim in dimensions:
            heuristic_by_dim[dim].append(heuristic[dim])
            llm_by_dim[dim].append(llm_scores[dim])

        per_plan.append({"id": golden["id"], "heuristic": heuristic, "llm": llm_scores})
        print(f"  scored {golden['id']}")

    if not per_plan:
        print("No plans scored. Is Ollama responding within the timeout?")
        return 1

    per_dimension = {}
    all_abs_diffs = []
    for dim in dimensions:
        h = heuristic_by_dim[dim]
        l = llm_by_dim[dim]
        abs_diffs = [abs(a - b) for a, b in zip(h, l)]
        all_abs_diffs.extend(abs_diffs)
        per_dimension[dim] = {
            "heuristic_mean": round(sum(h) / len(h), 2),
            "llm_mean": round(sum(l) / len(l), 2),
            "mean_abs_diff": round(sum(abs_diffs) / len(abs_diffs), 2),
            "pearson_r": round(_pearson(h, l), 3),
        }

    overall_mad = round(sum(all_abs_diffs) / len(all_abs_diffs), 2)

    report = {
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "model": os.environ.get("LLM_MODEL", "llama3.2"),
        "plans_scored": len(per_plan),
        "overall_mean_abs_diff": overall_mad,
        "per_dimension": per_dimension,
        "per_plan": per_plan,
    }

    out_path = ROOT / args.json_out
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(report, indent=2), encoding="utf-8")

    print(f"\n{'dimension':<22}{'heur':>6}{'llm':>6}{'MAD':>6}{'r':>7}")
    for dim, stats in per_dimension.items():
        print(
            f"{dim:<22}{stats['heuristic_mean']:>6}{stats['llm_mean']:>6}"
            f"{stats['mean_abs_diff']:>6}{stats['pearson_r']:>7}"
        )
    print(f"\nOverall mean absolute difference: {overall_mad} (across {len(per_plan)} plans)")
    print(f"Report written to {out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
