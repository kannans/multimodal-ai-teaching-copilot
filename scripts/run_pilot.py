#!/usr/bin/env python3
"""Interactive collector for the human pilot (SUS + time-saved).

Run this once per real participant. It records honest, participant-entered
data only — it never invents or estimates responses. Each run appends one
row to:

  artifacts/benchmark-results/sus-responses.csv
  artifacts/benchmark-results/time-saved-responses.csv

After collecting 3+ participants, score with:

  python3 scripts/score_sus.py artifacts/benchmark-results/sus-responses.csv
  python3 scripts/score_time_saved.py artifacts/benchmark-results/time-saved-responses.csv

Then copy the printed mean/std into SUS_RESULT / TIME_SAVED in
scripts/report/build_final_report.py and rebuild the report.
"""

from __future__ import annotations

import csv
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RESULTS_DIR = ROOT / "artifacts" / "benchmark-results"
SUS_CSV = RESULTS_DIR / "sus-responses.csv"
TIME_CSV = RESULTS_DIR / "time-saved-responses.csv"

SUS_QUESTIONS = [
    "I think that I would like to use this system frequently.",
    "I found the system unnecessarily complex.",
    "I thought the system was easy to use.",
    "I think that I would need the support of a technical person to use this system.",
    "I found the various functions in this system were well integrated.",
    "I thought there was too much inconsistency in this system.",
    "I would imagine that most people would learn to use this system very quickly.",
    "I found the system very cumbersome to use.",
    "I felt very confident using the system.",
    "I needed to learn a lot of things before I could get going with this system.",
]


def ask_int(prompt: str, lo: int, hi: int) -> int:
    while True:
        raw = input(f"{prompt} [{lo}-{hi}]: ").strip()
        if raw.isdigit() and lo <= int(raw) <= hi:
            return int(raw)
        print(f"  Enter a whole number between {lo} and {hi}.")


def ask_float(prompt: str) -> float:
    while True:
        raw = input(f"{prompt} (minutes): ").strip()
        try:
            value = float(raw)
            if value >= 0:
                return value
        except ValueError:
            pass
        print("  Enter a non-negative number of minutes.")


def wait_for_enter(prompt: str) -> float:
    input(prompt)
    return time.monotonic()


def run_timed_arm(label: str) -> float:
    print(f"\n--- {label} timing ---")
    use_stopwatch = input(
        "Time this arm live with a stopwatch now? [y = live timer / n = enter minutes manually]: "
    ).strip().lower()
    if use_stopwatch == "y":
        start = wait_for_enter("Press Enter to START the timer when you begin the task...")
        wait_for_enter("Press Enter to STOP the timer once the draft plan is ready for classroom use...")
        elapsed_min = (time.monotonic() - start) / 60.0
        print(f"  Elapsed: {elapsed_min:.2f} minutes")
        return elapsed_min
    return ask_float(f"Enter total {label.lower()} time")


def collect_sus(participant_id: str) -> list[int]:
    print("\n=== System Usability Scale (answer honestly, 1=Strongly disagree, 5=Strongly agree) ===")
    responses = []
    for idx, question in enumerate(SUS_QUESTIONS, start=1):
        value = ask_int(f"Q{idx}. {question}", 1, 5)
        responses.append(value)
    return responses


def append_row(path: Path, header: list[str], row: list) -> None:
    exists = path.exists()
    with path.open("a", newline="", encoding="utf-8") as stream:
        writer = csv.writer(stream)
        if not exists:
            writer.writerow(header)
        writer.writerow(row)


def main() -> int:
    print("Real human pilot — Chalk Copilot")
    print("This records only what the participant actually reports. No numbers are invented.\n")

    participant_id = input("Participant ID (anonymous, e.g. P001): ").strip()
    if not participant_id:
        print("Participant ID is required.", file=sys.stderr)
        return 1
    role = input("Participant role/background (e.g. 'teacher', 'CS postgrad, no teaching exp'): ").strip()

    do_time = input("\nRun the time-saved task (manual vs assisted)? [y/n]: ").strip().lower() == "y"
    if do_time:
        print(
            "\nTask: Create a 45-minute Grade 6 Mathematics lesson on Fractions covering:\n"
            "  1. Understand fractions as parts of a whole\n"
            "  2. Compare and order simple fractions\n"
            "(see docs/dissertation/time-saved-protocol.md for full protocol)"
        )
        manual_min = run_timed_arm("Manual arm (blank doc, no copilot)")
        assisted_min = run_timed_arm("AI-assisted arm (teacher dashboard, generate+review+refine)")
        reduction_pct = (
            0.0 if manual_min == 0 else (manual_min - assisted_min) / manual_min * 100.0
        )
        append_row(
            TIME_CSV,
            ["participant_id", "role", "manual_min", "assisted_min", "reduction_pct"],
            [participant_id, role, f"{manual_min:.2f}", f"{assisted_min:.2f}", f"{reduction_pct:.2f}"],
        )
        print(f"\nSaved time-saved row to {TIME_CSV.relative_to(ROOT)}")

    do_sus = input("\nAnswer the SUS questionnaire now? [y/n]: ").strip().lower() == "y"
    if do_sus:
        responses = collect_sus(participant_id)
        append_row(
            SUS_CSV,
            ["participant_id", "role", "q1", "q2", "q3", "q4", "q5", "q6", "q7", "q8", "q9", "q10"],
            [participant_id, role, *responses],
        )
        print(f"Saved SUS row to {SUS_CSV.relative_to(ROOT)}")

    print("\nDone. Run scoring scripts once you have 3+ participants:")
    print(f"  python3 scripts/score_sus.py {SUS_CSV.relative_to(ROOT)}")
    print(f"  python3 scripts/score_time_saved.py {TIME_CSV.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
