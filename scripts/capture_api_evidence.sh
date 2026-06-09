#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BASE_URL="${BASE_URL:-http://localhost:8000}"
OUT_DIR="${OUT_DIR:-$ROOT_DIR/artifacts/benchmark-results/api-evidence}"
STAMP="$(date -u +"%Y%m%d-%H%M%S")"

mkdir -p "$OUT_DIR"

capture() {
  local name="$1"
  local method="$2"
  local path="$3"
  local body="${4:-}"
  local file="$OUT_DIR/${STAMP}-${name}.json"

  if [[ "$method" == "GET" ]]; then
    curl -sS "$BASE_URL$path" | jq '.' > "$file"
  else
    curl -sS -X POST "$BASE_URL$path" \
      -H 'Content-Type: application/json' \
      -d "$body" | jq '.' > "$file"
  fi
  echo "Wrote $file"
}

capture health GET /health
capture preprocess POST /v1/workflow/preprocess '{"input_mode":"text","text_input":"Math Fractions Grade 6","constraints":["Duration 45 minutes"]}'
capture generate POST /v1/lesson-plans/generate '{"subject":"Mathematics","grade_level":"6","topic":"Fractions","duration_minutes":45,"learning_objectives":["Understand fractions","Solve simple fraction problems"],"language":"en"}'

GENERATED_PLAN="$OUT_DIR/${STAMP}-generate.json"
LESSON_PLAN="$(jq '.lesson_plan' "$GENERATED_PLAN")"

capture review POST /v1/lesson-plans/review "$(jq -n --argjson plan "$LESSON_PLAN" '{lesson_plan:$plan}')"

capture refine POST /v1/lesson-plans/refine "$(jq -n --argjson plan "$LESSON_PLAN" --arg input "Add one peer-learning activity" '{lesson_plan:$plan, refinement_input:$input}')"
capture voice POST /v1/voice/transcribe '{"session_id":"evidence-session","language":"en","transcript":"Please include a recap activity"}'
capture resources POST /v1/teaching-resources/generate "$(jq -n --argjson plan "$LESSON_PLAN" '{lesson_plan:$plan, resource_types:["quiz","activity","worksheet"]}')"

CONV_ID="$(jq -r '.conversation_id // empty' "$OUT_DIR/${STAMP}-refine.json")"
if [[ -n "$CONV_ID" ]]; then
  capture conversation GET "/v1/conversations/$CONV_ID"
fi

echo "API evidence capture complete in $OUT_DIR"
