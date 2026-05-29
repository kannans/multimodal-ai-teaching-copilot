#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8080}"

printf '\n[1/3] Generate lesson plan...\n'
GENERATE_PAYLOAD='{
  "subject": "Mathematics",
  "grade_level": "6",
  "topic": "Fractions",
  "duration_minutes": 45,
  "learning_objectives": ["Understand fractions", "Solve simple fraction problems"],
  "language": "en"
}'

GENERATE_RESPONSE=$(curl -sS -X POST "$BASE_URL/v1/lesson-plans/generate" \
  -H 'Content-Type: application/json' \
  -d "$GENERATE_PAYLOAD")

echo "$GENERATE_RESPONSE" | jq '.lesson_plan.title, .pedagogical_scorecard' >/dev/null

LESSON_PLAN=$(echo "$GENERATE_RESPONSE" | jq '.lesson_plan')

printf '[2/3] Refine lesson plan...\n'
REFINE_RESPONSE=$(jq -n \
  --argjson lesson "$LESSON_PLAN" \
  --arg refine "Add one peer-learning activity" \
  '{lesson_plan: $lesson, refinement_input: $refine}' | \
  curl -sS -X POST "$BASE_URL/v1/lesson-plans/refine" \
    -H 'Content-Type: application/json' \
    -d @-)

echo "$REFINE_RESPONSE" | jq '.lesson_plan.sections[-1].heading, .pedagogical_scorecard' >/dev/null

printf '[3/3] Voice transcription...\n'
VOICE_RESPONSE=$(curl -sS -X POST "$BASE_URL/v1/voice/transcribe" \
  -H 'Content-Type: application/json' \
  -d '{"session_id":"smoke-session-1","language":"en","transcript":"Please include a recap activity"}')

echo "$VOICE_RESPONSE" | jq '.normalized_text' >/dev/null

printf '\nSmoke e2e checks passed.\n'
