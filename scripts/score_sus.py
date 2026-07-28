#!/usr/bin/env python3
"""Compute SUS scores from participant response CSV files."""

from __future__ import annotations

import argparse
import csv
import statistics
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "libs" / "shared-evals"))

from metrics.sus import score_sus  # noqa: E402


def read_participant_responses(path: Path) -> list[list[int]]:
    participants: list[list[int]] = []
    with path.open(encoding="utf-8") as stream:
        reader = csv.DictReader(stream)
        for row in reader:
            responses = [int(row[f"q{i}"]) for i in range(1, 11)]
            participants.append(responses)
    return participants


def main() -> int:
    parser = argparse.ArgumentParser(description="Score SUS responses from CSV")
    parser.add_argument("csv_path", type=Path, help="CSV with q1..q10 columns (1-5 scale)")
    args = parser.parse_args()

    participants = read_participant_responses(args.csv_path)
    if not participants:
        print("No participant rows found.", file=sys.stderr)
        return 1

    scores = [score_sus(responses) for responses in participants]
    average = sum(scores) / len(scores)
    print(f"Participants: {len(participants)}")
    for index, value in enumerate(scores, start=1):
        print(f"Participant {index}: {value:.2f}")
    print(f"Average SUS: {average:.2f}")
    if len(scores) > 1:
        print(f"Std dev SUS:  {statistics.stdev(scores):.2f}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
