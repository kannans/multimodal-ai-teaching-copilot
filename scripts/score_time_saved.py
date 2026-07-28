#!/usr/bin/env python3
"""Aggregate time-saved pilot results from participant response CSV files."""

from __future__ import annotations

import argparse
import csv
import statistics
import sys
from pathlib import Path


def read_rows(path: Path) -> list[dict[str, str]]:
    with path.open(encoding="utf-8") as stream:
        return list(csv.DictReader(stream))


def main() -> int:
    parser = argparse.ArgumentParser(description="Aggregate time-saved responses from CSV")
    parser.add_argument(
        "csv_path", type=Path, help="CSV with participant_id, manual_min, assisted_min columns"
    )
    args = parser.parse_args()

    rows = read_rows(args.csv_path)
    if not rows:
        print("No participant rows found.", file=sys.stderr)
        return 1

    manual = [float(row["manual_min"]) for row in rows]
    assisted = [float(row["assisted_min"]) for row in rows]
    reductions = [
        0.0 if m == 0 else (m - a) / m * 100.0 for m, a in zip(manual, assisted)
    ]

    print(f"Participants: {len(rows)}")
    for row, red in zip(rows, reductions):
        print(
            f"  {row['participant_id']}: manual={row['manual_min']}min "
            f"assisted={row['assisted_min']}min reduction={red:.1f}%"
        )

    print(f"\nManual mean:   {statistics.mean(manual):.2f} min")
    print(f"Assisted mean: {statistics.mean(assisted):.2f} min")
    print(f"Reduction mean: {statistics.mean(reductions):.1f}%")
    if len(reductions) > 1:
        print(f"Reduction std:  {statistics.stdev(reductions):.1f}%")
    print(f"Reduction median: {statistics.median(reductions):.1f}%")
    print(f"Reduction range: {min(reductions):.1f}% - {max(reductions):.1f}%")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
