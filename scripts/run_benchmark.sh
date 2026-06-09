#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BASE_URL="${BASE_URL:-http://localhost:8000}"

cd "$ROOT_DIR"

if ! python3 -c "import sacrebleu, rouge_score" 2>/dev/null; then
  echo "Installing evaluation dependencies..."
  python3 -m pip install -q -r requirements-eval.txt
fi

python3 scripts/run_benchmark.py --base-url "$BASE_URL"
