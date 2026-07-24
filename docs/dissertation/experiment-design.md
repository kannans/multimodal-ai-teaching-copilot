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

## Metric Rationale

The panel feedback asked *why* these specific metrics were chosen, not just what they
measure. Each metric below targets a different failure mode the system could exhibit, and
together they avoid over-relying on any single number:

| Metric | What it targets | Why it alone is insufficient |
| --- | --- | --- |
| BLEU / ROUGE-L | Lexical grounding — does the generated text resemble a known-good reference in wording/structure? | A plan can be pedagogically excellent with completely different wording than the reference (paraphrase), or lexically similar but pedagogically weak. Reported alongside relevance and the rubric, never alone. |
| Relevance (keyword coverage) | Retrieval/grounding — does the output actually engage with the requested topic, subject, grade, and objectives, rather than generic filler? | Coverage of keywords doesn't guarantee coherence or correctness; it is a cheap, fast proxy for "on-topic," not for "good." |
| 7-dimension pedagogical rubric | Domain-specific quality — objective clarity, curriculum alignment, Bloom's taxonomy coverage, engagement, assessment readiness, inclusiveness, sequencing | This is the metric closest to what a human reviewer would actually judge, which is why it is also the metric checked against an independent LLM-as-judge for agreement (see the judge-agreement study) rather than trusted blindly. |
| Latency (P50/P95) | UX viability — is the system fast enough to be usable in a real teacher workflow, not just "eventually correct"? | Says nothing about output quality; a fast, wrong answer is not a win. Reported as a separate axis, not blended into a quality score. |
| Retrieval Hit-Rate@3 / MRR | Whether the grounding context itself is any good, independent of what the LLM does with it | A generation can look fine even with weak retrieval if the LLM's parametric knowledge covers the gap — which is exactly the failure mode the naive-LLM baseline (no retrieval) is designed to expose (see Baselines below). |
| Judge agreement (Pearson r, mean abs diff) | Whether the fast, transparent heuristic rubric is actually a reasonable stand-in for a slower, less transparent LLM judgment | Neither scorer is assumed to be "ground truth" — the comparison is reported honestly including dimensions with low or negative correlation, rather than only reporting favorable dimensions. |
| SUS (human pilot) | Perceived usability from an actual user, which no automated metric can substitute for | Small-N by nature (pilot, not a study) — reported with that caveat, not as a definitive usability claim. |
| Time saved (human pilot) | The actual value proposition ("does this save a teacher time"), which none of the automated metrics measure directly | Same small-N caveat as SUS; also task- and participant-dependent, so reported as a directional signal, not a precise multiplier. |

The overarching principle: **automated metrics catch different failure modes than each
other, and no automated metric substitutes for the two human-centered metrics (SUS, time
saved)** — which is why both categories are reported side by side rather than collapsed
into one composite score.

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
