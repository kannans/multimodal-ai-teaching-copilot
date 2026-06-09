# Benchmark Results Index

Evidence bundle for dissertation appendix. Regenerate with `make benchmark` and `./scripts/capture_api_evidence.sh`.

## Latest baseline

| File | Description |
| --- | --- |
| `baseline-20260609-113322.json` | Full benchmark report (latency, BLEU/ROUGE, rubric) |
| `baseline-20260609-113322.md` | Human-readable baseline summary |

## Smoke validation

| File | Description |
| --- | --- |
| `smoke-live-20260609-113307.txt` | Health checks + e2e smoke pass (git SHA `2b368bc`) |
| `smoke-live-20260529-172450.txt` | Earlier smoke artifact |

## API evidence

Directory: `api-evidence/`

Captured gateway request/response samples for all routes (health, preprocess, generate, refine, voice, resources, conversation).

## Human evaluation templates

| File | Description |
| --- | --- |
| `sus-responses-template.csv` | Blank SUS response sheet |

## Screenshots

Capture dashboard flows manually into `../screenshots/`:

1. Lesson generation with scorecard
2. Refinement session with history
3. Teaching resources output
4. Voice input simulator

## Commands

```bash
BASE_URL=http://localhost:8000 ./scripts/smoke_e2e.sh
make benchmark
./scripts/capture_api_evidence.sh
python3 scripts/score_sus.py artifacts/benchmark-results/sus-responses.csv
```
