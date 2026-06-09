# Experiment Design

## Objective

Evaluate the standalone teaching copilot prototype against measurable quality, performance, and usability criteria suitable for dissertation reporting.

## System under test

- API Gateway: `http://localhost:8000`
- Lesson Orchestrator: `http://localhost:8001`
- Review Engine: `http://localhost:8002`
- Voice Runtime: `http://localhost:8003`
- LLM provider: `LLM_PROVIDER` (`local` or `ollama`)
- Ollama model: `LLM_MODEL` (default `llama3.2`)

## Datasets

| Dataset | Location | Purpose |
| --- | --- | --- |
| Golden lesson plans | `libs/shared-evals/datasets/goldens/lesson_plans.json` | BLEU/ROUGE/relevance baseline |
| RAG corpus index | `data/processed/rag_index.json` | Retrieval grounding |
| Rubric cases | embedded in `scripts/benchmark_rubric.py` | 10 topic/grade combinations |

## Metrics

### Generation relevance

Keyword coverage of request topic, subject, grade, and learning objectives in generated plan text.

### Pedagogical quality

Seven-dimension scorecard:

- objective_clarity
- curriculum_alignment
- blooms_taxonomy
- learner_engagement
- assessment_readiness
- inclusiveness
- sequencing

Report mean score and dimension presence across rubric cases.

### BLEU / ROUGE-L

Compare generated plan text to golden reference plans for the same request prompts.

Tools: `sacrebleu`, `rouge-score` (`requirements-eval.txt`).

### Latency

Measure end-to-end gateway latency for:

- `POST /v1/lesson-plans/generate` (20 samples)
- `POST /v1/lesson-plans/refine` (10 samples)

Report P50, P95, and mean in milliseconds.

### SUS (optional human pilot)

Standard 10-item System Usability Scale, scored 0–100.

Instrument: `docs/dissertation/sus-instrument.md`

### Time saved (optional human pilot)

Same lesson-planning task completed manually vs with copilot; record total minutes.

Protocol: `docs/dissertation/time-saved-protocol.md`

## Baselines

| Comparison | Baseline |
| --- | --- |
| Generation quality | Golden reference lesson plans |
| LLM off vs on | `LLM_PROVIDER=local` vs `ollama` |
| Manual workflow | Human-authored lesson plan timing arm |

## Execution commands

```bash
make rag-index
make benchmark
python3 scripts/score_sus.py artifacts/benchmark-results/sus-responses.csv
```

## Reporting format

Primary outputs:

- `artifacts/benchmark-results/baseline-YYYYMMDD-HHMMSS.json`
- `artifacts/benchmark-results/baseline-YYYYMMDD-HHMMSS.md`
- `docs/dissertation/results-template.md` (summary tables for dissertation chapter)

## Assumptions

- Services are healthy before benchmark run (`./scripts/smoke_e2e.sh` passes).
- Benchmarks use local runtime; cloud deployment is out of scope for this experiment set.
- Human studies may use small-N pilot samples with limitations documented in methodology.
