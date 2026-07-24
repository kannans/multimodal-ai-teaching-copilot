#!/usr/bin/env python3
"""Aggregate benchmark outputs into baseline JSON and markdown reports."""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ARTIFACTS_DIR = ROOT / "artifacts" / "benchmark-results"


def git_sha() -> str:
    try:
        result = subprocess.run(
            ["git", "rev-parse", "--short", "HEAD"],
            cwd=ROOT,
            capture_output=True,
            text=True,
            check=True,
        )
        return result.stdout.strip()
    except (subprocess.CalledProcessError, FileNotFoundError):
        return "unknown"


def run_script(name: str, base_url: str, output_path: Path, mode: str = "full") -> dict:
    script = ROOT / "scripts" / name
    subprocess.run(
        [
            sys.executable,
            str(script),
            "--base-url",
            base_url,
            "--output",
            str(output_path),
            "--mode",
            mode,
        ],
        check=True,
    )
    return json.loads(output_path.read_text(encoding="utf-8"))


def to_markdown(report: dict) -> str:
    lines = [
        f"# Benchmark Report ({report['label']})",
        "",
        f"- Timestamp (UTC): {report['timestamp']}",
        f"- Git SHA: {report['git_sha']}",
        f"- Base URL: {report['base_url']}",
        f"- Mode: {report.get('mode', 'full')}",
        f"- LLM provider: {report['llm_provider']}",
        f"- LLM model: {report['llm_model']}",
        "",
        "## Latency (ms)",
        "",
        f"- Generate P50: {report['latency']['generate_ms']['p50']}",
        f"- Generate P95: {report['latency']['generate_ms']['p95']}",
        f"- Refine P50: {report['latency']['refine_ms']['p50']}",
        f"- Refine P95: {report['latency']['refine_ms']['p95']}",
        "",
        "## Generation Quality",
        "",
        f"- Cases run: {report['generation']['summary'].get('cases_run', len(report['generation']['cases']))}",
        f"- BLEU mean +/- std: {report['generation']['summary']['bleu_mean']} +/- {report['generation']['summary'].get('bleu_std', 0)}",
        f"- ROUGE-L mean +/- std: {report['generation']['summary']['rouge_l_mean']} +/- {report['generation']['summary'].get('rouge_l_std', 0)}",
        f"- Relevance mean +/- std: {report['generation']['summary']['relevance_mean']} +/- {report['generation']['summary'].get('relevance_std', 0)}",
        "",
        "## Pedagogical Rubric",
        "",
        f"- Cases run: {report['rubric']['summary']['cases_run']}",
        f"- All dimensions present: {report['rubric']['summary']['all_dimensions_present']}",
        f"- Average score mean +/- std: {report['rubric']['summary']['average_score_mean']} +/- {report['rubric']['summary'].get('average_score_std', 0)}",
        "",
    ]
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description="Run full benchmark suite")
    parser.add_argument("--base-url", default="http://localhost:8000")
    parser.add_argument("--label", default="baseline", help="Artifact filename prefix and report label")
    parser.add_argument(
        "--mode",
        choices=["full", "naive"],
        default="full",
        help="'full' uses the standard RAG-grounded path; 'naive' runs the naive-LLM baseline (skip_retrieval=True)",
    )
    args = parser.parse_args()

    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")
    temp_dir = ARTIFACTS_DIR / f".tmp-{stamp}"
    temp_dir.mkdir(parents=True, exist_ok=True)

    latency = run_script("benchmark_latency.py", args.base_url, temp_dir / "latency.json", mode=args.mode)
    generation = run_script("benchmark_generation.py", args.base_url, temp_dir / "generation.json", mode=args.mode)
    rubric = run_script("benchmark_rubric.py", args.base_url, temp_dir / "rubric.json", mode=args.mode)

    report = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "git_sha": git_sha(),
        "base_url": args.base_url,
        "label": args.label,
        "mode": args.mode,
        "llm_provider": os.environ.get("LLM_PROVIDER", "local"),
        "llm_model": os.environ.get("LLM_MODEL", "llama3.2"),
        "latency": latency,
        "generation": generation,
        "rubric": rubric,
    }

    json_path = ARTIFACTS_DIR / f"{args.label}-{stamp}.json"
    md_path = ARTIFACTS_DIR / f"{args.label}-{stamp}.md"
    json_path.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    md_path.write_text(to_markdown(report) + "\n", encoding="utf-8")

    print(f"Wrote {json_path}")
    print(f"Wrote {md_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
