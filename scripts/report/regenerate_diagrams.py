#!/usr/bin/env python3
"""Regenerate static dissertation diagram assets under docs/assets/."""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
REPORT_DIR = ROOT / "scripts" / "report"


def run(script_name: str) -> None:
    script = REPORT_DIR / script_name
    print(f"+ python3 {script.relative_to(ROOT)}")
    subprocess.run([sys.executable, str(script)], cwd=ROOT, check=True)


def main() -> None:
    for name in ("build_figure2_arch.py", "build_figure3.py", "build_figure7.py"):
        run(name)

    sys.path.insert(0, str(REPORT_DIR))
    from build_final_report import FIG_CORPUS_LATENCY, render_corpus_latency_chart

    if render_corpus_latency_chart(FIG_CORPUS_LATENCY):
        print(f"Wrote {FIG_CORPUS_LATENCY}")
    else:
        print("Warning: matplotlib unavailable; skipped figure11-corpus-latency.png")

    print("Diagram assets regenerated.")


if __name__ == "__main__":
    main()
