# Scaled Evaluation Sets (Phase A3)

Generation golden set and rubric benchmark cases expanded from N=5 / N=10 to **N=20**
each, with mean ± sample standard deviation reported in benchmark summaries.

## Datasets

| Dataset | Path | Cases | Subjects covered |
| --- | --- | --- | --- |
| Golden lesson plans | `libs/shared-evals/datasets/goldens/lesson_plans.json` | 20 | Math, Science, English, History, Geography, Biology, Physics, Civics, Art, Chemistry, Music |
| Rubric benchmark | `scripts/benchmark_rubric.py` (`RUBRIC_CASES`) | 20 | Same spread; aligned topic/grade pairs |

Golden `golden-001..005` are unchanged for continuity. `golden-006..020` add new
subject/grade/topic combinations with authored four-section reference plans (Learning
Objectives, Warm-up, Core Teaching, Assessment).

## Reporting

`scripts/benchmark_generation.py` and `scripts/benchmark_rubric.py` both emit:

- `*_mean` — arithmetic mean across cases
- `*_std` — sample standard deviation (0 when N=1)

`scripts/run_benchmark.py` surfaces these as `mean +/- std` in markdown reports.

## Smoke run (20-case generation, full RAG mode)

Run: 2026-07-24, `LLM_PROVIDER=ollama`, `llama3.2`, gateway `localhost:8000`.

| Metric | Mean ± std (N=20) |
| --- | --- |
| BLEU | 0.1005 ± 0.0587 |
| ROUGE-L | 0.3569 ± 0.0693 |
| Relevance | 0.88 ± 0.1005 |

Raw output: `artifacts/benchmark-results/.tmp-scaled-generation.json` (local smoke;
re-run `make benchmark` or `scripts/run_benchmark.py` for a full stamped artifact).

## Reproduce

```bash
make start   # gateway + services
LLM_PROVIDER=ollama LLM_MODEL=llama3.2 python3 scripts/run_benchmark.py --label ollama-scaled
```
