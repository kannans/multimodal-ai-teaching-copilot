#!/usr/bin/env python3
"""Evaluate speech-to-text quality (WER) against reference transcripts.

Place evaluation pairs in data/eval/stt/:
  sample-01.wav (or .webm/.mp3/.m4a/.ogg)
  sample-01.txt (reference transcript)

Usage:
  python3 scripts/eval_stt_wer.py [--audio-dir data/eval/stt] [--json-out artifacts/benchmark-results/stt-wer.json]

Requires faster-whisper (pip install faster-whisper). Uses WHISPER_MODEL env
(default: base), matching the voice-runtime service configuration.
"""

import argparse
import json
import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "libs" / "shared-evals"))
sys.path.insert(0, str(ROOT / "services" / "voice-runtime"))

from metrics.wer import word_error_rate  # noqa: E402
from src.stt.engine import transcribe_audio  # noqa: E402

AUDIO_SUFFIXES = {".wav", ".webm", ".mp3", ".m4a", ".ogg", ".flac"}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--audio-dir", default="data/eval/stt")
    parser.add_argument("--json-out", default="artifacts/benchmark-results/stt-wer.json")
    args = parser.parse_args()

    audio_dir = ROOT / args.audio_dir
    if not audio_dir.exists():
        print(f"No evaluation directory at {audio_dir}.")
        print("Record samples and add matching .txt reference transcripts, then re-run.")
        return 1

    pairs = []
    for audio_path in sorted(audio_dir.iterdir()):
        if audio_path.suffix.lower() not in AUDIO_SUFFIXES:
            continue
        reference_path = audio_path.with_suffix(".txt")
        if reference_path.exists():
            pairs.append((audio_path, reference_path))

    if not pairs:
        print(f"No (audio, .txt) pairs found in {audio_dir}.")
        return 1

    results = []
    for audio_path, reference_path in pairs:
        reference = reference_path.read_text(encoding="utf-8").strip()
        started = time.perf_counter()
        transcription = transcribe_audio(audio_path.read_bytes())
        latency_ms = round((time.perf_counter() - started) * 1000, 1)
        wer = round(word_error_rate(reference, transcription["text"]), 4)
        results.append(
            {
                "audio": audio_path.name,
                "reference": reference,
                "hypothesis": transcription["text"],
                "language": transcription["language"],
                "audio_seconds": transcription["duration_seconds"],
                "latency_ms": latency_ms,
                "wer": wer,
            }
        )
        print(f"{audio_path.name}: WER={wer:.2%} latency={latency_ms}ms")

    mean_wer = round(sum(item["wer"] for item in results) / len(results), 4)
    report = {
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "model": os.environ.get("WHISPER_MODEL", "base"),
        "samples": len(results),
        "mean_wer": mean_wer,
        "results": results,
    }

    out_path = ROOT / args.json_out
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"\nMean WER over {len(results)} samples: {mean_wer:.2%}")
    print(f"Report written to {out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
